// Procedural Canvas 2D renderer for The Last Gobble.
// Uses compact vector helpers and deterministic sim-time phases so ?shot= scenes
// reproduce identically across runs with zero external image assets.
import { FIELD, TRACK_METRES, PALETTE, PLAYER, FONT_DISPLAY, FONT_TEXT, ZONES } from './config.js';
import { hash2 } from './random.js';
import { GATE_X } from './levels.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_CAUGHT = 3;
export const SCREEN_ESCAPED = 4;

const W = FIELD.width;
const H = FIELD.height;
const GY = FIELD.groundY;

const ZONE_SKIES = {
  barnyard:  ['#33204a', '#8a3b52', '#e0703a', '#f7a83b'],
  pumpkin:   ['#2e1d47', '#7c3350', '#d9622f', '#f7a03a'],
  cornfield: ['#2a1a42', '#6e2f4e', '#c9552c', '#f09a3c'],
  woods:     ['#241636', '#5c2a48', '#a8442c', '#e8873a'],
  kitchen:   ['#3a2318', '#5c3a24', '#8a5a30', '#c98a4a'],
};

const ZONE_FLOORS = {
  barnyard:  ['#7a5636', '#5a3f26'],
  pumpkin:   ['#7a5230', '#573a22'],
  cornfield: ['#6e5a2c', '#4e3f20'],
  woods:     ['#6b4a2e', '#4a3220'],
  kitchen:   ['#8a5f3a', '#63411f'],
};

function traceRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rad);
}

function paintRoundedRect(ctx, x, y, w, h, r, fill, stroke = null, lineW = 3) {
  traceRoundedRect(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.stroke();
  }
}

function paintCircle(ctx, cx, cy, radius, fill, stroke = null, lineW = 2.5) {
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.stroke();
  }
}

function paintEllipse(ctx, cx, cy, rx, ry, rot, fill, stroke = null, lineW = 2.5) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.stroke();
  }
}

