// Emberfall: the world simulation. Everything the game is lives here:
// terrain, resources, the player, wolves, building, day and night, hunger
// and health, score. It knows nothing about the canvas or the keyboard;
// main.js turns input into a control object, and shots.js steers one.
import {
  BUILD, CAMPFIRE, CRAFT, CYCLE, DAY_LENGTH, DUSK_LENGTH, GATHER, NIGHT_LENGTH,
  PLAYER, SANITY, TORCH, WALL, WIN_DAY, WISP, WOLF, WORLD_H, WORLD_W,
} from './config.js';
import { phaseOf } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_GATHER = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_SLAIN = 32;
export const EVENT_DAY = 64;
export const EVENT_NIGHT = 128;
export const EVENT_WIN = 256;
export const EVENT_CRAFT = 512;

const TREE_R = 20;
const ROCK_R = 22;
const BUSH_R = 18;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

// Push a circle out of another circle; returns true when it overlapped.
function pushOutCircle(obj, cx, cy, radius) {
  const d = dist(obj.x, obj.y, cx, cy);
  const min = radius + obj.radius;
  if (d >= min || d === 0) return false;
  const nx = (obj.x - cx) / d;
  const ny = (obj.y - cy) / d;
  obj.x = cx + nx * min;
  obj.y = cy + ny * min;
  return true;
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    isNight: false,
    phase: 'day',
    phaseFrac: 0,
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2, radius: PLAYER.radius,
      facing: -Math.PI / 2, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      sanity: SANITY.max,
      attackCd: 0, gatherCd: 0, gatherTarget: null, gatherProgress: 0,
      swing: 0, hurtFlash: 0,
    },
    inv: { wood: 0, stone: 0, berries: 0, meat: 0, cooked: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    patches: [],
    pond: { x: 0, y: 0, rx: 280, ry: 160 },
    campfires: [],
    walls: [],
    crates: [],
    tufts: [],
    wolves: [],
    wisps: [],
    mushrooms: [],
    pebbles: [],
    edgeTrees: [],
    fireflies: [],
    leaves: [],
    birds: [],
    birdTimer: 14,
    leafTimer: 0,
    particles: [],
    floaters: [],
    messages: [],
    score: 0,
    gathered: 0,
    slain: 0,
    built: 0,
    crafted: 0,
    torchTime: 0,
    hasAxe: false,
    craftOpen: false,
    won: false,
    wolvesSpawnedTonight: 0,
    nightAnnounced: false,
    over: false,
  };

  function log(text) {
    // Never repeat a line that is already on screen — the old play shot
    // showed "Berries picked..." twice and it reads like a bug.
    if (state.messages.slice(-3).some((m) => m.text === text)) return;
    state.messages.push({ text, t: state.time });
    if (state.messages.length > 4) state.messages.shift();
  }

  function floatText(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color || '#fff', life: 1.1 });
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random.next() * Math.PI * 2;
      const s = random.range(speed * 0.3, speed);
      state.particles.push({
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        life: random.range(0.35, 0.7), maxLife: 0.7, color, size: random.range(2, 4.5),
      });
    }
  }

  function farFromSpawn(x, y) {
    return dist(x, y, state.player.x, state.player.y) > 260;
  }

  function scatter(count, minGap, place) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < count * 60) {
      guard += 1;
      const x = random.range(90, WORLD_W - 90);
      const y = random.range(90, WORLD_H - 90);
      if (!farFromSpawn(x, y)) continue;
      if (placed.some((p) => dist(p.x, p.y, x, y) < minGap)) continue;
      // Keep the pond clear.
      const px = (x - state.pond.x) / state.pond.rx;
      const py = (y - state.pond.y) / state.pond.ry;
      if (px * px + py * py < 1.35) continue;
      placed.push({ x, y });
      place(x, y);
    }
    return placed;
  }

  function reset() {
    state.time = 0;
    state.day = 1;
    state.isNight = false;
    state.phase = 'day';
    state.phaseFrac = 0;
    state.player.x = WORLD_W / 2;
    state.player.y = WORLD_H / 2;
    state.player.facing = -Math.PI / 2;
    state.player.health = PLAYER.maxHealth;
    state.player.hunger = PLAYER.maxHunger;
    state.player.sanity = SANITY.max;
    state.player.attackCd = 0;
    state.player.gatherCd = 0;
    state.player.gatherTarget = null;
    state.player.gatherProgress = 0;
    state.player.swing = 0;
    state.player.hurtFlash = 0;
    state.inv = { wood: 0, stone: 0, berries: 0, meat: 0, cooked: 0 };
    state.trees = [];
    state.rocks = [];
    state.bushes = [];
    state.flowers = [];
    state.patches = [];
    state.campfires = [];
    state.walls = [];
    state.crates = [];
    state.tufts = [];
    state.wolves = [];
    state.wisps = [];
    state.mushrooms = [];
    state.pebbles = [];
    state.edgeTrees = [];
    state.fireflies = [];
    state.leaves = [];
    state.birds = [];
    state.birdTimer = 14;
    state.leafTimer = 0;
    state.particles = [];
    state.floaters = [];
    state.messages = [];
    state.score = 0;
    state.gathered = 0;
    state.slain = 0;
    state.built = 0;
    state.crafted = 0;
    state.torchTime = 0;
    state.hasAxe = false;
    state.craftOpen = false;
    state.won = false;
    state.wolvesSpawnedTonight = 0;
    state.nightAnnounced = false;
    state.over = false;

    state.pond.x = WORLD_W * 0.22;
    state.pond.y = WORLD_H * 0.24;

    // A busy, lived-in world: roughly triple the trees and double the
    // rocks and bushes of the first version, plus grass tufts everywhere,
    // so no camera frame is ever big empty green.
    scatter(110, 78, (x, y) => state.trees.push({
      x, y, hp: GATHER.treeHits, maxHp: GATHER.treeHits, sway: random.range(0, Math.PI * 2),
      size: random.range(0.85, 1.25),
    }));
    scatter(44, 88, (x, y) => state.rocks.push({
      x, y, hp: GATHER.rockHits, maxHp: GATHER.rockHits, seed: random.next() * 10,
    }));
    scatter(34, 96, (x, y) => state.bushes.push({
      x, y, hp: GATHER.bushHits, maxHp: GATHER.bushHits, berries: GATHER.berriesPerBush, regrow: 0,
    }));
    scatter(200, 50, (x, y) => state.flowers.push({
      x, y, color: random.pick(['#f6d365', '#fda085', '#e58eec', '#fff3b0']),
    }));
    // Terrain zones instead of one flat green: meadow patches, a winding
    // dirt path from camp to the pond, wetland ringing the pond, and stony
    // ground. Each patch carries its own type so the renderer can paint
    // it with the right colour and grain.
    scatter(160, 45, (x, y) => state.patches.push({
      x, y, r: random.range(24, 60), shade: random.range(-8, 10), type: 'meadow',
    }));
    scatter(30, 60, (x, y) => state.patches.push({
      x, y, r: random.range(20, 44), shade: random.range(-4, 6), type: 'stone',
    }));
    for (let i = 0; i < 26; i += 1) {
      const f = i / 25;
      const cx = WORLD_W / 2 + (state.pond.x - WORLD_W / 2) * f + Math.sin(f * 5.2) * 130 * (1 - f);
      const cy = WORLD_H / 2 + (state.pond.y - WORLD_H / 2) * f + Math.cos(f * 4.1) * 90 * (1 - f);
      state.patches.push({
        x: cx, y: cy, r: random.range(26, 40), shade: 0, type: 'dirt',
        foot: random.next() * 10,
      });
    }
    for (let i = 0; i < 24; i += 1) {
      const a = (i / 24) * Math.PI * 2 + random.range(-0.1, 0.1);
      const rr = random.range(1.05, 1.3);
      state.patches.push({
        x: state.pond.x + Math.cos(a) * state.pond.rx * rr,
        y: state.pond.y + Math.sin(a) * state.pond.ry * rr,
        r: random.range(22, 40), shade: random.range(-6, 4), type: 'wet',
      });
    }
    scatter(320, 26, (x, y) => state.tufts.push({ x, y, seed: random.next() * 10 }));
    scatter(36, 70, (x, y) => state.mushrooms.push({
      x, y, cap: random.pick(['#c44536', '#d98e32', '#8a5a44']), seed: random.next() * 10,
    }));
    scatter(70, 40, (x, y) => state.pebbles.push({
      x, y, r: random.range(3, 7), shade: random.range(-10, 10),
    }));
    // A ring of dark forest silhouettes along the world border: depth at
    // the edge of every frame, so the valley feels enclosed, not infinite.
    for (let x = 20; x < WORLD_W; x += 64) {
      state.edgeTrees.push({ x: x + random.range(-12, 12), y: random.range(6, 34), s: random.range(0.9, 1.5) });
      state.edgeTrees.push({ x: x + random.range(-12, 12), y: WORLD_H - random.range(6, 34), s: random.range(0.9, 1.5) });
    }
    for (let y = 90; y < WORLD_H; y += 64) {
      state.edgeTrees.push({ x: random.range(6, 30), y: y + random.range(-12, 12), s: random.range(0.9, 1.5) });
      state.edgeTrees.push({ x: WORLD_W - random.range(6, 30), y: y + random.range(-12, 12), s: random.range(0.9, 1.5) });
    }
    // Fireflies live in the world and only show after dark.
    for (let i = 0; i < 26; i += 1) {
      state.fireflies.push({
        x: random.range(60, WORLD_W - 60), y: random.range(60, WORLD_H - 60),
        phase: random.range(0, Math.PI * 2), speed: random.range(0.4, 1.1),
      });
    }
    log('Day 1 — gather wood and stone before dark.');
    log('WASD move · E gather · 1 campfire · 2 wall · 3 crate · F eat · Space attack · C craft');
  }

  function nearestResource(x, y) {
    let best = null;
    let bestD = PLAYER.gatherRange;
    const consider = (list, kind) => {
      for (const r of list) {
        if (kind === 'bush' && r.berries <= 0) continue;
        const d = dist(x, y, r.x, r.y);
        if (d < bestD) {
          bestD = d;
          best = { kind, ref: r };
        }
      }
    };
    consider(state.trees, 'tree');
    consider(state.rocks, 'rock');
    consider(state.bushes, 'bush');
    return best;
  }

  function nearestCampfire(x, y) {
    let best = null;
    let bestD = Infinity;
    for (const f of state.campfires) {
      const d = dist(x, y, f.x, f.y);
      if (d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return { fire: best, d: bestD };
  }

  function collideWorld(obj) {
    obj.x = clamp(obj.x, 30, WORLD_W - 30);
    obj.y = clamp(obj.y, 30, WORLD_H - 30);
    // Pond is an ellipse: push out along its normalised gradient.
    const px = (obj.x - state.pond.x) / state.pond.rx;
    const py = (obj.y - state.pond.y) / state.pond.ry;
    const q = px * px + py * py;
    if (q < 1) {
      const s = 1 / Math.sqrt(q || 0.0001);
      obj.x = state.pond.x + px * s * state.pond.rx;
      obj.y = state.pond.y + py * s * state.pond.ry;
    }
    for (const t of state.trees) pushOutCircle(obj, t.x, t.y, TREE_R);
    for (const r of state.rocks) pushOutCircle(obj, r.x, r.y, ROCK_R);
    for (const f of state.campfires) pushOutCircle(obj, f.x, f.y, CAMPFIRE.radius);
    for (const c of state.crates) pushOutCircle(obj, c.x, c.y, 22);
    for (const w of state.walls) {
      const dx = obj.x - clamp(obj.x, w.x - WALL.width / 2, w.x + WALL.width / 2);
      const dy = obj.y - clamp(obj.y, w.y - WALL.height / 2, w.y + WALL.height / 2);
      const d = Math.hypot(dx, dy);
      if (d < obj.radius && d > 0) {
        obj.x += (dx / d) * (obj.radius - d);
        obj.y += (dy / d) * (obj.radius - d);
      }
    }
  }

  function spawnWolf() {
    const edge = random.int(0, 3);
    let x;
    let y;
    if (edge === 0) { x = random.range(60, WORLD_W - 60); y = 60; }
    else if (edge === 1) { x = random.range(60, WORLD_W - 60); y = WORLD_H - 60; }
    else if (edge === 2) { x = 60; y = random.range(60, WORLD_H - 60); }
    else { x = WORLD_W - 60; y = random.range(60, WORLD_H - 60); }
    state.wolves.push({
      x, y, radius: WOLF.radius, hp: WOLF.maxHealth,
      attackCd: 0, phase: random.range(0, Math.PI * 2), flash: 0,
    });
  }

  // Shadow wisps only exist while sanity is low: they drift out of the
  // dark toward the player and chew at health and mind on touch. Firelight
  // and dawn banish them.
  function spawnWisp() {
    const a = random.next() * Math.PI * 2;
    state.wisps.push({
      x: clamp(state.player.x + Math.cos(a) * 300, 40, WORLD_W - 40),
      y: clamp(state.player.y + Math.sin(a) * 300, 40, WORLD_H - 40),
      radius: WISP.radius, hp: WISP.maxHealth,
      phase: random.range(0, Math.PI * 2), flash: 0,
    });
    log('Something stirs in the dark…');
  }

  function stepWisps(dt) {
    const p = state.player;
    if (p.sanity < SANITY.lowThreshold && state.wisps.length < WISP.maxCount
      && state.phase === 'night' && random.next() < dt * 0.5) {
      spawnWisp();
    }
    for (let i = state.wisps.length - 1; i >= 0; i -= 1) {
      const w = state.wisps[i];
      w.flash = Math.max(0, w.flash - dt);
      const d = dist(w.x, w.y, p.x, p.y);
      if (d > 10) {
        w.x += ((p.x - w.x) / d) * WISP.speed * dt;
        w.y += ((p.y - w.y) / d) * WISP.speed * dt;
      }
      if (d < w.radius + p.radius) {
        p.health -= WISP.touchDamage * dt;
        p.sanity = Math.max(0, p.sanity - SANITY.drainWisp * dt);
        p.hurtFlash = Math.max(p.hurtFlash, 0.2);
      }
      if (w.hp <= 0) {
        state.wisps.splice(i, 1);
        state.slain += 1;
        burst(w.x, w.y, '#9d4edd', 12, 130);
        floatText(w.x, w.y - 20, 'wisp banished', '#c77dff');
      }
    }
  }

  function stepWolves(dt, events) {
    const p = state.player;
    // Every 3rd night a pack hunts: two extra wolves on top of the usual.
    const pack = state.day % 3 === 0;
    const want = Math.min(
      WOLF.baseCount + WOLF.perNight * (state.day - 1) + (pack ? WOLF.packBonus : 0),
      WOLF.maxCount,
    );
    if (state.isNight && state.wolvesSpawnedTonight < want && state.wolves.length < want) {
      spawnWolf();
      state.wolvesSpawnedTonight += 1;
      if (state.wolvesSpawnedTonight === 1) {
        log(pack ? 'Howls in the dark — a wolf PACK is coming!' : 'Howls in the dark — wolves are coming!');
      }
    }
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      w.attackCd -= dt;
      w.flash = Math.max(0, w.flash - dt);
      const d = dist(w.x, w.y, p.x, p.y);
      const { fire, d: fireD } = nearestCampfire(w.x, w.y);
      let mx = 0;
      let my = 0;
      if (fire && fireD < WOLF.fireKeepAway) {
        // Circle the fire instead of stepping into its light.
        const away = Math.atan2(w.y - fire.y, w.x - fire.x);
        mx = Math.cos(away + 0.9);
        my = Math.sin(away + 0.9);
      } else if (d > 10) {
        mx = (p.x - w.x) / d;
        my = (p.y - w.y) / d;
      }
      w.x += mx * WOLF.speed * dt;
      w.y += my * WOLF.speed * dt;
      collideWorld(w);
      if (d < WOLF.attackRange && w.attackCd <= 0) {
        w.attackCd = WOLF.attackCooldown;
        p.health -= WOLF.damage;
        p.hurtFlash = 0.35;
        burst(p.x, p.y, '#e63946', 8, 120);
        log('A wolf bites you!');
        events.value |= EVENT_HIT;
      }
      if (w.hp <= 0) {
        state.wolves.splice(i, 1);
        state.slain += 1;
        state.inv.meat += 2;
        burst(w.x, w.y, '#9a8c98', 14, 160);
        floatText(w.x, w.y - 20, '+2 meat', '#ffb703');
        log('Wolf slain — +2 meat.');
        events.value |= EVENT_SLAIN;
      }
    }
  }

  function step(dt, controls) {
    const events = { value: EVENT_NONE };
    if (state.over) return EVENT_NONE;
    const p = state.player;
    const prevTimeOfDay = state.time % CYCLE;
    state.time += dt;
    const timeOfDay = state.time % CYCLE;
    const { phase, frac } = phaseOf(state.time);
    const prevPhase = state.phase;
    state.phase = phase;
    state.phaseFrac = frac;
    state.isNight = phase === 'night';
    if (prevPhase !== phase) {
      if (phase === 'dusk') log('Dusk — the light is fading. Get back to the fire.');
      if (phase === 'night') {
        state.wolvesSpawnedTonight = 0;
        log(`Night ${state.day} falls. Stay near the fire.`);
        events.value |= EVENT_NIGHT;
      }
    }
    if (prevTimeOfDay > timeOfDay) {
      // A new day dawned.
      state.day += 1;
      state.nightAnnounced = false;
      state.wolves = [];
      state.wisps = [];
      if (state.day > WIN_DAY) {
        // Survived WIN_DAY days: dawn of the next day is the win.
        state.won = true;
        state.over = true;
        log(`You survived ${WIN_DAY} days!`);
        events.value |= EVENT_WIN;
        return events.value;
      }
      if (state.day % 3 === 0) log('Tonight a wolf pack hunts — be ready.');
      else log(`Day ${state.day} — the sun is up again.`);
      events.value |= EVENT_DAY;
    }

    // Hunger, starvation and campfire healing.
    const drain = state.isNight ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
    const { fire, d: fireD } = nearestCampfire(p.x, p.y);
    const nearFire = fire && fireD < CAMPFIRE.lightRadius;
    const torchLit = state.torchTime > 0;
    const inLight = nearFire || torchLit;
    if (nearFire) {
      p.health = Math.min(PLAYER.maxHealth, p.health + CAMPFIRE.healPerSecond * dt);
    }
    if (state.torchTime > 0) state.torchTime -= dt;
    // Sanity: darkness drains it, firelight and daylight restore it.
    // At night away from any light the dark also bites at health.
    if (phase === 'night' && !inLight) {
      p.sanity = Math.max(0, p.sanity - SANITY.drainDark * dt);
      p.health -= SANITY.darkDamage * dt;
    } else if (phase === 'dusk' && !inLight) {
      p.sanity = Math.max(0, p.sanity - SANITY.drainDusk * dt);
    } else if (nearFire) {
      p.sanity = Math.min(SANITY.max, p.sanity + SANITY.regenFire * dt);
    } else if (phase === 'day') {
      p.sanity = Math.min(SANITY.max, p.sanity + SANITY.regenDay * dt);
    }
    p.attackCd -= dt;
    p.gatherCd -= dt;
    p.swing = Math.max(0, p.swing - dt * 3);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    // Movement.
    const [dx, dy] = controls.move || [0, 0];
    if (dx !== 0 || dy !== 0) {
      p.facing = Math.atan2(dy, dx);
      p.x += dx * PLAYER.speed * dt;
      p.y += dy * PLAYER.speed * dt;
      collideWorld(p);
    }

    // Gathering. A stone axe chops and mines twice as fast.
    const target = nearestResource(p.x, p.y);
    p.gatherTarget = target;
    if (controls.gather && target && p.gatherCd <= 0) {
      p.gatherCd = GATHER.gatherCooldown;
      target.ref.hp -= state.hasAxe ? 2 : 1;
      p.gatherProgress = 1 - target.ref.hp / target.ref.maxHp;
      if (target.kind === 'tree') burst(target.ref.x, target.ref.y - 10, '#6a994e', 6, 90);
      if (target.kind === 'rock') burst(target.ref.x, target.ref.y, '#adb5bd', 6, 90);
      if (target.kind === 'bush') burst(target.ref.x, target.ref.y, '#e63946', 6, 80);
      events.value |= EVENT_GATHER;
      if (target.ref.hp <= 0) {
        if (target.kind === 'tree') {
          state.inv.wood += GATHER.woodPerTree;
          state.gathered += 1;
          floatText(target.ref.x, target.ref.y - 24, `+${GATHER.woodPerTree} wood`, '#b08968');
          state.trees.splice(state.trees.indexOf(target.ref), 1);
        } else if (target.kind === 'rock') {
          state.inv.stone += GATHER.stonePerRock;
          state.gathered += 1;
          floatText(target.ref.x, target.ref.y - 24, `+${GATHER.stonePerRock} stone`, '#adb5bd');
          state.rocks.splice(state.rocks.indexOf(target.ref), 1);
        } else {
          state.inv.berries += GATHER.berriesPerBush;
          state.gathered += 1;
          target.ref.berries = 0;
          target.ref.regrow = GATHER.bushRegrow;
          floatText(target.ref.x, target.ref.y - 24, `+${GATHER.berriesPerBush} berries`, '#e63946');
          log('Berries picked. Press F to eat when hungry.');
        }
      }
    }

    // Bushes regrow.
    for (const b of state.bushes) {
      if (b.berries <= 0) {
        b.regrow -= dt;
        if (b.regrow <= 0) b.berries = GATHER.berriesPerBush;
      }
    }

    // Eating: cooked berries first, then raw berries, then meat.
    if (controls.eat) {
      if (state.inv.cooked > 0 && p.hunger < PLAYER.maxHunger - 5) {
        state.inv.cooked -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 45);
        p.health = Math.min(PLAYER.maxHealth, p.health + 5);
        floatText(p.x, p.y - 26, '+45 hunger', '#ff9f1c');
        events.value |= EVENT_EAT;
      } else if (state.inv.berries > 0 && p.hunger < PLAYER.maxHunger - 5) {
        state.inv.berries -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 25);
        floatText(p.x, p.y - 26, '+25 hunger', '#e63946');
        events.value |= EVENT_EAT;
      } else if (state.inv.meat > 0 && p.hunger < PLAYER.maxHunger - 5) {
        state.inv.meat -= 1;
        p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 40);
        p.health = Math.min(PLAYER.maxHealth, p.health + 5);
        floatText(p.x, p.y - 26, '+40 hunger', '#ffb703');
        events.value |= EVENT_EAT;
      }
    }

    // Crafting panel: C opens it, then 1/2/3 craft instead of building.
    if (controls.craftToggle) state.craftOpen = !state.craftOpen;
    if (controls.craft) {
      const recipe = CRAFT[controls.craft];
      const afford = state.inv.wood >= recipe.wood && state.inv.stone >= recipe.stone
        && state.inv.berries >= recipe.berries;
      if (controls.craft === 'cooked' && !nearFire) {
        log('Cooked berries need a campfire nearby.');
      } else if (controls.craft === 'axe' && state.hasAxe) {
        log('You already carry a stone axe.');
      } else if (!afford) {
        log('Not enough materials to craft that.');
      } else {
        state.inv.wood -= recipe.wood;
        state.inv.stone -= recipe.stone;
        state.inv.berries -= recipe.berries;
        state.crafted += 1;
        if (controls.craft === 'torch') {
          state.torchTime = TORCH.duration;
          log('Torch lit — 60s of light in your hand.');
        } else if (controls.craft === 'axe') {
          state.hasAxe = true;
          log('Stone axe crafted — you gather twice as fast.');
        } else {
          state.inv.cooked += 1;
          log('Cooked berries — much better than raw.');
        }
        events.value |= EVENT_CRAFT;
      }
    }

    // Building.
    if (controls.build === 'campfire' && state.inv.wood >= BUILD.campfire.wood && state.inv.stone >= BUILD.campfire.stone) {
      state.inv.wood -= BUILD.campfire.wood;
      state.inv.stone -= BUILD.campfire.stone;
      state.campfires.push({ x: p.x + Math.cos(p.facing) * 44, y: p.y + Math.sin(p.facing) * 44, flicker: random.next() * 10 });
      state.built += 1;
      burst(p.x, p.y, '#f48c06', 12, 120);
      log('Campfire built — it heals you and keeps wolves away.');
      events.value |= EVENT_BUILD;
    } else if (controls.build === 'wall' && state.inv.wood >= BUILD.wall.wood) {
      state.inv.wood -= BUILD.wall.wood;
      state.walls.push({
        x: p.x + Math.cos(p.facing) * 52, y: p.y + Math.sin(p.facing) * 52,
        hp: WALL.maxHealth, maxHp: WALL.maxHealth,
      });
      state.built += 1;
      log('Wooden wall raised.');
      events.value |= EVENT_BUILD;
    } else if (controls.build === 'crate' && state.inv.wood >= BUILD.crate.wood) {
      state.inv.wood -= BUILD.crate.wood;
      state.crates.push({
        x: p.x + Math.cos(p.facing) * 52, y: p.y + Math.sin(p.facing) * 52,
      });
      state.built += 1;
      log('Supply crate placed.');
      events.value |= EVENT_BUILD;
    } else if (controls.build) {
      log('Not enough materials to build that.');
    }

    // Attacking. The axe also swings at shadow wisps: one good hit
    // banishes them. A stone axe hits harder.
    if (controls.attack && p.attackCd <= 0) {
      p.attackCd = PLAYER.attackCooldown;
      p.swing = 1;
      const dmg = state.hasAxe ? PLAYER.attackDamage + 10 : PLAYER.attackDamage;
      let hitAny = false;
      const swingAt = (t) => {
        const d = dist(p.x, p.y, t.x, t.y);
        if (d > PLAYER.attackRange + t.radius) return false;
        const ang = Math.atan2(t.y - p.y, t.x - p.x);
        let diff = Math.abs(ang - p.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff >= 1.2) return false;
        t.hp -= dmg;
        t.flash = 0.2;
        const kb = 26;
        t.x += Math.cos(ang) * kb;
        t.y += Math.sin(ang) * kb;
        burst(t.x, t.y, '#e63946', 8, 140);
        return true;
      };
      for (const w of state.wolves) if (swingAt(w)) hitAny = true;
      for (const w of state.wisps) if (swingAt(w)) hitAny = true;
      if (!hitAny) burst(p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40, '#ffffff', 3, 60);
    }

    stepWolves(dt, events);
    stepWisps(dt);

    // Campfire embers.
    for (const f of state.campfires) {
      if (random.next() < dt * 6) {
        state.particles.push({
          x: f.x + random.range(-8, 8), y: f.y - 6,
          vx: random.range(-8, 8), vy: random.range(-46, -22),
          life: random.range(0.5, 1), maxLife: 1, color: random.pick(['#f48c06', '#ffba08', '#e85d04']),
          size: random.range(1.5, 3.5),
        });
      }
    }

    // Particles and floating texts decay.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 30 * dt;
      pt.life -= dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const ft = state.floaters[i];
      ft.y -= 26 * dt;
      ft.life -= dt;
      if (ft.life <= 0) state.floaters.splice(i, 1);
    }

    // Drifting leaves on the wind, a few at a time, all over the world.
    state.leafTimer -= dt;
    if (state.leafTimer <= 0) {
      state.leafTimer = 0.2;
      state.leaves.push({
        x: random.range(40, WORLD_W - 40), y: random.range(40, WORLD_H - 40),
        vx: random.range(-34, -14), vy: random.range(6, 16),
        life: random.range(4, 6), maxLife: 6, rot: random.range(0, Math.PI * 2),
        vr: random.range(-1.5, 1.5),
        color: random.pick(['#e9c46a', '#d9a441', '#a7c957', '#bc6c25']),
      });
    }
    for (let i = state.leaves.length - 1; i >= 0; i -= 1) {
      const lf = state.leaves[i];
      lf.x += (lf.vx + Math.sin(state.time * 2 + lf.rot) * 12) * dt;
      lf.y += lf.vy * dt;
      lf.rot += lf.vr * dt;
      lf.life -= dt;
      if (lf.life <= 0) state.leaves.splice(i, 1);
    }
    // An occasional bird crossing the daytime sky.
    state.birdTimer -= dt;
    if (state.birdTimer <= 0 && phase === 'day') {
      state.birdTimer = random.range(18, 30);
      state.birds.push({
        x: -60, y: random.range(120, 480), vx: random.range(110, 150),
        flap: random.range(0, Math.PI * 2),
      });
    }
    for (let i = state.birds.length - 1; i >= 0; i -= 1) {
      const b = state.birds[i];
      b.x += b.vx * dt;
      b.flap += dt * 9;
      if (b.x > WORLD_W + 80) state.birds.splice(i, 1);
    }

    // Score and death.
    state.score = (state.day - 1) * 100 + state.gathered * 5 + state.slain * 25
      + state.built * 15 + state.crafted * 10;
    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      events.value |= EVENT_OVER;
    }
    return events.value;
  }

  reset();
  return { state, reset, step, nearestResource, log };
}
