// Pure fixed-step simulation for The Last Gobble.
// Advances player physics, farmer pursuit AI, collisions, pickups, and win/loss endings.
import { FIELD, METRE, PLAYER, PLAYER_X_MIN, PLAYER_X_MAX, FARMER, SCORE } from './config.js';
import {
  buildTrack,
  groundAt,
  zoneAt,
  GATE_X,
  KIND_PUMPKIN,
  KIND_MUD,
  KIND_OVER,
  KIND_FEATHER,
} from './levels.js';
import { createParticles } from './particles.js';

export const EVENT_JUMP = 1;
export const EVENT_LAND = 2;
export const EVENT_HIT = 4;
export const EVENT_ACORN = 8;
export const EVENT_POWER = 16;
export const EVENT_DASH = 32;
export const EVENT_LUNGE = 64;
export const EVENT_ZONE = 128;
export const EVENT_CAUGHT = 256;
export const EVENT_ESCAPED = 512;

const SMASHABLE = new Set(['hay', 'pumpkin']);

export function createWorld(random) {
  const trackSeed = (random() * 0x100000000) | 0 || 1;
  const track = buildTrack(trackSeed);
  const particles = createParticles();

  const player = {
    sx: 300,
    y: FIELD.groundY,
    vy: 0,
    onGround: true,
    coyote: 0,
    buffer: 0,
    ducking: false,
    dashing: 0,
    dashCd: 0,
    stun: 0,
    invuln: 0,
    feathers: PLAYER.feathers,
    runPhase: 0,
    squash: 0,
    gliding: false,
  };

  const farmer = {
    gap: FARMER.gapStart,
    lungeT: 0,
    lungeCd: 5,
    decoyT: 0,
    anim: 0,
  };

  const state = {
    t: 0,
    camX: 0,
    metres: 0,
    player,
    farmer,
    obstacles: track.obstacles,
    platforms: track.platforms,
    pickups: track.pickups.map((item) => ({ ...item, taken: false })),
    powerups: track.powerups.map((item) => ({ ...item, taken: false })),
    particles,
    score: 0,
    combo: 0,
    comboT: 0,
    mult: 1,
    bestCombo: 0,
    acorns: 0,
    zoneIndex: 0,
    bannerT: 0,
    over: null,
    overT: 0,
    stats: { hits: 0, dashes: 0, jumps: 0, nearMisses: 0 },
    leafTimer: 0,
    dustTimer: 0,
  };

  function reset() {
    state.t = 0;
    state.camX = 0;
    state.metres = 0;

    player.sx = 300;
    player.y = FIELD.groundY;
    player.vy = 0;
    player.onGround = true;
    player.coyote = 0;
    player.buffer = 0;
    player.ducking = false;
    player.dashing = 0;
    player.dashCd = 0;
    player.stun = 0;
    player.invuln = 0;
    player.feathers = PLAYER.feathers;
    player.runPhase = 0;
    player.squash = 0;
    player.gliding = false;

    farmer.gap = FARMER.gapStart;
    farmer.lungeT = 0;
    farmer.lungeCd = 5;
    farmer.decoyT = 0;
    farmer.anim = 0;

    for (const obs of state.obstacles) {
      obs.hit = false;
      obs.broken = false;
      obs.counted = false;
      obs.near = false;
      if (obs.kind === KIND_PUMPKIN) obs.px = obs.x;
    }
    for (const pk of state.pickups) pk.taken = false;
    for (const pu of state.powerups) pu.taken = false;

    state.score = 0;
    state.combo = 0;
    state.comboT = 0;
    state.mult = 1;
    state.bestCombo = 0;
    state.acorns = 0;
    state.zoneIndex = 0;
    state.bannerT = 0;
    state.over = null;
    state.overT = 0;
    state.stats = { hits: 0, dashes: 0, jumps: 0, nearMisses: 0 };
    state.leafTimer = 0;
    state.dustTimer = 0;
  }

  function playerWorldX() {
    return state.camX + player.sx;
  }

  function hitbox() {
    const h = player.ducking ? PLAYER.duckHeight : PLAYER.height;
    const w = player.ducking ? PLAYER.duckWidth : PLAYER.width;
    return { x: playerWorldX() - w * 0.5, y: player.y - h, w, h };
  }

  function speedNow() {
    let v = PLAYER.runSpeed + PLAYER.runSpeedPerZone * state.zoneIndex;
    if (player.ducking && player.onGround) v += PLAYER.slideBonus;
    if (player.stun > 0) v *= PLAYER.stunSpeedFactor;
    if (player.dashing > 0) v = PLAYER.dashSpeed;
    return v;
  }

  function applyDamage(flags) {
    player.feathers -= 1;
    player.stun = PLAYER.stunTime;
    player.invuln = PLAYER.invulnerable;
    player.squash = 1;
    state.stats.hits += 1;
    particles.spawnFeathers(playerWorldX(), player.y - 30, 8, '#e8dcc8');
    flags |= EVENT_HIT;
    if (player.feathers <= 0) {
      state.over = 'caught';
      state.overT = state.t;
      flags |= EVENT_CAUGHT;
    }
    return flags;
  }

  function updateFarmer(dt, speed, harmless, flags) {
    farmer.anim += dt;
    if (farmer.decoyT > 0) {
      farmer.decoyT -= dt;
      return flags;
    }

    if (farmer.lungeT > 0) {
      farmer.lungeT -= dt;
    } else {
      farmer.lungeCd -= dt;
      if (farmer.lungeCd <= 0 && !harmless) {
        farmer.lungeT = FARMER.lungeTime;
        const baseCd = Math.max(4, FARMER.lungeEveryMin - state.zoneIndex * 1.2);
        farmer.lungeCd = baseCd + random() * FARMER.lungeEveryVar;
        flags |= EVENT_LUNGE;
      }
    }

    const paceMult = farmer.lungeT > 0 ? FARMER.lungeFactor : FARMER.pace;
    const pursuitDelta = (speed * paceMult - speed) * dt;
    if (!harmless) {
      farmer.gap = Math.min(FARMER.gapMax, farmer.gap - pursuitDelta);
      if (farmer.gap <= FARMER.catchGap) {
        state.over = 'caught';
        state.overT = state.t;
        flags |= EVENT_CAUGHT;
      }
    }
    return flags;
  }

  function checkObstacles(dt, flags) {
    const box = hitbox();
    for (let i = 0; i < state.obstacles.length; i += 1) {
      const obs = state.obstacles[i];
      if (obs.kind === KIND_PUMPKIN) obs.px -= 150 * dt;
      if (obs.broken || obs.kind === KIND_MUD) continue;

      const ox = obs.kind === KIND_PUMPKIN ? obs.px : obs.x;
      if (ox + obs.w < box.x - 4 || ox > box.x + box.w + 4) continue;

      let oy;
      const oh = obs.h;
      if (obs.kind === KIND_OVER) {
        const anchorY = obs.onPlatform ? FIELD.groundY - 100 : FIELD.groundY;
        oy = anchorY - obs.clearance - oh;
      } else {
        oy = FIELD.groundY - oh;
        if (player.onGround && player.y < FIELD.groundY - 40) continue;
      }

      const overlaps =
        box.x < ox + obs.w &&
        box.x + box.w > ox &&
        box.y < oy + oh &&
        box.y + box.h > oy;

      if (overlaps) {
        if (player.invuln > 0) continue;
        if (player.dashing > 0 && SMASHABLE.has(obs.kind)) {
          obs.broken = true;
          state.score += 50;
          particles.spawnFeathers(ox, oy + oh * 0.5, 7, '#d9a441');
          continue;
        }
        if (!obs.counted) obs.counted = true;
        flags = applyDamage(flags);
        if (state.over) break;
      } else if (obs.kind !== KIND_OVER && obs.kind !== KIND_PUMPKIN && !obs.near) {
        if (box.y + box.h <= oy + 6 && box.x + box.w > ox && box.x < ox + obs.w) {
          obs.near = true;
          state.stats.nearMisses += 1;
        }
      }
    }
    return flags;
  }

  function checkPickups(dt, pw, flags) {
    const centerY = player.y - PLAYER.height * 0.5;

    for (const pk of state.pickups) {
      if (pk.taken) continue;
      const dx = pk.x - pw;
      const dy = pk.y - centerY;
      if (dx * dx + dy * dy < 34 * 34) {
        pk.taken = true;
        state.acorns += 1;
        state.combo = state.comboT > 0 ? state.combo + 1 : 1;
        state.comboT = SCORE.comboWindow;
        state.mult = Math.min(1 + Math.floor(state.combo / SCORE.comboEvery), SCORE.comboMaxMult);
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        state.score += SCORE.acorn * state.mult;
        farmer.gap = Math.min(FARMER.gapMax, farmer.gap + FARMER.acornGap);
        particles.spawnSparks(pk.x, pk.y);
        flags |= EVENT_ACORN;
      }
    }

    if (state.comboT > 0) {
      state.comboT -= dt;
      if (state.comboT <= 0) {
        state.combo = 0;
        state.mult = 1;
      }
    }

    for (const pu of state.powerups) {
      if (pu.taken) continue;
      const dx = pu.x - pw;
      const dy = pu.y - centerY;
      if (dx * dx + dy * dy < 40 * 40) {
        pu.taken = true;
        flags |= EVENT_POWER;
        if (pu.kind === KIND_FEATHER) {
          if (player.feathers < PLAYER.feathers) player.feathers += 1;
          else state.score += 500;
          player.invuln = Math.max(player.invuln, 2);
          particles.spawnFeathers(pu.x, pu.y, 10, '#7fd4ff');
        } else {
          farmer.decoyT = 3.4;
          particles.spawnFeathers(pu.x, pu.y, 10, '#ffd76a');
        }
      }
    }
    return flags;
  }

  function step(dt, ctl, harmless = false) {
    let flags = 0;
    state.t += dt;
    const pw = playerWorldX();

    if (state.over === null) {
      player.sx = Math.min(PLAYER_X_MAX, Math.max(PLAYER_X_MIN, player.sx + ctl.move * PLAYER.lateral * dt));

      if (ctl.jump) player.buffer = PLAYER.jumpBuffer;
      else if (player.buffer > 0) player.buffer -= dt;

      if (player.buffer > 0 && (player.onGround || player.coyote > 0)) {
        player.vy = PLAYER.jumpVelocity;
        player.onGround = false;
        player.coyote = 0;
        player.buffer = 0;
        player.squash = -0.6;
        state.stats.jumps += 1;
        flags |= EVENT_JUMP;
      }

      if (player.onGround) player.coyote = PLAYER.coyote;
      else if (player.coyote > 0) player.coyote -= dt;

      const gliding = !player.onGround && player.vy > 0 && ctl.jumpHeld;
      player.gliding = gliding;
      const grav = gliding ? PLAYER.glideGravity : PLAYER.gravity;
      player.vy += grav * dt;
      if (gliding && player.vy > PLAYER.glideFallSpeed) player.vy = PLAYER.glideFallSpeed;
      player.y += player.vy * dt;

      const floorY = groundAt(state.platforms, pw);
      if (player.y >= floorY && player.vy >= 0) {
        if (!player.onGround && player.vy > 300) flags |= EVENT_LAND;
        player.y = floorY;
        player.vy = 0;
        player.onGround = true;
        player.squash = Math.min(1, player.squash + 0.8);
      } else if (player.y < floorY) {
        player.onGround = false;
      }

      player.ducking = ctl.down && player.onGround;
      if (player.squash > -1) player.squash = Math.max(-1, player.squash - dt * 6);
      if (player.dashing > 0) player.dashing -= dt;
      if (player.dashCd > 0) player.dashCd -= dt;
      if (player.stun > 0) player.stun -= dt;
      if (player.invuln > 0) player.invuln -= dt;

      if (ctl.dash && player.dashCd <= 0) {
        player.dashing = PLAYER.dashTime;
        player.dashCd = PLAYER.dashCooldown;
        state.stats.dashes += 1;
        farmer.gap = Math.min(FARMER.gapMax, farmer.gap + FARMER.dashGap);
        particles.spawnFeathers(pw, player.y - 20, 6, '#ffd76a');
        flags |= EVENT_DASH;
      }

      let speed = speedNow();
      if (player.onGround && player.y > FIELD.groundY - 60) {
        for (const obs of state.obstacles) {
          if (obs.kind === KIND_MUD && pw > obs.x && pw < obs.x + obs.w) {
            speed *= 0.45;
            break;
          }
        }
      }

      state.camX += speed * dt;
      state.metres = (state.camX + player.sx) / METRE;

      const nextZone = zoneAt(state.metres);
      if (nextZone !== state.zoneIndex) {
        state.zoneIndex = nextZone;
        state.bannerT = 2.2;
        state.score += SCORE.zoneBonus;
        flags |= EVENT_ZONE;
      }
      if (state.bannerT > 0) state.bannerT -= dt;

      flags = updateFarmer(dt, speed, harmless, flags);
      if (!harmless && state.over === null) {
        flags = checkObstacles(dt, flags);
        flags = checkPickups(dt, pw, flags);
      } else {
        for (const obs of state.obstacles) {
          if (obs.kind === KIND_PUMPKIN) obs.px -= 150 * dt;
        }
      }

      if (pw >= GATE_X && state.over === null) {
        state.over = 'escaped';
        state.overT = state.t;
        state.score += SCORE.escapeBonus;
        flags |= EVENT_ESCAPED;
        particles.spawnConfetti(pw, FIELD.groundY - 200, random);
      }

      state.leafTimer -= dt;
      if (state.leafTimer <= 0) {
        state.leafTimer = 0.16 + random() * 0.2;
        particles.spawnLeaves(random, state.camX);
      }
      if (player.onGround && !player.ducking) {
        state.dustTimer -= dt;
        if (state.dustTimer <= 0) {
          state.dustTimer = 0.09;
          particles.spawnDust(pw - 14, player.y - 2);
        }
      }
      player.runPhase += speed * dt * 0.055;
    }

    particles.update(dt, state.camX);
    return flags;
  }

  reset();
  return { state, reset, step, playerWorldX, speedNow };
}