function paintSegment(ctx, x1, y1, x2, y2, color, width, cap = 'round') {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = cap;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function paintPoly(ctx, pts, fill, stroke = null, lineW = 2.5) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawText(ctx, text, x, y, size, font, color, align = 'left', outline = null, outlineW = 0) {
  ctx.font = `${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = outlineW || Math.max(3, size / 9);
    ctx.strokeStyle = outline;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  }
  window.addEventListener('resize', resize);
  resize();

  function resetTransform() {
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  }

  function renderSkyOrKitchenWall(zoneKey, t) {
    const palette = ZONE_SKIES[zoneKey];
    const grad = ctx.createLinearGradient(0, 0, 0, GY);

    if (zoneKey === 'kitchen') {
      grad.addColorStop(0, palette[0]);
      grad.addColorStop(0.55, palette[1]);
      grad.addColorStop(1, palette[3]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, GY);

      ctx.fillStyle = 'rgba(255,195,120,0.09)';
      ctx.fillRect(0, 0, W, 150);
      ctx.fillStyle = 'rgba(0,0,0,0.11)';
      for (let x = 0; x < W; x += 46) ctx.fillRect(x, 0, 10, 250);

      // Dado rail & warm wainscot panelling
      ctx.fillStyle = '#2c1a10';
      ctx.fillRect(0, 248, W, 12);
      ctx.fillStyle = '#5a3a1e';
      ctx.fillRect(0, 260, W, GY - 260);
      ctx.fillStyle = 'rgba(255,215,150,0.06)';
      ctx.fillRect(0, 260, W, 3);
      return;
    }

    grad.addColorStop(0, palette[0]);
    grad.addColorStop(0.45, palette[1]);
    grad.addColorStop(0.78, palette[2]);
    grad.addColorStop(1, palette[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, GY);

    // Low autumn sun & soft glow
    const sunX = W * 0.72;
    const sunY = GY - 122;
    const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 200);
    sunHalo.addColorStop(0, 'rgba(255,234,168,0.96)');
    sunHalo.addColorStop(0.28, 'rgba(255,190,90,0.52)');
    sunHalo.addColorStop(1, 'rgba(255,170,80,0)');
    ctx.fillStyle = sunHalo;
    ctx.fillRect(sunX - 205, sunY - 205, 410, 410);
    paintCircle(ctx, sunX, sunY, 34, '#ffe8a4');

    // Slow drifting twilight clouds
    for (let idx = -1; idx < 6; idx += 1) {
      const slot = Math.floor(t * 2.2) + idx;
      const cx = (((hash2(slot, 7) * 1600 - t * 6) % 1700) + 1700) % 1700 - 200;
      const cy = 42 + hash2(slot, 13) * 126;
      const rad = 26 + hash2(slot, 29) * 30;
      paintEllipse(ctx, cx, cy, rad * 1.7, rad * 0.55, 0, 'rgba(255,210,170,0.34)');
      paintEllipse(ctx, cx + rad, cy + 6, rad, rad * 0.45, 0, 'rgba(255,210,170,0.34)');
    }
  }

  function renderDistantHills(camX, zoneKey) {
    if (zoneKey === 'kitchen') return;
    ctx.fillStyle = 'rgba(70,32,58,0.55)';
    ctx.beginPath();
    ctx.moveTo(0, GY);
    for (let x = 0; x <= W; x += 32) {
      const wx = camX * 0.12 + x;
      const ridgeY = GY - 60 - Math.sin(wx * 0.004) * 46 - hash2(Math.floor(wx / 240), 3) * 40;
      ctx.lineTo(x, ridgeY);
    }
    ctx.lineTo(W, GY);
    ctx.closePath();
    ctx.fill();
  }

  function renderMidParallax(zoneKey, camX) {
    const stride = 460;
    const rate = 0.3;
    const startSlot = Math.floor((camX * rate) / stride) - 1;

    for (let s = startSlot; s < startSlot + 5; s += 1) {
      const x = s * stride - camX * rate + hash2(s, 5) * 120;
      if (x < -300 || x > W + 300) continue;
      const seedVal = hash2(s, 11);

      if (zoneKey === 'barnyard') {
        ctx.fillStyle = '#4a2c1e';
        ctx.fillRect(x - 4, GY - 70, 8, 70);
        paintCircle(ctx, x, GY - 70 - seedVal * 30, 34 + seedVal * 18, 'rgba(122,52,40,0.8)');
      } else if (zoneKey === 'pumpkin') {
        paintEllipse(ctx, x, GY - 16, 46 + seedVal * 20, 20, 0, 'rgba(140,70,30,0.75)');
      } else if (zoneKey === 'cornfield') {
        ctx.fillStyle = 'rgba(120,110,40,0.8)';
        for (let k = -2; k <= 2; k += 1) {
          ctx.fillRect(x + k * 14 - 3, GY - 90 - seedVal * 20, 6, 90 + seedVal * 20);
        }
      } else if (zoneKey === 'woods') {
        const h = 150 + seedVal * 40;
        ctx.fillStyle = '#3c2430';
        ctx.fillRect(x - 7, GY - h, 14, h);
        paintCircle(ctx, x, GY - h - 15, 44 + seedVal * 20, 'rgba(150,60,40,0.85)');
      } else {
        // Farmhouse kitchen sunlit window
        paintRoundedRect(ctx, x, 90, 130, 150, 8, '#2c1a10');
        const glass = ctx.createLinearGradient(0, 90, 0, 240);
        glass.addColorStop(0, '#f7a83b');
        glass.addColorStop(1, '#8a3b52');
        paintRoundedRect(ctx, x + 8, 98, 114, 134, 5, glass);
        ctx.fillStyle = '#2c1a10';
        ctx.fillRect(x + 61, 98, 8, 134);
        ctx.fillRect(x + 8, 160, 114, 8);
        paintRoundedRect(ctx, x - 10, 236, 150, 14, 5, '#2c1a10');
      }
    }
  }

  function renderBarnOrSilo(baseX, rv) {
    if (rv < 0.5) {
      const bx = baseX + rv * 300;
      ctx.fillStyle = PALETTE.barn;
      ctx.fillRect(bx, GY - 190, 240, 190);
      paintPoly(ctx, [[bx - 16, GY - 190], [bx + 120, GY - 260], [bx + 256, GY - 190]], PALETTE.barnRoof);
      paintPoly(ctx, [[bx + 96, GY - 190], [bx + 120, GY - 224], [bx + 144, GY - 190]], '#e8d8b8');
      ctx.fillStyle = '#5c1f16';
      ctx.fillRect(bx + 24, GY - 80, 70, 80);
      ctx.fillRect(bx + 150, GY - 60, 60, 60);
      ctx.strokeStyle = '#e8d8b8';
      ctx.lineWidth = 4;
      ctx.strokeRect(bx + 24, GY - 80, 70, 80);
      paintSegment(ctx, bx + 24, GY - 40, bx + 94, GY - 40, '#e8d8b8', 4, 'butt');
      paintSegment(ctx, bx + 59, GY - 80, bx + 59, GY, '#e8d8b8', 4, 'butt');
      return;
    }
    const sx = baseX + 200 + rv * 200;
    paintRoundedRect(ctx, sx, GY - 230, 64, 230, 10, '#b8bcc4');
    ctx.fillStyle = '#8a8f98';
    ctx.beginPath();
    ctx.ellipse(sx + 32, GY - 230, 32, 14, 0, Math.PI, 0);
    ctx.fill();
  }

  function renderNearParallax(zoneKey, camX) {
    const stride = 620;
    const rate = 0.55;
    const startSlot = Math.floor((camX * rate) / stride) - 1;

    for (let s = startSlot; s < startSlot + 4; s += 1) {
      const baseX = s * stride - camX * rate;
      const rv = hash2(s, 17);
      if (baseX < -700 || baseX > W + 200) continue;

      if (zoneKey === 'barnyard') {
        renderBarnOrSilo(baseX, rv);
      } else if (zoneKey === 'pumpkin') {
        if (rv < 0.45) {
          const sx = baseX + 120 + rv * 260;
          paintSegment(ctx, sx, GY, sx, GY - 120, '#6b4423', 7, 'butt');
          paintSegment(ctx, sx - 34, GY - 96, sx + 34, GY - 96, '#6b4423', 7, 'butt');
          ctx.fillStyle = '#c9552c';
          ctx.fillRect(sx - 26, GY - 104, 52, 44);
          paintCircle(ctx, sx, GY - 132, 16, '#e8c15a');
          ctx.fillStyle = PALETTE.farmerHat;
          ctx.fillRect(sx - 22, GY - 152, 44, 10);
          ctx.fillRect(sx - 12, GY - 170, 24, 20);
        } else {
          const px = baseX + rv * 400;
          for (let i = 0; i < 4; i += 1) {
            paintEllipse(ctx, px + i * 46, GY - 14, 20, 14, 0, i % 2 ? PALETTE.pumpkinDark : PALETTE.pumpkin);
          }
        }
      } else if (zoneKey === 'cornfield') {
        const bx = baseX + rv * 200;
        for (let k = -1; k <= 3; k += 1) {
          const cx = bx + k * 42;
          const ch = 150 + hash2(s, k + 40) * 60;
          ctx.strokeStyle = '#7a8a2e';
          ctx.lineWidth = 8;
          ctx.beginPath();
          ctx.moveTo(cx, GY);
          ctx.quadraticCurveTo(cx + 8, GY - ch * 0.6, cx - 4, GY - ch);
          ctx.stroke();
          paintEllipse(ctx, cx - 12, GY - ch * 0.55, 16, 6, -0.5, '#9aa83c');
          paintEllipse(ctx, cx + 12, GY - ch * 0.75, 16, 6, 0.5, '#9aa83c');
          paintEllipse(ctx, cx - 4, GY - ch + 8, 6, 16, 0, '#e8c15a');
        }
      } else if (zoneKey === 'woods') {
        const tx = baseX + rv * 260;
        const th = 190 + hash2(s, 23) * 70;
        paintPoly(ctx, [[tx - 16, GY], [tx - 8, GY - th], [tx + 8, GY - th], [tx + 16, GY]], '#4a2c1c');
        const canopies = ['#c14a2e', '#d9822b', '#a83c2e', '#e8a83c'];
        const leafHue = canopies[Math.floor(hash2(s, 31) * 4)];
        paintCircle(ctx, tx, GY - th - 30, 62 + hash2(s, 37) * 22, leafHue);
        paintCircle(ctx, tx - 44, GY - th + 6, 40, leafHue);
        paintCircle(ctx, tx + 44, GY - th + 6, 40, leafHue);
        paintCircle(ctx, tx - 14, GY - th - 44, 22, 'rgba(255,210,120,0.25)');
      } else {
        const px = baseX + rv * 300;
        paintSegment(ctx, px, 40, px, 92, '#241408', 4, 'butt');
        paintCircle(ctx, px, 108, 22, '#3c3c44');
        paintCircle(ctx, px, 108, 14, '#585862');
        if (rv > 0.5) {
          ctx.fillStyle = '#2c1a10';
          ctx.fillRect(baseX + 220, 150, 260, 12);
          const jarColors = ['#a83c2e', '#d9a441', '#7a8a2e', '#c9552c'];
          for (let i = 0; i < 4; i += 1) {
            paintRoundedRect(ctx, baseX + 230 + i * 60, 112, 40, 38, 6, jarColors[i]);
          }
        }
      }
    }
  }

  function renderFloor(zoneKey, camX) {
    const colors = ZONE_FLOORS[zoneKey];
    const g = ctx.createLinearGradient(0, GY, 0, H);
    g.addColorStop(0, colors[0]);
    g.addColorStop(1, colors[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, GY, W, H - GY);

    ctx.fillStyle = 'rgba(255,220,150,0.16)';
    ctx.fillRect(0, GY, W, 3);

    if (zoneKey === 'kitchen') {
      ctx.fillStyle = 'rgba(40,22,10,0.5)';
      const seam = camX % 130;
      for (let x = -seam; x < W + 130; x += 130) ctx.fillRect(x, GY, 3, H - GY);
      ctx.fillStyle = 'rgba(255,220,150,0.08)';
      for (let y = GY + 12; y < H; y += 16) ctx.fillRect(0, y, W, 2);
    }

    const stride = 90;
    const first = Math.floor(camX / stride) - 1;
    for (let s = first; s < first + W / stride + 2; s += 1) {
      const x = s * stride - camX + hash2(s, 3) * 60;
      const rv = hash2(s, 9);
      if (rv < 0.6) {
        const gy = GY + 8 + rv * 20;
        paintSegment(ctx, x, gy, x - 4, gy - 6, 'rgba(90,60,30,0.9)', 2.5);
        paintSegment(ctx, x, gy, x + 1, gy - 9, 'rgba(90,60,30,0.9)', 2.5);
        paintSegment(ctx, x, gy, x + 5, gy - 5, 'rgba(90,60,30,0.9)', 2.5);
      } else {
        paintEllipse(ctx, x, GY + 12 + rv * 24, 5 + rv * 4, 2.5, 0, 'rgba(40,24,12,0.5)');
      }
    }
  }

  function renderGroundShadow(x, y, rx) {
    paintEllipse(ctx, x, y, rx, 7, 0, 'rgba(20,8,4,0.35)');
  }

  function renderTurkeySprite(sx, feetY, p, t, panicked) {
    const airborne = !p.onGround;
    ctx.save();
    ctx.translate(sx, feetY);
    ctx.scale(1 - p.squash * 0.14, 1 + p.squash * 0.16);
    renderGroundShadow(0, 2, 30);

    // Golden dash streaks when Gobble Dash is active
    if (p.dashing > 0) {
      ctx.globalAlpha = 0.55;
      paintSegment(ctx, -68, -36, -24, -36, '#ffd76a', 5);
      paintSegment(ctx, -56, -22, -20, -22, '#ffb347', 4);
      ctx.globalAlpha = 1;
    }

    const stepDelta = airborne ? 0.6 : Math.sin(p.runPhase) * 10;
    paintSegment(ctx, -6, -18, -6 + stepDelta, -2, '#d98a2b', 6);
    paintSegment(ctx, 6, -18, 6 - stepDelta, -2, '#d98a2b', 6);

    // Tail feathers
    ctx.save();
    ctx.translate(-20, -34);
    ctx.rotate(Math.sin(t * 6) * 0.06);
    for (let i = 0; i < 7; i += 1) {
      const theta = -Math.PI * 0.5 + (i - 3) * 0.24 + Math.sin(t * 7 + i) * 0.03;
      ctx.save();
      ctx.rotate(theta + Math.PI * 0.5);
      paintEllipse(ctx, 0, -16, 5.5, 15, 0, PALETTE.tail[i % PALETTE.tail.length], PALETTE.ink, 1.4);
      ctx.restore();
    }
    ctx.restore();

    // Torso & breast
    if (p.ducking) {
      paintEllipse(ctx, 4, -18, 30, 15, 0, PALETTE.turkeyBody, PALETTE.ink, 3);
      paintEllipse(ctx, 8, -14, 22, 9, 0, PALETTE.turkeyBelly);
    } else {
      paintEllipse(ctx, 0, -30, 24, 22, -0.15, PALETTE.turkeyBody, PALETTE.ink, 3);
      paintEllipse(ctx, 5, -24, 14, 12, -0.2, PALETTE.turkeyBelly);
    }

    // Wing
    ctx.save();
    ctx.translate(-2, -34);
    const flap = airborne ? Math.sin(t * 16) * 0.9 : Math.sin(t * 3) * 0.06;
    ctx.rotate(-0.3 - flap);
    paintEllipse(ctx, -6, 0, 15, 9, 0, '#7a4526', PALETTE.ink, 2);
    ctx.restore();

    // Neck & head
    const headBob = airborne ? -6 : Math.sin(p.runPhase) * 1.5;
    ctx.strokeStyle = PALETTE.turkeyHead;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(14, -38);
    ctx.quadraticCurveTo(22, -48 + headBob, 26, -56 + headBob);
    ctx.stroke();
    paintCircle(ctx, 27, -58 + headBob, 10, PALETTE.turkeyHead, PALETTE.ink, 2.5);

    // Beak, wattle & snood
    paintPoly(
      ctx,
      [[35, -60 + headBob], [46, -56 + headBob], [35, -52 + headBob]],
      PALETTE.beak,
      PALETTE.ink,
      1.8,
    );
    const wattleLen = 5 + Math.sin(t * 11) * 1.5 + (panicked ? 2.5 : 0);
    paintEllipse(ctx, 36, -50 + headBob + wattleLen * 0.4, 4, wattleLen, 0.3, PALETTE.wattle);
    paintEllipse(ctx, 33, -66 + headBob, 3, 6, 0.2, PALETTE.wattle);

    // Expressive eye
    paintCircle(ctx, 29, -61 + headBob, panicked ? 4.6 : 3.6, '#fff');
    paintCircle(ctx, 30.2, -61 + headBob, panicked ? 2.4 : 1.8, '#1a0f08');

    if (panicked) {
      paintSegment(ctx, 23, -68 + headBob, 31, -66 + headBob, PALETTE.ink, 2);
      paintEllipse(ctx, 22, -52 + headBob + Math.sin(t * 9) * 2, 2.4, 3.6, 0, '#9fd8ff');
    }
    ctx.restore();
  }

  function renderFarmerSprite(sx, feetY, t, lunging, decoyed) {
    ctx.save();
    ctx.translate(sx, feetY);
    if (lunging) ctx.rotate(0.22);
    renderGroundShadow(0, 2, 34);

    const stride = Math.sin(t * 9) * 12;
    paintSegment(ctx, -7, -34, -7 + stride, -2, PALETTE.farmerBoot, 9);
    paintSegment(ctx, 7, -34, 7 - stride, -2, PALETTE.farmerBoot, 9);

    paintRoundedRect(ctx, -14, -66, 28, 36, 8, PALETTE.farmerOveralls, PALETTE.ink, 3);
    paintRoundedRect(ctx, -15, -92, 30, 28, 9, PALETTE.farmerShirt, PALETTE.ink, 3);

    const swing = lunging ? Math.sin(t * 14) * 0.7 : Math.sin(t * 5) * 0.15;
    paintSegment(ctx, 10, -86, 30 + swing * 12, -70 + swing * 8, PALETTE.farmerSkin, 7);

    // Capture net
    ctx.save();
    ctx.translate(36 + swing * 12, -64 + swing * 8);
    ctx.rotate(swing * 0.6);
    ctx.strokeStyle = PALETTE.net;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 22, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    for (let i = -3; i <= 3; i += 1) {
      paintSegment(ctx, 0, i * 6.5, 21, i * 6.5, PALETTE.net, 2, 'butt');
      paintSegment(ctx, i * 6, 0, i * 6, 21, PALETTE.net, 2, 'butt');
    }
    ctx.restore();

    paintCircle(ctx, 2, -104, 13, PALETTE.farmerSkin, PALETTE.ink, 3);
    paintSegment(ctx, -4, -110, 8, -107, PALETTE.ink, 2.5);
    paintCircle(ctx, 7, -103, 2, '#1a0f08');

    paintEllipse(ctx, 2, -112, 20, 7, 0, PALETTE.farmerHat, PALETTE.ink, 2.5);
    paintRoundedRect(ctx, -9, -126, 22, 15, 2, PALETTE.farmerHat, PALETTE.ink, 2.5);

    if (lunging) {
      drawText(ctx, '!', 26, -140, 34, FONT_DISPLAY, '#ff5a4e', 'center', PALETTE.ink, 5);
    }
    ctx.restore();

    if (decoyed) {
      ctx.save();
      ctx.translate(sx + 46, feetY);
      ctx.rotate(Math.sin(t * 10) * 0.12);
      paintSegment(ctx, 0, 0, 0, -70, '#6b4423', 6, 'butt');
      paintSegment(ctx, -20, -56, 20, -56, '#6b4423', 6, 'butt');
      ctx.fillStyle = '#c9552c';
      ctx.fillRect(-14, -62, 28, 30);
      paintCircle(ctx, 0, -76, 10, '#e8c15a');
      ctx.restore();
    }
  }

  function renderObstacle(obs, camX, t) {
    if (obs.broken) return;
    const wx = obs.kind === 'pumpkin' ? obs.px : obs.x;
    const x = wx - camX;
    if (x < -200 || x > W + 200) return;

    ctx.save();
    if (obs.kind === 'hay') {
      ctx.translate(x, GY - obs.h);
      ctx.rotate((hash2(Math.floor(wx), 3) - 0.5) * 0.08);
      paintRoundedRect(ctx, 0, 0, obs.w, obs.h, 10, PALETTE.hay, PALETTE.ink, 3);
      paintSegment(ctx, obs.w * 0.3, 4, obs.w * 0.3, obs.h - 4, PALETTE.hayDark, 4, 'butt');
      paintSegment(ctx, obs.w * 0.7, 4, obs.w * 0.7, obs.h - 4, PALETTE.hayDark, 4, 'butt');
      for (let i = 0; i < 5; i += 1) {
        const sx = 6 + (i * (obs.w - 12)) / 5;
        paintSegment(ctx, sx, 6, sx - 2, obs.h - 8, 'rgba(255,230,160,0.5)', 2, 'butt');
      }
    } else if (obs.kind === 'fence') {
      const y = GY - obs.h;
      const pickets = Math.max(2, Math.round(obs.w / 14));
      for (let i = 0; i < pickets; i += 1) {
        const px = x + (obs.w / pickets) * i;
        paintPoly(
          ctx,
          [[px, y + obs.h], [px, y + 8], [px + 6, y], [px + 12, y + 8], [px + 12, y + obs.h]],
          PALETTE.fence,
          PALETTE.ink,
          2.5,
        );
      }
      paintRoundedRect(ctx, x - 4, y + obs.h * 0.28, obs.w + 8, 9, 2, PALETTE.fence, PALETTE.ink, 2);
      paintRoundedRect(ctx, x - 4, y + obs.h * 0.62, obs.w + 8, 9, 2, PALETTE.fence, PALETTE.ink, 2);
    } else if (obs.kind === 'cornwall') {
      const stalks = Math.ceil(obs.w / 18);
      for (let i = 0; i < stalks; i += 1) {
        const cx = x + i * 18 + 9;
        const ch = obs.h * (0.85 + hash2(Math.floor(wx), i) * 0.3);
        paintSegment(ctx, cx, GY, cx + (hash2(i, Math.floor(wx)) - 0.5) * 10, GY - ch, '#6e7e2a', 7, 'butt');
        paintEllipse(ctx, cx - 9, GY - ch * 0.5, 12, 5, -0.5, '#8a9a34');
        paintEllipse(ctx, cx + 9, GY - ch * 0.7, 12, 5, 0.5, '#8a9a34');
        paintEllipse(ctx, cx, GY - ch * 0.55, 5, 14, 0, '#e8c15a');
      }
    } else if (obs.kind === 'table') {
      const y = GY - obs.h;
      paintRoundedRect(ctx, x - 6, y, obs.w + 12, 12, 4, '#7a4a26', PALETTE.ink, 3);
      ctx.fillStyle = '#7a4a26';
      ctx.fillRect(x + 2, y + 12, 9, obs.h - 12);
      ctx.fillRect(x + obs.w - 11, y + 12, 9, obs.h - 12);
      paintEllipse(ctx, x + obs.w * 0.5, y - 4, 16, 5, 0, '#d8d2c4');
      paintEllipse(ctx, x + obs.w * 0.5, y - 7, 10, 4, 0, '#b9822e');
    } else if (obs.kind === 'oven') {
      const y = GY - obs.h;
      paintRoundedRect(ctx, x, y, obs.w, obs.h, 8, '#26262c', PALETTE.ink, 3.5);
      paintRoundedRect(ctx, x - 8, y - 16, obs.w + 16, 18, 6, '#3a3a44', PALETTE.ink, 3);

      const pulse = 0.75 + Math.sin(t * 7) * 0.25;
      const fire = ctx.createRadialGradient(x + obs.w * 0.5, y + obs.h * 0.62, 4, x + obs.w * 0.5, y + obs.h * 0.62, 42);
      fire.addColorStop(0, `rgba(255,224,125,${0.95 * pulse})`);
      fire.addColorStop(0.5, `rgba(255,120,30,${0.8 * pulse})`);
      fire.addColorStop(1, 'rgba(200,60,10,0.12)');
      paintRoundedRect(ctx, x + 12, y + obs.h * 0.34, obs.w - 24, obs.h * 0.5, 6, fire, '#101014', 3);

      ctx.strokeStyle = `rgba(255,180,80,${0.4 * pulse})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const hx = x + 14 + (i * (obs.w - 28)) / 2;
        ctx.beginPath();
        ctx.moveTo(hx, y - 22 - i * 4);
        ctx.quadraticCurveTo(hx - 4 + Math.sin(t * 5 + i) * 6, y - 34, hx, y - 44);
        ctx.stroke();
      }
    } else if (obs.kind === 'pumpkin') {
      ctx.save();
      ctx.translate(x + obs.w * 0.5, GY - obs.h * 0.5);
      ctx.rotate(Math.sin((t * 4 + wx * 0.01) % (Math.PI * 2)) * 0.2);
      paintEllipse(ctx, 0, 0, obs.w * 0.5, obs.h * 0.5, 0, PALETTE.pumpkin, PALETTE.ink, 3);
      ctx.strokeStyle = PALETTE.pumpkinDark;
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.ellipse(0, 0, obs.w * 0.5 * (1 - Math.abs(i) * 0.32), obs.h * 0.5, 0, -1.2 + i * 0.5, 1.2 + i * 0.5);
        ctx.stroke();
      }
      ctx.fillStyle = '#5a7a2e';
      ctx.fillRect(-3, -obs.h * 0.5 - 7, 6, 9);
      paintPoly(ctx, [[-obs.w * 0.22, -4], [-obs.w * 0.08, -4], [-obs.w * 0.15, 2]], '#3a1c08');
      paintPoly(ctx, [[obs.w * 0.08, -4], [obs.w * 0.22, -4], [obs.w * 0.15, 2]], '#3a1c08');
      ctx.fillStyle = '#3a1c08';
      ctx.beginPath();
      ctx.moveTo(-obs.w * 0.18, obs.h * 0.18);
      ctx.quadraticCurveTo(0, obs.h * 0.34, obs.w * 0.18, obs.h * 0.18);
      ctx.lineTo(obs.w * 0.1, obs.h * 0.1);
      ctx.quadraticCurveTo(0, obs.h * 0.22, -obs.w * 0.1, obs.h * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (obs.kind === 'mud') {
      paintEllipse(ctx, x + obs.w * 0.5, GY + 7, obs.w * 0.5, 8, 0, PALETTE.mud);
      paintEllipse(ctx, x + obs.w * 0.35, GY + 5, obs.w * 0.16, 3, 0, 'rgba(120,200,220,0.35)');
    } else if (obs.kind === 'over') {
      const anchorY = obs.onPlatform ? GY - 100 : GY;
      const y = anchorY - obs.clearance - obs.h;
      paintSegment(ctx, x + obs.w * 0.5, 0, x + obs.w * 0.5, y, 'rgba(40,22,12,0.85)', 3, 'butt');

      if (obs.decor === 'net') {
        ctx.strokeStyle = PALETTE.net;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, obs.w, obs.h);
        for (let i = 1; i < 6; i += 1) paintSegment(ctx, x + (obs.w / 6) * i, y, x + (obs.w / 6) * i, y + obs.h, PALETTE.net, 2, 'butt');
        for (let i = 1; i < 3; i += 1) paintSegment(ctx, x, y + (obs.h / 3) * i, x + obs.w, y + (obs.h / 3) * i, PALETTE.net, 2, 'butt');
      } else if (obs.decor === 'bunting' || obs.decor === 'vine') {
        ctx.strokeStyle = '#3c2a16';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x, y + 4);
        ctx.quadraticCurveTo(x + obs.w * 0.5, y + obs.h + 12, x + obs.w, y + 4);
        ctx.stroke();
        for (let i = 0; i <= 6; i += 1) {
          const fx = x + (obs.w / 6) * i;
          const fy = y + 4 + Math.sin((i / 6) * Math.PI) * (obs.h + 8);
          if (obs.decor === 'bunting') {
            paintPoly(ctx, [[fx - 7, fy], [fx + 7, fy], [fx, fy + 14]], PALETTE.leafColors[i % PALETTE.leafColors.length]);
          } else {
            paintEllipse(ctx, fx, fy, 7, 4, i, '#5a7a2e');
          }
        }
      } else if (obs.decor === 'branch') {
        paintSegment(ctx, x, y + obs.h * 0.5, x + obs.w, y + obs.h * 0.5 - 6, '#4a2c1c', 9);
        for (let i = 0; i < 5; i += 1) {
          paintEllipse(
            ctx,
            x + (obs.w / 5) * i + 8,
            y + obs.h * 0.5 - 8 - (i % 2) * 8,
            9,
            5,
            i * 0.7,
            PALETTE.leafColors[(i + Math.floor(wx)) % PALETTE.leafColors.length],
          );
        }
      } else if (obs.decor === 'pan') {
        const cx = x + obs.w * 0.5;
        const cy = y + obs.h * 0.5;
        paintCircle(ctx, cx, cy, obs.h * 0.5, '#3c3c44', PALETTE.ink, 2.5);
        paintCircle(ctx, cx, cy, obs.h / 3.4, '#585862');
        paintSegment(ctx, cx + obs.h * 0.5, cy, x + obs.w - 4, cy + 12, '#241408', 6, 'butt');
      } else if (obs.decor === 'knife') {
        ctx.save();
        ctx.translate(x + obs.w * 0.5, y + obs.h);
        ctx.rotate(Math.sin(t * 2.2 + wx) * 0.06);
        const bladeH = obs.h + 26;
        const steel = ctx.createLinearGradient(-12, 0, 12, 0);
        steel.addColorStop(0, '#8f97a3');
        steel.addColorStop(0.45, '#eef2f8');
        steel.addColorStop(0.6, '#ffffff');
        steel.addColorStop(1, '#9aa2ae');
        paintPoly(
          ctx,
          [[-12, -bladeH], [12, -bladeH], [12, -bladeH * 0.45], [3, 0], [-3, 0], [-12, -bladeH * 0.45]],
          steel,
          PALETTE.ink,
          3,
        );
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(-8, -bladeH + 4, 3, bladeH * 0.5);
        const glint = 0.5 + Math.sin(t * 3 + wx) * 0.5;
        paintCircle(ctx, 6, -bladeH * 0.7, 3.5 * glint + 1, `rgba(255,255,220,${0.8 * glint})`);
        paintRoundedRect(ctx, -14, -bladeH - 14, 28, 16, 5, '#5a3a26', PALETTE.ink, 3);
        ctx.restore();
      } else if (obs.decor === 'lantern') {
        const cx = x + obs.w * 0.5;
        paintRoundedRect(ctx, cx - 12, y, 24, obs.h, 5, '#2c1a10');
        const lg = ctx.createRadialGradient(cx, y + obs.h * 0.5, 2, cx, y + obs.h * 0.5, 26);
        lg.addColorStop(0, 'rgba(255,220,130,0.95)');
        lg.addColorStop(1, 'rgba(255,170,60,0)');
        paintCircle(ctx, cx, y + obs.h * 0.5, 26, lg);
        paintRoundedRect(ctx, cx - 7, y + 5, 14, obs.h - 10, 3, '#ffd98a');
      }
    }
    ctx.restore();
  }

  function renderPlatform(plat, camX) {
    const x = plat.x - camX;
    if (x + plat.w < -50 || x > W + 50) return;
    const y = plat.topY;
    paintRoundedRect(ctx, x, y, plat.w, 16, 7, '#8a6238', PALETTE.ink, 3);
    paintRoundedRect(ctx, x + 3, y - 6, plat.w - 6, 10, 5, PALETTE.hay);
    for (let i = 1; i < 6; i += 1) {
      paintSegment(ctx, x + (plat.w / 6) * i, y + 2, x + (plat.w / 6) * i + 4, y + 14, 'rgba(90,60,30,0.8)', 2, 'butt');
    }
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(x + 10, y + 16, 10, GY - y - 16);
    ctx.fillRect(x + plat.w - 20, y + 16, 10, GY - y - 16);
  }

  function renderPickup(item, camX, t) {
    if (item.taken) return;
    const x = item.x - camX;
    if (x < -40 || x > W + 40) return;
    const y = item.y + Math.sin(t * 3 + item.x * 0.05) * 4;

    ctx.save();
    ctx.translate(x, y);
    if (item.kind === 'acorn') {
      const pulse = 1 + Math.sin(t * 5 + item.x) * 0.08;
      ctx.scale(pulse, pulse);
      paintEllipse(ctx, 0, 3, 8, 9, 0, PALETTE.acornNut, PALETTE.ink, 2.5);
      ctx.fillStyle = PALETTE.acornCap;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -4, 9, 6, 0, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(-2, -11, 4, 5);
      paintEllipse(ctx, -3, 1, 2.4, 3.4, -0.4, 'rgba(255,255,255,0.8)');
    } else {
      const ringColor = item.kind === 'feather' ? '#7fd4ff' : '#ffd76a';
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 3;
      ctx.globalAlpha = 0.6 + Math.sin(t * 6) * 0.3;
      ctx.beginPath();
      ctx.arc(0, 0, 20 + Math.sin(t * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      if (item.kind === 'feather') {
        paintEllipse(ctx, 0, 0, 7, 14, -0.5, '#bfe8ff', PALETTE.ink, 2);
        paintSegment(ctx, -3, 10, 4, -10, PALETTE.ink, 2);
      } else {
        paintSegment(ctx, 0, 12, 0, -6, '#6b4423', 4, 'butt');
        paintSegment(ctx, -9, -2, 9, -2, '#6b4423', 4, 'butt');
        paintCircle(ctx, 0, -12, 7, '#e8c15a');
      }
    }
    ctx.restore();
  }

  function renderFreedomGate(camX, t) {
    const x = GATE_X - camX;
    if (x < -160 || x > W + 160) return;
    const pulse = 0.7 + Math.sin(t * 3) * 0.3;
    const gg = ctx.createRadialGradient(x, GY - 150, 10, x, GY - 150, 260);
    gg.addColorStop(0, `rgba(255,230,140,${0.85 * pulse})`);
    gg.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(x - 280, GY - 420, 560, 420);

    paintRoundedRect(ctx, x - 110, GY - 240, 34, 240, 8, '#d9a441', PALETTE.ink, 4);
    paintRoundedRect(ctx, x + 76, GY - 240, 34, 240, 8, '#d9a441', PALETTE.ink, 4);

    ctx.beginPath();
    ctx.arc(x, GY - 240, 110, Math.PI, 0);
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#ffd76a';
    ctx.stroke();

    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.arc(x, GY - 240, 122, Math.PI, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, GY - 240, 98, Math.PI, 0);
    ctx.stroke();

    ctx.fillStyle = `rgba(255,240,180,${0.5 * pulse})`;
    ctx.fillRect(x - 76, GY - 240, 152, 240);
    drawText(ctx, 'FREEDOM', x, GY - 285, 30, FONT_DISPLAY, '#ffd76a', 'center', PALETTE.ink, 6);
  }

  function drawHudCard(x, y, w, h) {
    paintRoundedRect(ctx, x, y, w, h, 12, PALETTE.hudPanel, PALETTE.hudEdge, 2);
  }

  function drawFeatherIcon(x, y, lit) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5);
    ctx.globalAlpha = lit ? 1 : 0.25;
    paintEllipse(ctx, 0, 0, 6, 12, 0, lit ? '#ffd76a' : '#d8a86e', PALETTE.ink, 2);
    paintSegment(ctx, -2, 9, 3, -9, PALETTE.ink, 2);
    ctx.restore();
  }

  function renderHud(state, t) {
    const p = state.player;
    drawHudCard(14, 12, 250, 74);
    drawText(ctx, 'SCORE', 30, 32, 15, FONT_TEXT, PALETTE.hudDim);
    drawText(ctx, String(state.score).padStart(6, '0'), 30, 62, 30, FONT_DISPLAY, PALETTE.hudText);
    if (state.combo > 1) {
      const pulse = 1 + Math.sin(t * 10) * 0.08;
      ctx.save();
      ctx.translate(196, 58);
      ctx.scale(pulse, pulse);
      drawText(ctx, `x${state.mult} COMBO`, 0, 0, 20, FONT_DISPLAY, PALETTE.accent, 'center', PALETTE.ink, 4);
      ctx.restore();
    }

    const bx = W * 0.5 - 260;
    const bw = 520;
    drawHudCard(bx - 14, 8, bw + 28, 58);
    drawText(ctx, ZONES[state.zoneIndex].name.toUpperCase(), W * 0.5, 24, 15, FONT_TEXT, PALETTE.hudDim, 'center');
    paintRoundedRect(ctx, bx, 38, bw, 12, 6, 'rgba(255,255,255,0.12)');

    const ratio = Math.min(1, state.metres / TRACK_METRES);
    const barGrad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    barGrad.addColorStop(0, '#e8873a');
    barGrad.addColorStop(1, '#ffd76a');
    if (ratio > 0) paintRoundedRect(ctx, bx, 38, Math.max(12, bw * ratio), 12, 6, barGrad);

    paintCircle(ctx, bx + bw * ratio, 44, 7, '#fff', PALETTE.ink, 2);
    ctx.fillStyle = '#ffd76a';
    ctx.fillRect(bx + bw - 3, 34, 6, 20);
    drawText(ctx, `${Math.floor(state.metres)} / ${TRACK_METRES} m`, W * 0.5, 62, 13, FONT_TEXT, PALETTE.hudText, 'center');

    drawHudCard(W - 248, 12, 234, 74);
    drawText(ctx, 'FEATHERS', W - 232, 32, 14, FONT_TEXT, PALETTE.hudDim);
    drawText(ctx, 'GOBBLE DASH', W - 24, 32, 13, FONT_TEXT, PALETTE.hudDim, 'right');
    for (let i = 0; i < PLAYER.feathers; i += 1) {
      drawFeatherIcon(W - 220 + i * 24, 58, i < p.feathers);
    }

    const ready = p.dashCd <= 0;
    const fillFrac = ready ? 1 : 1 - p.dashCd / PLAYER.dashCooldown;
    paintRoundedRect(ctx, W - 232, 76, 208, 8, 4, 'rgba(255,255,255,0.12)');
    const barHue = ready ? (Math.sin(t * 8) > 0 ? '#ffd76a' : '#ffb347') : '#c97a3a';
    if (fillFrac > 0) paintRoundedRect(ctx, W - 232, 76, Math.max(6, 208 * fillFrac), 8, 4, barHue);
    if (ready) drawText(ctx, 'READY [SHIFT]', W - 24, 59, 12, FONT_TEXT, '#ffd76a', 'right');

    if (state.farmer.gap < 150 && state.over === null) {
      const a = 0.25 + Math.sin(t * 10) * 0.15 + ((150 - state.farmer.gap) / 150) * 0.4;
      const vg = ctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.35, W * 0.5, H * 0.5, H * 0.75);
      vg.addColorStop(0, 'rgba(255,60,40,0)');
      vg.addColorStop(1, `rgba(255,60,40,${Math.min(0.55, a)})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
      drawText(ctx, "HE'S CLOSE!", W * 0.5, 108, 22, FONT_DISPLAY, '#ff8a70', 'center', PALETTE.ink, 5);
    }

    if (state.bannerT > 0) {
      ctx.globalAlpha = Math.min(1, state.bannerT / 0.6);
      drawText(ctx, ZONES[state.zoneIndex].name.toUpperCase(), W * 0.5, H * 0.34, 54, FONT_DISPLAY, '#ffe9c9', 'center', PALETTE.ink, 10);
      ctx.globalAlpha = 1;
    }
  }

  function dimOverlay(alpha) {
    ctx.fillStyle = `rgba(16,8,10,${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function renderTitleScreen(t, best) {
    dimOverlay(0.45);
    const bob = Math.sin(t * 2) * 6;
    drawText(ctx, 'THE LAST', W * 0.5, 128 + bob, 64, FONT_DISPLAY, '#ffb347', 'center', PALETTE.ink, 12);
    drawText(ctx, 'GOBBLE', W * 0.5, 196 + bob, 96, FONT_DISPLAY, '#ffd76a', 'center', PALETTE.ink, 14);
    drawText(ctx, "a turkey's Thanksgiving escape", W * 0.5, 248 + bob, 24, FONT_TEXT, '#ffe9c9', 'center');
    if (Math.sin(t * 4) > -0.2) {
      drawText(ctx, 'PRESS SPACE OR CLICK TO RUN', W * 0.5, 316, 26, FONT_DISPLAY, '#fff', 'center', PALETTE.ink, 6);
    }
    drawHudCard(W * 0.5 - 300, 344, 600, 96);
    drawText(ctx, '← →  steer        SPACE  jump · hold to glide', W * 0.5, 366, 18, FONT_TEXT, PALETTE.hudText, 'center');
    drawText(ctx, '↓  duck / slide        SHIFT  Gobble Dash        P  pause', W * 0.5, 392, 18, FONT_TEXT, PALETTE.hudText, 'center');
    drawText(ctx, `best ${String(best).padStart(6, '0')}   ·   reach the Freedom Gate at ${TRACK_METRES} m`, W * 0.5, 420, 16, FONT_TEXT, PALETTE.hudDim, 'center');
    drawText(ctx, 'original game · 100% offline · canvas art + WebAudio sound, no assets', W * 0.5, H - 14, 13, FONT_TEXT, 'rgba(255,233,201,0.6)', 'center');
  }

  function renderRunStats(state, topY) {
    const rows = [
      ['Distance', `${Math.floor(state.metres)} m of ${TRACK_METRES} m`],
      ['Score', String(state.score)],
      ['Best combo', `x${Math.max(1, state.bestCombo)} (${state.acorns} acorns)`],
      ['Time', `${state.t.toFixed(1)} s`],
      ['Zone reached', ZONES[state.zoneIndex].name],
    ];
    drawHudCard(W * 0.5 - 220, topY, 440, 24 + rows.length * 30);
    rows.forEach(([label, val], idx) => {
      const y = topY + 34 + idx * 30;
      drawText(ctx, label.toUpperCase(), W * 0.5 - 200, y, 16, FONT_TEXT, PALETTE.hudDim);
      drawText(ctx, val, W * 0.5 + 200, y, 18, FONT_DISPLAY, PALETTE.hudText, 'right');
    });
  }

  function renderCaughtScreen(state, t) {
    dimOverlay(0.55);
    drawText(ctx, 'CAUGHT!', W * 0.5, 120, 84, FONT_DISPLAY, '#ff5a4e', 'center', PALETTE.ink, 14);
    drawText(ctx, 'Dinner is served.', W * 0.5, 176, 26, FONT_TEXT, '#ffe9c9', 'center');
    renderRunStats(state, 210);
    if (Math.sin(t * 4) > -0.2) {
      drawText(ctx, 'PRESS R OR CLICK TO RUN AGAIN', W * 0.5, 436, 22, FONT_DISPLAY, '#ffd76a', 'center', PALETTE.ink, 6);
    }
  }

  function renderEscapedScreen(state, t) {
    dimOverlay(0.35);
    drawText(ctx, 'FREEDOM!', W * 0.5, 110, 88, FONT_DISPLAY, '#ffd76a', 'center', PALETTE.ink, 14);
    drawText(ctx, 'The autumn woods swallow you whole. Not dinner tonight.', W * 0.5, 168, 24, FONT_TEXT, '#ffe9c9', 'center');
    renderRunStats(state, 200);
    if (Math.sin(t * 4) > -0.2) {
      drawText(ctx, 'PRESS R OR CLICK TO RUN AGAIN', W * 0.5, 428, 22, FONT_DISPLAY, '#ffd76a', 'center', PALETTE.ink, 6);
    }
  }

  function renderPausedScreen() {
    dimOverlay(0.6);
    drawText(ctx, 'PAUSED', W * 0.5, H * 0.5 - 30, 60, FONT_DISPLAY, '#ffe9c9', 'center', PALETTE.ink, 10);
    drawText(ctx, 'P / ESC to resume · R to restart', W * 0.5, H * 0.5 + 24, 20, FONT_TEXT, PALETTE.hudDim, 'center');
  }

  function draw(state, screen, best) {
    resetTransform();
    const camX = state.camX;
    const t = state.t;
    const zoneKey = ZONES[state.zoneIndex].key;

    renderSkyOrKitchenWall(zoneKey, t);
    renderDistantHills(camX, zoneKey);
    renderMidParallax(zoneKey, camX);
    renderNearParallax(zoneKey, camX);
    renderFreedomGate(camX, t);
    renderFloor(zoneKey, camX);

    for (const plat of state.platforms) renderPlatform(plat, camX);
    for (const obs of state.obstacles) renderObstacle(obs, camX, t);
    for (const pk of state.pickups) renderPickup(pk, camX, t);
    for (const pu of state.powerups) renderPickup(pu, camX, t);

    const farmerSX = state.player.sx - state.farmer.gap;
    const lunging = state.farmer.lungeT > 0 && state.over === null;
    if (farmerSX > -140) {
      renderFarmerSprite(farmerSX, GY, t, lunging, state.farmer.decoyT > 0);
    }

    const panicked = state.farmer.gap < 150 && state.over === null;
    renderTurkeySprite(state.player.sx, state.player.y, state.player, t, panicked);
    state.particles.draw(ctx, camX);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) renderHud(state, t);
    if (screen === SCREEN_TITLE) renderTitleScreen(t, best);
    else if (screen === SCREEN_PAUSED) renderPausedScreen();
    else if (screen === SCREEN_CAUGHT) renderCaughtScreen(state, t);
    else if (screen === SCREEN_ESCAPED) renderEscapedScreen(state, t);
  }

  return { draw, resize };
}
