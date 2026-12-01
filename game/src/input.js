// Emberfall: keyboard and mouse input. Movement is WASD or arrows; E gathers,
// Space attacks, F eats, 1 builds a campfire, 2 builds a wall, 3 builds a
// supply crate, P pauses, Enter/Space confirms on menus. Clicking the canvas
// also confirms.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const KEY_DIRS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let actions = 0;

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') {
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseDown() {
    actions |= ACTION_CONFIRM;
  }

  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    // Normalised movement direction from the keys currently held.
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = KEY_DIRS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return [0, 0];
      const len = Math.hypot(x, y);
      return [x / len, y / len];
    },
    // True once per key press; consumed when read.
    wasPressed(code) {
      return pressed.has(code);
    },
    clearPressed() {
      pressed.clear();
    },
    gatherHeld() {
      return held.has('KeyE');
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
