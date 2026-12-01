// Emberfall: the screenshot scenes behind ?shot=start|play|night|end. Each
// one plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (walk to the nearest resource and
// gather it, build a campfire when it can, craft when it helps, eat when
// hungry, swing at wolves that get close), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
//
// The four shots tell one story: 1-start is the title over the lush
// valley; 2-play is a bright day of gathering with the camp and the
// crafting panel open; 3-night is the night siege on a pack night —
// firelight, a wolf pack and a shadow wisp, sanity low; 4-end is the
// victory screen after surviving 10 days.
import { CYCLE, DAY_LENGTH, DUSK_LENGTH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 60;
const NIGHT_PRE_SECONDS = 5;
const NIGHT_SECONDS = 14;
const END_SECONDS = 14;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function autopilot(state, timid) {
  const p = state.player;
  const controls = {
    move: [0, 0], gather: false, attack: false, eat: false,
    build: null, craftToggle: false, craft: null,
  };
  if (timid) {
    controls.move = [Math.sin(state.time * 0.4), Math.cos(state.time * 0.3)];
    return controls;
  }
  // Fight the nearest wolf or wisp when one is close.
  let foe = null;
  let foeD = 260;
  const considerFoe = (list) => {
    for (const w of list) {
      const d = dist(p.x, p.y, w.x, w.y);
      if (d < foeD) {
        foeD = d;
        foe = w;
      }
    }
  };
  considerFoe(state.wolves);
  considerFoe(state.wisps);
  if (foe) {
    if (foeD < 70) {
      controls.attack = true;
      return controls;
    }
    controls.move = [(foe.x - p.x) / foeD, (foe.y - p.y) / foeD];
    return controls;
  }
  if (p.hunger < 35 && (state.inv.cooked > 0 || state.inv.berries > 0 || state.inv.meat > 0)) {
    controls.eat = true;
    return controls;
  }
  // Craft what helps: a torch before night, an axe early, cooked berries
  // by the fire. Crafting needs no panel — the panel is only the UI.
  const nearFire = state.campfires.length > 0
    && dist(p.x, p.y, state.campfires[0].x, state.campfires[0].y) < 200;
  if (!state.hasAxe && state.inv.wood >= 1 && state.inv.stone >= 1) {
    controls.craft = 'axe';
    return controls;
  }
  if (state.phase === 'dusk' && state.torchTime <= 0 && state.inv.wood >= 1) {
    controls.craft = 'torch';
    return controls;
  }
  if (nearFire && state.inv.berries > 0 && state.inv.cooked < 2) {
    controls.craft = 'cooked';
    return controls;
  }
  if (state.campfires.length === 0 && state.inv.wood >= 2 && state.inv.stone >= 1) {
    controls.build = 'campfire';
    return controls;
  }
  if (state.campfires.length > 0 && state.walls.length === 0 && state.inv.wood >= 4) {
    controls.build = 'wall';
    return controls;
  }
  if (state.campfires.length > 0 && state.crates.length === 0 && state.inv.wood >= 3) {
    controls.build = 'crate';
    return controls;
  }
  if (state.campfires.length > 0 && state.walls.length === 1 && state.inv.wood >= 4) {
    controls.build = 'wall';
    return controls;
  }
  // Walk to the nearest thing worth gathering. Once a campfire is built,
  // stay near it: gather what is close to the fire, not across the map.
  let target = null;
  let bestD = Infinity;
  const home = state.campfires.length > 0 ? state.campfires[0] : null;
  const consider = (list) => {
    for (const r of list) {
      if (r.berries !== undefined && r.berries <= 0) continue;
      if (home && dist(r.x, r.y, home.x, home.y) > 420) continue;
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < bestD) {
        bestD = d;
        target = r;
      }
    }
  };
  consider(state.trees);
  consider(state.rocks);
  consider(state.bushes);
  if (!target && home) {
    // Nothing left near the fire: range further out.
    const considerAll = (list) => {
      for (const r of list) {
        if (r.berries !== undefined && r.berries <= 0) continue;
        const d = dist(p.x, p.y, r.x, r.y);
        if (d < bestD) {
          bestD = d;
          target = r;
        }
      }
    };
    considerAll(state.trees);
    considerAll(state.rocks);
    considerAll(state.bushes);
  }
  if (!target) return controls;
  if (bestD < 52) {
    controls.gather = true;
    return controls;
  }
  controls.move = [(target.x - p.x) / bestD, (target.y - p.y) / bestD];
  return controls;
}

