// Track generator for all five zones leading up to the 1000 m Freedom Gate.
import { FIELD, METRE, TRACK_METRES, ZONES } from './config.js';
import { createRandom } from './random.js';

export const GATE_X = TRACK_METRES * METRE;

export const KIND_HAY = 'hay';
export const KIND_FENCE = 'fence';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_CORNWALL = 'cornwall';
export const KIND_TABLE = 'table';
export const KIND_OVEN = 'oven';
export const KIND_MUD = 'mud';
export const KIND_OVER = 'over';
export const KIND_ACORN = 'acorn';
export const KIND_FEATHER = 'feather';
export const KIND_SCARECROW = 'scarecrow';

const FLOOR_Y = FIELD.groundY;

const ZONE_RULES = {
  barnyard: {
    weights: [
      [KIND_HAY, 0.32],
      [KIND_FENCE, 0.26],
      [KIND_MUD, 0.16],
      [KIND_OVER, 0.26],
    ],
    overheadDecor: ['net', 'bunting'],
    platformRate: 0.16,
    spacing: 250,
  },
  pumpkin: {
    weights: [
      [KIND_PUMPKIN, 0.34],
      [KIND_HAY, 0.2],
      [KIND_FENCE, 0.2],
      [KIND_OVER, 0.16],
      [KIND_MUD, 0.1],
    ],
    overheadDecor: ['vine'],
    platformRate: 0.14,
    spacing: 240,
  },
  cornfield: {
    weights: [
      [KIND_CORNWALL, 0.36],
      [KIND_MUD, 0.2],
      [KIND_OVER, 0.24],
      [KIND_HAY, 0.2],
    ],
    overheadDecor: ['branch'],
    platformRate: 0.2,
    spacing: 230,
  },
  woods: {
    weights: [
      [KIND_FENCE, 0.28],
      [KIND_OVER, 0.36],
      [KIND_HAY, 0.16],
      [KIND_MUD, 0.2],
    ],
    overheadDecor: ['branch', 'lantern'],
    platformRate: 0.22,
    spacing: 225,
  },
  kitchen: {
    weights: [
      [KIND_OVEN, 0.3],
      [KIND_TABLE, 0.26],
      [KIND_OVER, 0.44],
    ],
    overheadDecor: ['knife', 'pan'],
    platformRate: 0,
    spacing: 205,
  },
};

const DIMENSIONS = {
  hay:      { w: [50, 66],  h: [42, 52] },
  fence:    { w: [36, 46],  h: [74, 84] },
  cornwall: { w: [60, 80],  h: [78, 90] },
  table:    { w: [70, 90],  h: [62, 72] },
  oven:     { w: [92, 108], h: [100, 112] },
  pumpkin:  { w: [40, 48],  h: [40, 48] },
  over:     { w: [64, 120], h: [22, 34], clearance: [36, 46] },
  mud:      { w: [110, 210], h: 14 },
};

function between(rng, bounds) {
  return bounds[0] + rng() * (bounds[1] - bounds[0]);
}

function chooseWeighted(rng, entries) {
  let total = 0;
  for (const entry of entries) total += entry[1];
  let cursor = rng() * total;
  for (const [label, weight] of entries) {
    cursor -= weight;
    if (cursor <= 0) return label;
  }
  return entries[entries.length - 1][0];
}

function pushAcornArc(pickups, centerX, peakBaseY, spread, count, lift) {
  for (let idx = 0; idx < count; idx += 1) {
    const u = count > 1 ? idx / (count - 1) : 0.5;
    pickups.push({
      kind: KIND_ACORN,
      x: centerX + (u - 0.5) * spread,
      y: peakBaseY - Math.sin(u * Math.PI) * lift,
    });
  }
}

