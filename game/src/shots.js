// Emberfall: the screenshot scenes behind ?shot=start|play|night|end. Each
// one plays the real rules forward from a fresh world for a fixed number of
// steps, steered by a simple autopilot (walk to the nearest resource and
// gather it, build a campfire when it can, eat when hungry, swing at wolves
// that get close), so the frame is what a short game really looks like and
// the same seed always gives the same frame. The end scene uses a timid
// pilot that never gathers or fights, so it is caught out by the night.
import { DAY_LENGTH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 55;
const NIGHT_PRE_SECONDS = 5;
const NIGHT_SECONDS = 14;
const END_LIMIT_SECONDS = 600;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function autopilot(state, timid) {
  const p = state.player;
  const controls = { move: [0, 0], gather: false, attack: false, eat: false, build: null };
  if (timid) {
    controls.move = [Math.sin(state.time * 0.4), Math.cos(state.time * 0.3)];
    return controls;
  }
  // Fight the nearest wolf when one is close.
  let wolf = null;
  let wolfD = 260;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d < wolfD) {
      wolfD = d;
      wolf = w;
    }
  }
  if (wolf) {
    if (wolfD < 70) {
      controls.attack = true;
      return controls;
    }
    controls.move = [(wolf.x - p.x) / wolfD, (wolf.y - p.y) / wolfD];
    return controls;
  }
  if (p.hunger < 35 && (state.inv.berries > 0 || state.inv.meat > 0)) {
    controls.eat = true;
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
  }
}

/**
 * Set `world` to the named scene (start, play, night or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * For the play and night scenes the player is placed by the campfire they
 * built, so the frame shows the player, the fire and (at night) a wolf —
 * the things the game is about.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    state.time = 25;
    runSteps(world, PLAY_SECONDS, false);
    standByFire(world);
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'night') {
    state.time = DAY_LENGTH - NIGHT_PRE_SECONDS;
    runSteps(world, NIGHT_PRE_SECONDS + NIGHT_SECONDS, false);
    standByFire(world);
    // Make sure a wolf is in the frame: the threat is the point of the night.
    if (state.wolves.length === 0) {
      state.wolves.push({
        x: state.player.x + 160, y: state.player.y - 50, radius: 15,
        hp: 40, attackCd: 0, phase: 0, flash: 0,
      });
    } else {
      let nearest = state.wolves[0];
      let bestD = Infinity;
      for (const w of state.wolves) {
        const d = Math.hypot(w.x - state.player.x, w.y - state.player.y);
        if (d < bestD) {
          bestD = d;
          nearest = w;
        }
      }
      nearest.x = state.player.x + 150;
      nearest.y = state.player.y - 40;
    }
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.score };
  }
  if (name === 'end') {
    runSteps(world, END_LIMIT_SECONDS, true);
    return { screen: SCREEN_OVER, best: state.score };
  }
  runSteps(world, START_SECONDS, true);
  return { screen: SCREEN_TITLE, best: 0 };
}

// Put the player beside their campfire (and facing it) for a staged shot.
function standByFire(world) {
  const state = world.state;
  if (state.campfires.length === 0) return;
  const fire = state.campfires[0];
  state.player.x = fire.x + 70;
  state.player.y = fire.y + 30;
  state.player.facing = Math.atan2(fire.y - state.player.y, fire.x - state.player.x);
}