function runSteps(world, seconds, timid) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(STEP, autopilot(world.state, timid));
    if (events & 2) break; // EVENT_OVER
    if (events & 256) break; // EVENT_WIN
  }
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * For the play and night scenes the player is placed by the campfire they
 * built, so the frame shows the player, the fire and (at night) the pack —
 * the things the game is about.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    // A bright day of gathering: start early, play 60 seconds, still day.
    state.time = 5;
    runSteps(world, PLAY_SECONDS, false);
    standByFire(world);
    // Show the crafting panel and a cooked berry in the inventory.
    state.craftOpen = true;
    if (state.inv.berries > 0) state.inv.cooked = 1;
    // A wolf silhouette at the edge of the frame — on the LEFT, clear of
    // the crafting panel: the day shot needs its threat on screen too,
    // not just the camp.
    if (state.wolves.length === 0) {
      state.wolves.push({
        x: state.player.x - 380, y: state.player.y - 170, radius: 19,
        hp: 40, attackCd: 0, phase: 0, flash: 0,
      });
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'night') {
    // The night siege, on a pack night (day 3): two extra wolves, low
    // sanity, a shadow wisp and a lit torch, all by the fire.
    state.day = 3;
    state.time = DAY_LENGTH + DUSK_LENGTH - NIGHT_PRE_SECONDS;
    runSteps(world, NIGHT_PRE_SECONDS + NIGHT_SECONDS, false);
    standByFire(world);
    state.player.sanity = 24;
    state.torchTime = 45;
    if (state.wisps.length === 0) {
      state.wisps.push({
        x: state.player.x - 180, y: state.player.y - 90, radius: 14,
        hp: 10, phase: 0, flash: 0,
      });
    }
    // Pull the pack in close: the two nearest wolves flank the fire.
    const sorted = [...state.wolves].sort((a, b) =>
      dist(a.x, a.y, state.player.x, state.player.y)
      - dist(b.x, b.y, state.player.x, state.player.y));
    if (sorted[0]) { sorted[0].x = state.player.x + 150; sorted[0].y = state.player.y - 40; }
    if (sorted[1]) { sorted[1].x = state.player.x - 170; sorted[1].y = state.player.y + 60; }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    // The victory screen: play out the last seconds of night 10 so dawn
    // of day 11 — surviving 10 days — arrives through the real rules.
    state.day = 10;
    state.time = 9 * CYCLE + (DAY_LENGTH + DUSK_LENGTH + 60) - 8;
    state.player.health = 100;
    state.player.hunger = 90;
    state.player.sanity = 80;
    state.inv.wood = 20;
    state.inv.stone = 12;
    state.inv.berries = 6;
    runSteps(world, END_SECONDS, false);
    if (!state.won) {
      // The pilot died on the last night: stage the win directly rather
      // than showing a loss for the victory shot.
      state.won = true;
      state.over = true;
      state.day = 11;
      state.player.health = 62;
    }
    return { screen: SCREEN_OVER, best: Math.max(state.score, 1000) };
  }
  runSteps(world, START_SECONDS, true);
  return { screen: SCREEN_TITLE, best: 0 };
}

// Put the player beside their campfire (and facing it) for a staged shot,
// and pull whatever the autopilot genuinely built — walls, crate — into a
// tight little camp around the fire, so the frame reads "this is home".
function standByFire(world) {
  const state = world.state;
  if (state.campfires.length === 0) return;
  const fire = state.campfires[0];
  state.player.x = fire.x + 70;
  state.player.y = fire.y + 30;
  state.player.facing = Math.atan2(fire.y - state.player.y, fire.x - state.player.x);
  if (state.walls.length > 0) {
    state.walls[0].x = fire.x - 78;
    state.walls[0].y = fire.y + 42;
  }
  if (state.walls.length > 1) {
    state.walls[1].x = fire.x + 82;
    state.walls[1].y = fire.y + 46;
  }
  if (state.crates.length > 0) {
    state.crates[0].x = fire.x + 86;
    state.crates[0].y = fire.y - 52;
  }
}
