// STARHOOK — Salvage Rush: tuning constants. One file, one job: every
// number that shapes how the game feels lives here so the rest of the code
// reads as rules, not magic numbers.
export const VIEW = { w: 1280, h: 720 };

export const SHIP = {
  radius: 16,
  thrust: 620, // px/s^2 while a thrust key is held
  maxSpeed: 340,
  drag: 0.92, // velocity kept per second^? applied as exponential damp
  turn: 0, // the pod aims with the mouse; it has no turn rate
  invulnSeconds: 2.2,
};

export const HOOK = {
  range: 330,
  outSpeed: 950,
  reelSpeed: 780,
  cooldown: 0.28,
};

export const SHARD = {
  radius: 13,
  driftMin: 18,
  driftMax: 55,
  points: { shard: 10, prism: 25, core: 100 },
  // Field population targets, before wave scaling.
  baseCount: 9,
  coreChance: 0.14,
  prismChance: 0.3,
};

export const MINE = {
  radius: 19,
  driftMin: 22,
  driftMax: 70,
  nearMissRadius: 62, // passing inside this without touching pays a bonus
  nearMissPoints: 5,
};

export const EEL = {
  radius: 13,
  speedMin: 95,
  speedMax: 150,
  hookPoints: 50,
  firstWave: 3,
};

export const POWERUP = {
  radius: 15,
  everySeconds: 19,
  kinds: ['shield', 'magnet', 'slow'],
  slowSeconds: 6,
  magnetSeconds: 8,
};

export const WAVES = {
  quotaBase: 6, // shards to collect to clear wave 1
  quotaPerWave: 2,
  minesBase: 3, // mines present at wave 1
  minesPerWave: 1,
  minesMax: 14,
  eelBase: 0,
  eelPerWave: 1, // from EEL.firstWave, capped below
  eelMax: 3,
  waveClearBonus: 150,
};

export const LIVES = 3;
export const COMBO_MAX = 8; // multiplier caps at x8
export const COMBO_WINDOW = 6; // seconds a combo survives without a grab

export const COLORS = {
  bg: '#05070f',
  star: '#cdd8ff',
  shard: '#37e6ff',
  prism: '#ff5df2',
  core: '#ffc93c',
  mine: '#ff3b5c',
  eel: '#7dff5e',
  ship: '#e8f6ff',
  hook: '#9be8ff',
  shield: '#4dd8ff',
  magnet: '#5eff8a',
  slow: '#b78cff',
  hud: '#eaf6ff',
  dim: '#8fa3c0',
};

export const KEYS = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  fire: ['Space'],
  restart: ['KeyR'],
  pause: ['KeyP'],
};
