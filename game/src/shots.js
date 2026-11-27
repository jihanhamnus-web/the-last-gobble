// Scripted deterministic scene staging for ?shot=title|chase|kitchen|escaped|caught.
// Advances the real fixed-step simulation via an autopilot so every render is authentic.
import { STEP, FIELD, PLAYER } from './config.js';
import { hash2 } from './random.js';
import { KIND_MUD, KIND_OVER } from './levels.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_CAUGHT, SCREEN_ESCAPED } from './render.js';

export function autopilot(world, lookaheadPx, allowDash) {
  const s = world.state;
  const p = s.player;
  const ctl = { move: 0, jump: false, jumpHeld: false, down: false, dash: false };
  if (s.over) return ctl;

  const pw = world.playerWorldX();
  const speed = world.speedNow();
  const boxH = p.ducking ? PLAYER.duckHeight : PLAYER.height;

  let nearestOver = null;
  let nearestGround = null;
  let overRelSpeed = speed;
  let groundRelSpeed = speed;

  for (const obs of s.obstacles) {
    if (obs.broken) continue;
    const ox = obs.kind === 'pumpkin' ? obs.px : obs.x;
    const dist = ox - pw;
    if (dist < -130 || dist > lookaheadPx) continue;

    const relV = obs.kind === 'pumpkin' ? speed + 150 : speed;
    if (obs.kind === KIND_OVER) {
      const anchorY = obs.onPlatform ? FIELD.groundY - 100 : FIELD.groundY;
      const bottomEdge = anchorY - obs.clearance;
      if (bottomEdge - (p.y - boxH) < boxH - 2 && dist < lookaheadPx * 0.9) {
        if (nearestOver === null || dist < nearestOver) {
          nearestOver = dist;
          overRelSpeed = relV;
        }
      }
      continue;
    }

    if (obs.kind === KIND_MUD) {
      if (p.onGround && p.y > FIELD.groundY - 40 && obs.w < 170 && dist < relV * 0.55) {
        if (nearestGround === null || dist < nearestGround) {
          nearestGround = dist;
          groundRelSpeed = relV;
        }
      }
      continue;
    }

    if (p.onGround && p.y < FIELD.groundY - 40) continue;
    if (dist > -30 && dist < relV * 0.7) {
      if (nearestGround === null || dist < nearestGround) {
        nearestGround = dist;
        groundRelSpeed = relV;
      }
    }
  }

  if (nearestOver !== null && nearestOver < overRelSpeed * 1.2 && nearestOver > -120) {
    ctl.down = true;
  } else if (nearestGround !== null && nearestGround < groundRelSpeed * 0.42 && nearestGround > -10) {
    ctl.jump = true;
  }

  ctl.jumpHeld = p.onGround ? ctl.jump : (nearestGround !== null && nearestGround < groundRelSpeed * 0.95);

  const primaryDist = nearestOver !== null && (nearestGround === null || nearestOver < nearestGround)
    ? nearestOver
    : nearestGround;

  if (primaryDist === null || primaryDist > 260) {
    let targetAcorn = null;
    for (const pk of s.pickups) {
      if (pk.taken) continue;
      const dist = pk.x - pw;
      if (dist > -20 && dist < 300 && Math.abs(pk.y - (p.y - 30)) < 90) {
        if (!targetAcorn || dist < targetAcorn.dist) targetAcorn = { dist, x: pk.x };
      }
    }
    if (targetAcorn) {
      const dx = targetAcorn.x - pw;
      ctl.move = dx > 14 ? 1 : dx < -14 ? -1 : 0;
    }
  } else if (primaryDist < 200) {
    for (const obs of s.obstacles) {
      if (obs.broken || obs.kind === KIND_OVER || obs.kind === KIND_MUD) continue;
      const ox = obs.kind === 'pumpkin' ? obs.px : obs.x;
      const dist = ox - pw;
      if (dist > -20 && dist < 190 && obs.w > 70) {
        ctl.move = pw + PLAYER.width * 0.5 < ox + obs.w * 0.5 ? -1 : 1;
      }
    }
  }

  if (primaryDist === null || primaryDist > 200) {
    for (const plat of s.platforms) {
      const dist = plat.x - pw;
      if (dist > 0 && dist < speed * 0.55 && p.onGround && p.y > FIELD.groundY - 40) {
        ctl.jump = true;
        ctl.jumpHeld = true;
        break;
      }
    }
  }

  if (allowDash && s.farmer.gap < 140 && p.dashCd <= 0) {
    ctl.dash = true;
  }
  return ctl;
}

function simulateUntil(world, maxSec, lookaheadPx, allowDash, stopPredicate) {
  const maxSteps = Math.floor(maxSec / STEP);
  for (let i = 0; i < maxSteps; i += 1) {
    if (stopPredicate && stopPredicate(world)) break;
    world.step(STEP, autopilot(world, lookaheadPx, allowDash), false);
    if (world.state.over) break;
  }
}

export function stageShot(sceneName, world) {
  world.reset();
  const s = world.state;

  if (sceneName === 'title') {
    const idle = { move: 0, jump: false, jumpHeld: false, down: false, dash: false };
    for (let i = 0; i < Math.floor(14 / STEP); i += 1) {
      world.step(STEP, idle, true);
      const slot = Math.round((s.camX * 0.55 + 640) / 620);
      const barnScreenX = slot * 620 - s.camX * 0.55;
      if (barnScreenX > 420 && barnScreenX < 1050 && hash2(slot, 17) < 0.5) break;
    }
    s.farmer.gap = 185;
    return { screen: SCREEN_TITLE, best: 0 };
  }

  if (sceneName === 'chase') {
    simulateUntil(world, 60, 620, true, (w) => {
      const st = w.state;
      return st.metres > 210 && st.metres < 340 && !st.player.onGround && st.player.y < 360 && st.farmer.gap < 280;
    });
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (sceneName === 'kitchen') {
    simulateUntil(world, 300, 560, true, (w) => {
      const st = w.state;
      if (st.zoneIndex < 4) return false;
      const pw = st.camX + st.player.sx;
      let hasThreat = false;
      for (const obs of st.obstacles) {
        if (obs.broken || obs.kind === KIND_MUD) continue;
        const ox = obs.kind === 'pumpkin' ? obs.px : obs.x;
        const dist = ox - pw;
        const isKitchenHazard = obs.kind === 'oven' || (obs.kind === 'over' && obs.decor === 'knife');
        if (isKitchenHazard && dist > 60 && dist < 420) {
          hasThreat = true;
          break;
        }
      }
      return hasThreat && st.farmer.lungeT > 0 && st.farmer.lungeT < 1.6;
    });
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (sceneName === 'escaped') {
    simulateUntil(world, 400, 640, true, (w) => w.state.over === 'escaped');
    return { screen: s.over === 'escaped' ? SCREEN_ESCAPED : SCREEN_CAUGHT, best: s.score };
  }

  if (sceneName === 'caught') {
    simulateUntil(world, 400, 260, false, (w) => w.state.over === 'caught');
    return { screen: SCREEN_CAUGHT, best: 0 };
  }

  return { screen: SCREEN_TITLE, best: 0 };
}
