// Central configuration for The Last Gobble.
// Logical viewport is 1280x480; 1 metre of escape distance equals 8 world pixels.

export const STEP = 1 / 60;
export const METRE = 8;
export const TRACK_METRES = 1000;

export const FIELD = Object.freeze({
  width: 1280,
  height: 480,
  groundY: 430,
});

export const PLAYER_X = 300;
export const PLAYER_X_MIN = 150;
export const PLAYER_X_MAX = 640;

export const PLAYER = Object.freeze({
  width: 46,
  height: 54,
  duckWidth: 56,
  duckHeight: 30,
  lateral: 300,
  runSpeed: 330,
  runSpeedPerZone: 14,
  slideBonus: 90,
  jumpVelocity: -830,
  gravity: 2400,
  glideGravity: 640,
  glideFallSpeed: 150,
  coyote: 0.1,
  jumpBuffer: 0.12,
  dashSpeed: 640,
  dashTime: 0.5,
  dashCooldown: 3.2,
  stunTime: 0.4,
  stunSpeedFactor: 0.45,
  invulnerable: 1.2,
  feathers: 3,
});

export const FARMER = Object.freeze({
  gapStart: 240,
  gapMax: 300,
  pace: 1.0,
  lungeGap: 150,
  lungeEveryMin: 8,
  lungeEveryVar: 4,
  lungeTime: 1.8,
  lungeFactor: 1.18,
  dashGap: 80,
  acornGap: 12,
  catchGap: 0,
});

export const SCORE = Object.freeze({
  acorn: 100,
  zoneBonus: 500,
  escapeBonus: 2000,
  comboWindow: 5,
  comboEvery: 4,
  comboMaxMult: 6,
});

export const ZONES = [
  { key: 'barnyard',  name: 'Barnyard',          m0: 0,   m1: 200 },
  { key: 'pumpkin',   name: 'Pumpkin Patch',     m0: 200, m1: 400 },
  { key: 'cornfield', name: 'Cornfield',         m0: 400, m1: 600 },
  { key: 'woods',     name: 'Autumn Woods',      m0: 600, m1: 800 },
  { key: 'kitchen',   name: 'Farmhouse Kitchen', m0: 800, m1: 1000 },
];

export const PALETTE = Object.freeze({
  ink: '#2a160c',
  hudPanel: 'rgba(26,14,8,0.78)',
  hudEdge: 'rgba(255,196,110,0.45)',
  hudText: '#ffe9c9',
  hudDim: '#d8a86e',
  accent: '#ffb347',
  danger: '#ff5a4e',
  gold: '#ffd76a',
  turkeyBody: '#9a5b33',
  turkeyBelly: '#cf9057',
  turkeyHead: '#e0a35e',
  tail: ['#6e3d20', '#96602c', '#c07f36', '#e0a34a'],
  wattle: '#e5484d',
  beak: '#f2b134',
  farmerHat: '#d9b36a',
  farmerShirt: '#b03a2e',
  farmerOveralls: '#3f5f8a',
  farmerSkin: '#e8b88a',
  farmerBoot: '#5a3a26',
  net: '#d8cfb8',
  barn: '#a83c2e',
  barnRoof: '#6e2a1e',
  fence: '#8a6238',
  hay: '#d9a441',
  hayDark: '#b9822e',
  pumpkin: '#e07b26',
  pumpkinDark: '#b85c17',
  mud: '#5a4632',
  acornCap: '#6b4423',
  acornNut: '#e8b04b',
  leafColors: ['#d9822b', '#e8a83c', '#c14a2e', '#a83c2e', '#e8c15a'],
});

export const FONT_DISPLAY = '"Lilita One", "Nunito", sans-serif';
export const FONT_TEXT = '"Nunito", sans-serif';
export const BEST_KEY = 'last-gobble.best';

export const POOL = Object.freeze({
  leaves: 40,
  dust: 48,
  feathers: 40,
  sparks: 40,
  confetti: 120,
});