export function buildTrack(seed) {
  const obstacles = [];
  const platforms = [];
  const pickups = [];
  const powerups = [];

  ZONES.forEach((zone, zIdx) => {
    const rule = ZONE_RULES[zone.key];
    const rng = createRandom((seed ^ (zIdx * 7919 + 13)) | 0);
    const zStart = zone.m0 * METRE;
    const zEnd = zone.m1 * METRE;
    let cursorX = zStart + 320 + rng() * 120;

    while (cursorX < zEnd - 260) {
      const kind = chooseWeighted(rng, rule.weights);

      if (kind === KIND_MUD) {
        const w = between(rng, DIMENSIONS.mud.w);
        obstacles.push({ kind, x: cursorX, w, h: DIMENSIONS.mud.h, decor: 'mud' });
        cursorX += w + between(rng, [rule.spacing, rule.spacing + 200]) - zIdx * 16;
        continue;
      }

      if (kind === KIND_OVER) {
        const w = between(rng, DIMENSIONS.over.w);
        const h = between(rng, DIMENSIONS.over.h);
        const clearance = between(rng, DIMENSIONS.over.clearance);
        const decor = rule.overheadDecor[Math.floor(rng() * rule.overheadDecor.length)];
        obstacles.push({ kind, x: cursorX, w, h, clearance, decor });
        const count = 3 + Math.floor(rng() * 3);
        pushAcornArc(pickups, cursorX + w * 0.5, FLOOR_Y - clearance - h - 26, w * 0.32 * (count - 1), count, 34);
        cursorX += w + between(rng, [rule.spacing, rule.spacing + 190]) - zIdx * 16;
        continue;
      }

      const spec = DIMENSIONS[kind];
      const w = between(rng, spec.w);
      const h = between(rng, spec.h);
      obstacles.push({ kind, x: cursorX, w, h, decor: kind, px: cursorX });

      if (kind !== KIND_PUMPKIN && rng() < 0.55) {
        const count = 3 + Math.floor(rng() * 3);
        pushAcornArc(pickups, cursorX + w * 0.5, FLOOR_Y - h - 30, 26 * (count - 1), count, 30);
      }

      cursorX += w + Math.max(200, between(rng, [rule.spacing, rule.spacing + 190]) - zIdx * 18);

      if (rng() < rule.platformRate) {
        const platX = cursorX + 40;
        const platW = 200 + rng() * 130;
        const topY = FLOOR_Y - 100;
        platforms.push({ x: platX, w: platW, topY });

        const count = 4 + Math.floor(rng() * 3);
        for (let idx = 0; idx < count; idx += 1) {
          const frac = idx / (count - 1);
          pickups.push({
            kind: KIND_ACORN,
            x: platX + 24 + (platW - 48) * frac,
            y: topY - 26,
          });
        }

        if (rng() < 0.4) {
          obstacles.push({
            kind: KIND_OVER,
            x: platX + platW * 0.5 - 40,
            w: 80,
            h: 24,
            clearance: 40,
            decor: 'branch',
            onPlatform: true,
          });
        }
        cursorX += platW + 120 + rng() * 160;
      }
    }

    const pKind = zIdx % 2 === 0 ? KIND_SCARECROW : KIND_FEATHER;
    const px = (zStart + zEnd) * 0.5 + (rng() - 0.5) * 300;
    const nearbyPlat = platforms.find((pl) => px > pl.x - 60 && px < pl.x + pl.w + 60);
    powerups.push({
      kind: pKind,
      x: px,
      y: nearbyPlat ? nearbyPlat.topY - 30 : FLOOR_Y - 30,
    });
  });

  pushAcornArc(pickups, GATE_X - 300, FLOOR_Y - 60, 240, 5, 40);

  return { obstacles, platforms, pickups, powerups, gateX: GATE_X };
}

export function groundAt(platforms, worldX) {
  let highest = FLOOR_Y;
  for (let i = 0; i < platforms.length; i += 1) {
    const pl = platforms[i];
    if (worldX >= pl.x && worldX <= pl.x + pl.w && pl.topY < highest) {
      highest = pl.topY;
    }
  }
  return highest;
}

export function zoneAt(metres) {
  for (let i = 0; i < ZONES.length; i += 1) {
    if (metres < ZONES[i].m1) return i;
  }
  return ZONES.length - 1;
}
