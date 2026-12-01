// Emberfall: the world simulation. Everything the game is lives here:
// terrain, resources, the player, wolves, building, day and night, hunger
// and health, score. It knows nothing about the canvas or the keyboard;
// main.js turns input into a control object, and shots.js steers one.
import {
  BUILD, CAMPFIRE, DAY_LENGTH, GATHER, NIGHT_LENGTH, PLAYER, WALL, WOLF,
  WORLD_H, WORLD_W,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_GATHER = 4;
export const EVENT_BUILD = 8;
export const EVENT_EAT = 16;
export const EVENT_SLAIN = 32;
export const EVENT_DAY = 64;
export const EVENT_NIGHT = 128;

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
    player: {
      x: WORLD_W / 2, y: WORLD_H / 2, radius: PLAYER.radius,
      facing: -Math.PI / 2, health: PLAYER.maxHealth, hunger: PLAYER.maxHunger,
      attackCd: 0, gatherCd: 0, gatherTarget: null, gatherProgress: 0,
      swing: 0, hurtFlash: 0,
    },
    inv: { wood: 0, stone: 0, berries: 0, meat: 0 },
    trees: [],
    rocks: [],
    bushes: [],
    flowers: [],
    patches: [],
    pond: { x: 0, y: 0, rx: 280, ry: 160 },
    campfires: [],
    walls: [],
    wolves: [],
    particles: [],
    floaters: [],
    messages: [],
    score: 0,
    gathered: 0,
    slain: 0,
    built: 0,
    wolvesSpawnedTonight: 0,
    nightAnnounced: false,
    over: false,
  };

  function log(text) {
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
    state.player.x = WORLD_W / 2;
    state.player.y = WORLD_H / 2;
    state.player.facing = -Math.PI / 2;
    state.player.health = PLAYER.maxHealth;
    state.player.hunger = PLAYER.maxHunger;
    state.player.attackCd = 0;
    state.player.gatherCd = 0;
    state.player.gatherTarget = null;
    state.player.gatherProgress = 0;
    state.player.swing = 0;
    state.player.hurtFlash = 0;
    state.inv = { wood: 0, stone: 0, berries: 0, meat: 0 };
    state.trees = [];
    state.rocks = [];
    state.bushes = [];
    state.flowers = [];
    state.patches = [];
    state.campfires = [];
    state.walls = [];
    state.wolves = [];
    state.particles = [];
    state.floaters = [];
    state.messages = [];
    state.score = 0;
    state.gathered = 0;
    state.slain = 0;
    state.built = 0;
    state.wolvesSpawnedTonight = 0;
    state.nightAnnounced = false;
    state.over = false;

    state.pond.x = WORLD_W * 0.22;
    state.pond.y = WORLD_H * 0.24;

    scatter(42, 100, (x, y) => state.trees.push({
      x, y, hp: GATHER.treeHits, maxHp: GATHER.treeHits, sway: random.range(0, Math.PI * 2),
    }));
    scatter(22, 110, (x, y) => state.rocks.push({
      x, y, hp: GATHER.rockHits, maxHp: GATHER.rockHits, seed: random.next() * 10,
    }));
    scatter(16, 120, (x, y) => state.bushes.push({
      x, y, hp: GATHER.bushHits, maxHp: GATHER.bushHits, berries: GATHER.berriesPerBush, regrow: 0,
    }));
    scatter(90, 50, (x, y) => state.flowers.push({
      x, y, color: random.pick(['#f6d365', '#fda085', '#e58eec', '#fff3b0']),
    }));
    scatter(120, 45, (x, y) => state.patches.push({
      x, y, r: random.range(24, 60), shade: random.range(-8, 10),
    }));
    log('Day 1 — gather wood and stone before dark.');
    log('WASD move · E gather · 1 campfire · 2 wall · F eat · Space attack');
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

  function stepWolves(dt, events) {
    const p = state.player;
    const want = Math.min(WOLF.baseCount + WOLF.perNight * (state.day - 1), WOLF.maxCount);
    if (state.isNight && state.wolvesSpawnedTonight < want && state.wolves.length < want) {
      spawnWolf();
      state.wolvesSpawnedTonight += 1;
      if (state.wolvesSpawnedTonight === 1) {
        log('Howls in the dark — wolves are coming!');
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
    const prevTimeOfDay = state.time % (DAY_LENGTH + NIGHT_LENGTH);
    state.time += dt;
    const cycle = DAY_LENGTH + NIGHT_LENGTH;
    const timeOfDay = state.time % cycle;
    const wasNight = state.isNight;
    state.isNight = timeOfDay >= DAY_LENGTH;
    if (!wasNight && state.isNight && !state.nightAnnounced) {
      state.nightAnnounced = true;
      state.wolvesSpawnedTonight = 0;
      log(`Night ${state.day} falls. Stay near the fire.`);
      events.value |= EVENT_NIGHT;
    }
    if (prevTimeOfDay > timeOfDay) {
      // A new day dawned.
      state.day += 1;
      state.nightAnnounced = false;
      state.wolves = [];
      log(`Day ${state.day} — the sun is up again.`);
      events.value |= EVENT_DAY;
    }

    // Hunger, starvation and campfire healing.
    const drain = state.isNight ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay;
    p.hunger = Math.max(0, p.hunger - drain * dt);
    if (p.hunger <= 0) p.health -= PLAYER.starveDamage * dt;
    const { fire, d: fireD } = nearestCampfire(p.x, p.y);
    if (fire && fireD < CAMPFIRE.lightRadius) {
      p.health = Math.min(PLAYER.maxHealth, p.health + CAMPFIRE.healPerSecond * dt);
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

    // Gathering.
    const target = nearestResource(p.x, p.y);
    p.gatherTarget = target;
    if (controls.gather && target && p.gatherCd <= 0) {
      p.gatherCd = GATHER.gatherCooldown;
      target.ref.hp -= 1;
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

    // Eating.
    if (controls.eat) {
      if (state.inv.berries > 0 && p.hunger < PLAYER.maxHunger - 5) {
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
    } else if (controls.build) {
      log('Not enough materials to build that.');
    }

    // Attacking.
    if (controls.attack && p.attackCd <= 0) {
      p.attackCd = PLAYER.attackCooldown;
      p.swing = 1;
      let hitAny = false;
      for (const w of state.wolves) {
        const d = dist(p.x, p.y, w.x, w.y);
        if (d > PLAYER.attackRange + w.radius) continue;
        const ang = Math.atan2(w.y - p.y, w.x - p.x);
        let diff = Math.abs(ang - p.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff < 1.2) {
          w.hp -= PLAYER.attackDamage;
          w.flash = 0.2;
          const kb = 26;
          w.x += Math.cos(ang) * kb;
          w.y += Math.sin(ang) * kb;
          burst(w.x, w.y, '#e63946', 8, 140);
          hitAny = true;
        }
      }
      if (!hitAny) burst(p.x + Math.cos(p.facing) * 40, p.y + Math.sin(p.facing) * 40, '#ffffff', 3, 60);
    }

    stepWolves(dt, events);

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

    // Score and death.
    state.score = (state.day - 1) * 100 + state.gathered * 5 + state.slain * 25 + state.built * 15;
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
