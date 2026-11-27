// Fixed-capacity particle pools allocated once at startup for deterministic simulation.
import { FIELD, PALETTE, POOL } from './config.js';

function allocatePool(size, factory) {
  const items = new Array(size);
  for (let i = 0; i < size; i += 1) items[i] = factory();
  return items;
}

function acquire(pool) {
  for (let i = 0; i < pool.length; i += 1) {
    if (!pool[i].active) return pool[i];
  }
  return null;
}

export function createParticles() {
  const leaves = allocatePool(POOL.leaves, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, size: 6, hue: '#d9822b', sway: 0,
  }));
  const dust = allocatePool(POOL.dust, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, radius: 3, age: 0, ttl: 0.5,
  }));
  const feathers = allocatePool(POOL.feathers, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, age: 0, ttl: 1.1, hue: '#fff',
  }));
  const sparks = allocatePool(POOL.sparks, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, age: 0, ttl: 0.45,
  }));
  const confetti = allocatePool(POOL.confetti, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, age: 0, ttl: 2.0, hue: '#ffd76a',
  }));

  function spawnLeaves(rng, camX) {
    const slot = acquire(leaves);
    if (!slot) return;
    slot.active = true;
    slot.x = camX + FIELD.width + 20 + rng() * 60;
    slot.y = -10 + rng() * (FIELD.height * 0.7);
    slot.vx = -(26 + rng() * 40);
    slot.vy = 24 + rng() * 30;
    slot.angle = rng() * Math.PI * 2;
    slot.spin = (rng() - 0.5) * 3;
    slot.size = 5 + rng() * 6;
    slot.hue = PALETTE.leafColors[Math.floor(rng() * PALETTE.leafColors.length)];
    slot.sway = rng() * Math.PI * 2;
  }

  function spawnDust(x, y) {
    const slot = acquire(dust);
    if (!slot) return;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.vx = -20 - (Math.abs(x) % 17);
    slot.vy = -14 - (Math.abs(y) % 11);
    slot.radius = 3 + (Math.abs(x) % 5);
    slot.age = 0;
    slot.ttl = 0.5;
  }

  function spawnFeathers(x, y, count, hue) {
    for (let i = 0; i < count; i += 1) {
      const slot = acquire(feathers);
      if (!slot) break;
      slot.active = true;
      slot.x = x + (i - count * 0.5) * 6;
      slot.y = y;
      slot.vx = -60 - ((i * 23) % 90);
      slot.vy = -120 - ((i * 37) % 140);
      slot.angle = i * 1.3;
      slot.spin = (i % 5) - 2;
      slot.age = 0;
      slot.ttl = 1.1;
      slot.hue = hue;
    }
  }

  function spawnSparks(x, y) {
    for (let i = 0; i < 10; i += 1) {
      const slot = acquire(sparks);
      if (!slot) break;
      const theta = (i / 10) * Math.PI * 2;
      slot.active = true;
      slot.x = x;
      slot.y = y;
      slot.vx = Math.cos(theta) * 130;
      slot.vy = Math.sin(theta) * 130 - 40;
      slot.age = 0;
      slot.ttl = 0.45;
    }
  }

  function spawnConfetti(x, y, rng) {
    for (let i = 0; i < 60; i += 1) {
      const slot = acquire(confetti);
      if (!slot) break;
      slot.active = true;
      slot.x = x + (rng() - 0.5) * 200;
      slot.y = y - rng() * 120;
      slot.vx = (rng() - 0.5) * 160;
      slot.vy = -60 - rng() * 160;
      slot.angle = rng() * Math.PI;
      slot.spin = (rng() - 0.5) * 9;
      slot.age = 0;
      slot.ttl = 1.6 + rng();
      slot.hue = PALETTE.leafColors[Math.floor(rng() * PALETTE.leafColors.length)];
    }
  }

  function update(dt, camX) {
    for (const p of leaves) {
      if (!p.active) continue;
      p.x += (p.vx + Math.sin(p.sway + p.y * 0.02) * 30) * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (p.x < camX - 40 || p.y > FIELD.height + 20) p.active = false;
    }
    for (const p of dust) {
      if (!p.active) continue;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      if (p.age >= p.ttl) p.active = false;
    }
    for (const p of feathers) {
      if (!p.active) continue;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 320 * dt;
      p.angle += p.spin * dt;
      if (p.age >= p.ttl) p.active = false;
    }
    for (const p of sparks) {
      if (!p.active) continue;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 500 * dt;
      if (p.age >= p.ttl) p.active = false;
    }
    for (const p of confetti) {
      if (!p.active) continue;
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.angle += p.spin * dt;
      if (p.age >= p.ttl || p.y > FIELD.height + 10) p.active = false;
    }
  }

  function draw(ctx, camX) {
    for (const p of leaves) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x - camX, p.y);
      ctx.rotate(p.angle);
      ctx.fillStyle = p.hue;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.size, p.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#c9a06a';
    for (const p of dust) {
      if (!p.active) continue;
      ctx.globalAlpha = 0.5 * (1 - p.age / p.ttl);
      ctx.beginPath();
      ctx.arc(p.x - camX, p.y, p.radius * (1 + p.age * 3), 0, Math.PI * 2);
      ctx.fill();
    }

    for (const p of feathers) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x - camX, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = 1 - p.age / p.ttl;
      ctx.fillStyle = p.hue;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#fff2b0';
    for (const p of sparks) {
      if (!p.active) continue;
      ctx.globalAlpha = 1 - p.age / p.ttl;
      ctx.fillRect(p.x - camX - 2, p.y - 2, 4, 4);
    }

    for (const p of confetti) {
      if (!p.active) continue;
      ctx.save();
      ctx.translate(p.x - camX, p.y);
      ctx.rotate(p.angle);
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.ttl);
      ctx.fillStyle = p.hue;
      ctx.fillRect(-3, -1.5, 6, 3);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  return {
    leaves,
    dust,
    feathers,
    sparks,
    confetti,
    spawnLeaves,
    spawnDust,
    spawnFeathers,
    spawnSparks,
    spawnConfetti,
    update,
    draw,
  };
}
