// Emberfall: shared constants for the survival game.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// World size in pixels; the camera follows the player.
export const WORLD_W = 2600;
export const WORLD_H = 1900;

// One full day is split into three phases, like a Don't Starve-style
// clock: a long day, a short orange dusk, then a dangerous night.
export const DAY_LENGTH = 70;
export const DUSK_LENGTH = 20;
export const NIGHT_LENGTH = 60;
export const CYCLE = DAY_LENGTH + DUSK_LENGTH + NIGHT_LENGTH;

// Survive this many days and the game is won (dawn of day WIN_DAY + 1).
export const WIN_DAY = 10;

export function phaseOf(time) {
  const t = ((time % CYCLE) + CYCLE) % CYCLE;
  if (t < DAY_LENGTH) return { phase: 'day', frac: t / DAY_LENGTH };
  if (t < DAY_LENGTH + DUSK_LENGTH) return { phase: 'dusk', frac: (t - DAY_LENGTH) / DUSK_LENGTH };
  return { phase: 'night', frac: (t - DAY_LENGTH - DUSK_LENGTH) / NIGHT_LENGTH };
}

export const PLAYER = {
  radius: 22,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains slowly in daylight and faster at night.
  hungerDrainDay: 0.55,
  hungerDrainNight: 0.95,
  starveDamage: 2.2,
  attackDamage: 25,
  attackRange: 64,
  attackCooldown: 0.45,
  gatherRange: 56,
};

// Sanity (理智值): the mind meter. Darkness and shadow creatures drain
// it; firelight and daylight restore it. Below the threshold, shadow
// wisps appear and the screen closes in.
export const SANITY = {
  max: 100,
  lowThreshold: 30,
  drainDark: 1.6, // per second, at night away from any light
  drainDusk: 0.3,
  drainWisp: 4, // per second while a wisp touches the player
  regenFire: 2.0,
  regenDay: 0.8,
  darkDamage: 1.2, // HP per second at night away from light
};

export const WISP = {
  radius: 14,
  speed: 42,
  maxHealth: 10,
  touchDamage: 5,
  maxCount: 2,
};

export const TORCH = {
  lightRadius: 170,
  duration: 60, // seconds of light per torch
};

// Crafting recipes. Costs are in inventory units; cooked berries also
// need a campfire nearby. All original Emberfall ideas.
export const CRAFT = {
  torch: { wood: 1, stone: 0, berries: 0 },
  axe: { wood: 1, stone: 1, berries: 0 },
  cooked: { wood: 0, stone: 0, berries: 1 },
};

export const GATHER = {
  treeHits: 3,
  rockHits: 3,
  bushHits: 1,
  woodPerTree: 3,
  stonePerRock: 3,
  berriesPerBush: 3,
  bushRegrow: 55,
  gatherCooldown: 0.38,
};

export const BUILD = {
  campfire: { wood: 2, stone: 1 },
  wall: { wood: 4, stone: 0 },
  crate: { wood: 3, stone: 0 },
};

export const WOLF = {
  radius: 19,
  speed: 132,
  maxHealth: 40,
  damage: 8,
  attackCooldown: 1.0,
  attackRange: 44,
  // Wolves will not step inside a campfire's light.
  fireKeepAway: 150,
  // Extra wolves each night, capped.
  baseCount: 2,
  perNight: 1,
  maxCount: 6,
  // Every 3rd night a pack hunts: this many extra wolves.
  packBonus: 2,
};

export const CAMPFIRE = {
  radius: 18,
  lightRadius: 240,
  healPerSecond: 2.5,
};

export const WALL = {
  width: 46,
  height: 18,
  maxHealth: 60,
};

export const BEST_KEY = 'emberfall-best';
