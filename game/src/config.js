// Emberfall: shared constants for the survival game.
export const STEP = 1 / 60;
export const VIEW_W = 1280;
export const VIEW_H = 720;

// World size in pixels; the camera follows the player.
export const WORLD_W = 2600;
export const WORLD_H = 1900;

// One full day: 100 seconds of daylight, 50 seconds of night.
export const DAY_LENGTH = 100;
export const NIGHT_LENGTH = 50;

export const PLAYER = {
  radius: 16,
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
};

export const WOLF = {
  radius: 15,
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
};

export const CAMPFIRE = {
  radius: 18,
  lightRadius: 170,
  healPerSecond: 2.5,
};

export const WALL = {
  width: 46,
  height: 18,
  maxHealth: 60,
};

export const BEST_KEY = 'emberfall-best';
