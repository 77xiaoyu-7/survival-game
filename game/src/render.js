// Emberfall: the canvas renderer. It paints the world from above — grass,
// pond, trees, rocks, campfires, wolves and the player — then the night
// darkness with pools of firelight, the HUD, and the title / pause /
// game-over screens.
import {
  CAMPFIRE, DAY_LENGTH, NIGHT_LENGTH, VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// Camera zoom: the world is drawn 30% larger than the canvas so the player,
// trees and campfire read clearly in screenshots and in play.
const ZOOM = 1.3;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas');
  dark.width = VIEW_W;
  dark.height = VIEW_H;
  const dctx = dark.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW_W * dpr;
    canvas.height = VIEW_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  // 0 = deep night, 1 = full day, with a short dusk and dawn.
  function lightLevel(state) {
    const cycle = DAY_LENGTH + NIGHT_LENGTH;
    const t = state.time % cycle;
    const fade = 10;
    if (t < DAY_LENGTH - fade) return 1;
    if (t < DAY_LENGTH) return 1 - (t - (DAY_LENGTH - fade)) / fade * 0.78;
    if (t < cycle - fade) return 0.22;
    return 0.22 + ((t - (cycle - fade)) / fade) * 0.78;
  }

  function drawTree(x, y, sway, hp, maxHp) {
    ctx.fillStyle = '#6b4f2a';
    ctx.fillRect(x - 5, y - 6, 10, 18);
    const lean = Math.sin(sway) * 3;
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.arc(x + lean, y - 22, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#40916c';
    ctx.beginPath();
    ctx.arc(x + lean - 7, y - 30, 14, 0, Math.PI * 2);
    ctx.arc(x + lean + 8, y - 28, 12, 0, Math.PI * 2);
    ctx.fill();
    if (hp < maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x - 14, y - 52, 28, 5);
      ctx.fillStyle = '#90e07a';
      ctx.fillRect(x - 13, y - 51, 26 * (hp / maxHp), 3);
    }
  }

  function drawRock(x, y, seed) {
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath();
    ctx.moveTo(x - 20, y + 10);
    ctx.lineTo(x - 14, y - 12);
    ctx.lineTo(x + 4, y - 18);
    ctx.lineTo(x + 20, y - 4);
    ctx.lineTo(x + 14, y + 12);
    ctx.lineTo(x - 8, y + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 8);
    ctx.lineTo(x + 2, y - 14);
    ctx.lineTo(x + 12, y - 2);
    ctx.lineTo(x - 2, y + 4);
    ctx.closePath();
    ctx.fill();
    void seed;
  }

  function drawBush(x, y, hasBerries) {
    ctx.fillStyle = '#386641';
    ctx.beginPath();
    ctx.arc(x - 9, y, 12, 0, Math.PI * 2);
    ctx.arc(x + 9, y, 12, 0, Math.PI * 2);
    ctx.arc(x, y - 9, 13, 0, Math.PI * 2);
    ctx.fill();
    if (hasBerries) {
      ctx.fillStyle = '#e63946';
      for (const [bx, by] of [[-8, -4], [6, -8], [0, 2], [10, 2], [-2, -10]]) {
        ctx.beginPath();
        ctx.arc(x + bx, y + by, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawWolf(x, y, phase, flash) {
    const bob = Math.sin(phase) * 2;
    ctx.fillStyle = flash > 0 ? '#f8f9fa' : '#6c757d';
    ctx.beginPath();
    ctx.ellipse(x, y + bob, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + 18, y - 6 + bob, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 12, y - 14 + bob);
    ctx.lineTo(x + 16, y - 22 + bob);
    ctx.lineTo(x + 20, y - 13 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.arc(x + 21, y - 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6c757d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 6 + bob);
    ctx.lineTo(x - 26, y + 10 + bob);
    ctx.stroke();
  }

  function drawPlayer(p, time) {
    const bob = Math.sin(time * 6) * 1.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    if (p.hurtFlash > 0) {
      ctx.shadowColor = '#e63946';
      ctx.shadowBlur = 18;
    }
    // Cloak.
    ctx.fillStyle = '#e07a2f';
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(13, 12);
    ctx.lineTo(-13, 12);
    ctx.closePath();
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#c25e1e';
    ctx.beginPath();
    ctx.arc(0, -8, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe8c2';
    ctx.beginPath();
    ctx.arc(Math.cos(p.facing) * 3, -8 + Math.sin(p.facing) * 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Axe, swung in the facing direction.
    const swing = p.swing > 0 ? Math.sin(p.swing * Math.PI) * 1.1 : 0;
    const aa = p.facing + 0.7 - swing;
    ctx.strokeStyle = '#8d5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(aa) * 10, Math.sin(aa) * 10 - 4);
    ctx.lineTo(Math.cos(aa) * 26, Math.sin(aa) * 26 - 4);
    ctx.stroke();
    ctx.fillStyle = '#adb5bd';
    ctx.beginPath();
    ctx.arc(Math.cos(aa) * 28, Math.sin(aa) * 28 - 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCampfire(f, time) {
    const flick = Math.sin(time * 11 + f.flicker) * 2 + Math.sin(time * 23 + f.flicker * 2);
    ctx.fillStyle = '#6b705c';
    ctx.beginPath();
    ctx.arc(f.x, f.y + 4, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#495057';
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x + Math.cos(a) * 15, f.y + 4 + Math.sin(a) * 7, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e85d04';
    ctx.beginPath();
    ctx.moveTo(f.x - 9, f.y + 4);
    ctx.quadraticCurveTo(f.x - 12, f.y - 16 - flick, f.x, f.y - 24 - flick);
    ctx.quadraticCurveTo(f.x + 12, f.y - 16 - flick, f.x + 9, f.y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffba08';
    ctx.beginPath();
    ctx.moveTo(f.x - 5, f.y + 4);
    ctx.quadraticCurveTo(f.x - 6, f.y - 8 - flick, f.x, f.y - 13 - flick);
    ctx.quadraticCurveTo(f.x + 6, f.y - 8 - flick, f.x + 5, f.y + 4);
    ctx.closePath();
    ctx.fill();
  }

  function bar(x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#333';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, w * clamp(frac, 0, 1)), h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  }

  function drawHud(state, screen) {
    const p = state.player;
    const cycle = DAY_LENGTH + NIGHT_LENGTH;
    const t = state.time % cycle;
    ctx.textBaseline = 'alphabetic';
    // Top-left panel.
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 330, 96, 10);
    ctx.fill();
    bar(24, 22, 220, 16, p.health / 100, '#e63946', `HP ${Math.ceil(p.health)}`);
    bar(24, 44, 220, 16, p.hunger / 100, '#ffb703', `Food ${Math.ceil(p.hunger)}`);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Day ${state.day}  ·  Score ${state.score}`, 24, 82);
    // Day dial, top centre: sun arcs across by day, moon by night.
    const dialX = VIEW_W / 2;
    const dialY = 34;
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 24, Math.PI, 0);
    ctx.stroke();
    const frac = t / cycle;
    const ang = Math.PI + frac * Math.PI;
    const ox = dialX + Math.cos(ang) * 17;
    const oy = dialY + Math.sin(ang) * 17;
    ctx.fillStyle = state.isNight ? '#e8e9f1' : '#ffd60a';
    ctx.beginPath();
    ctx.arc(ox, oy, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.isNight ? 'Night' : 'Day', dialX, dialY + 42);
    // Inventory, bottom centre.
    const items = [
      ['🪵', 'Wood', state.inv.wood],
      ['🪨', 'Stone', state.inv.stone],
      ['🫐', 'Berries', state.inv.berries],
      ['🍖', 'Meat', state.inv.meat],
    ];
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 210, VIEW_H - 52, 420, 40, 10);
    ctx.fill();
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    items.forEach(([icon, name, count], i) => {
      const x = VIEW_W / 2 - 158 + i * 105;
      ctx.fillStyle = '#fff';
      ctx.fillText(`${icon} ${name} ${count}`, x, VIEW_H - 26);
    });
    // Controls hint, bottom left.
    ctx.fillStyle = 'rgba(10,14,10,0.55)';
    ctx.beginPath();
    ctx.roundRect(14, VIEW_H - 52, 400, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · E gather · Space attack · F eat', 24, VIEW_H - 34);
    ctx.fillText('1 campfire (2 wood + 1 stone) · 2 wall (4 wood) · P pause', 24, VIEW_H - 18);
    // Message log, bottom right.
    ctx.textAlign = 'right';
    ctx.font = '13px system-ui, sans-serif';
    state.messages.slice(-3).forEach((m, i) => {
      const age = state.time - m.t;
      ctx.fillStyle = `rgba(255,255,255,${age > 6 ? 0.45 : 0.95})`;
      ctx.fillText(m.text, VIEW_W - 16, VIEW_H - 66 - (2 - i) * 18);
    });
    ctx.textAlign = 'left';
    void screen;
  }

  function overlay(title, lines, accent) {
    ctx.fillStyle = 'rgba(6,10,8,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = accent || '#ffb703';
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, VIEW_W / 2, VIEW_H / 2 - 70);
    ctx.fillStyle = '#f1faee';
    ctx.font = '20px system-ui, sans-serif';
    lines.forEach((line, i) => {
      ctx.fillText(line, VIEW_W / 2, VIEW_H / 2 - 20 + i * 32);
    });
    ctx.textAlign = 'left';
  }

  function draw(state, screen, best) {
    const p = state.player;
    const viewW = VIEW_W / ZOOM;
    const viewH = VIEW_H / ZOOM;
    const camX = clamp(p.x - viewW / 2, 0, WORLD_W - viewW);
    const camY = clamp(p.y - viewH / 2, 0, WORLD_H - viewH);
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.save();
    ctx.scale(ZOOM, ZOOM);
    ctx.translate(-camX, -camY);

    // Ground.
    ctx.fillStyle = '#5a8f3c';
    ctx.fillRect(camX, camY, viewW, viewH);
    for (const patch of state.patches) {
      if (patch.x < camX - 80 || patch.x > camX + viewW + 80) continue;
      ctx.fillStyle = patch.shade >= 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      ctx.beginPath();
      ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pond.
    ctx.fillStyle = '#2a6f97';
    ctx.beginPath();
    ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a90b8';
    ctx.beginPath();
    ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx * 0.82, state.pond.ry * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7ec8e3';
    ctx.beginPath();
    ctx.ellipse(state.pond.x - 60, state.pond.y - 30, 60, 18, -0.3, 0, Math.PI * 2);
    ctx.fill();
    // Flowers.
    for (const f of state.flowers) {
      if (f.x < camX - 20 || f.x > camX + viewW + 20) continue;
      ctx.fillStyle = f.color;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drawables sorted by y so nearer things overlap farther ones.
    const items = [];
    for (const t of state.trees) items.push({ y: t.y, draw: () => drawTree(t.x, t.y, t.sway + state.time * 0.6, t.hp, t.maxHp) });
    for (const r of state.rocks) items.push({ y: r.y, draw: () => drawRock(r.x, r.y, r.seed) });
    for (const b of state.bushes) items.push({ y: b.y, draw: () => drawBush(b.x, b.y, b.berries > 0) });
    for (const f of state.campfires) items.push({ y: f.y, draw: () => drawCampfire(f, state.time) });
    for (const w of state.walls) {
      items.push({
        y: w.y,
        draw: () => {
          ctx.fillStyle = '#8d5a2b';
          ctx.fillRect(w.x - 23, w.y - 9, 46, 18);
          ctx.fillStyle = '#a4713a';
          for (let i = -1; i <= 1; i += 1) ctx.fillRect(w.x + i * 15 - 2, w.y - 9, 4, 18);
          if (w.hp < w.maxHp) {
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fillRect(w.x - 20, w.y - 18, 40, 4);
            ctx.fillStyle = '#90e07a';
            ctx.fillRect(w.x - 19, w.y - 17, 38 * (w.hp / w.maxHp), 2);
          }
        },
      });
    }
    for (const w of state.wolves) items.push({ y: w.y, draw: () => drawWolf(w.x, w.y, state.time * 8 + w.phase, w.flash) });
    items.push({ y: p.y, draw: () => drawPlayer(p, state.time) });
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();

    // Gather progress ring over the current target.
    if (p.gatherTarget && p.gatherProgress > 0) {
      const t = p.gatherTarget.ref;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 8, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.gatherProgress);
      ctx.stroke();
    }

    // Particles.
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts.
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of state.floaters) {
      ctx.globalAlpha = Math.max(0, ft.life);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    ctx.restore();

    // Night darkness with pools of light.
    const light = lightLevel(state);
    if (light < 0.98) {
      const alpha = (1 - light) * 0.72;
      dctx.clearRect(0, 0, VIEW_W, VIEW_H);
      dctx.fillStyle = `rgba(7,10,34,${alpha})`;
      dctx.fillRect(0, 0, VIEW_W, VIEW_H);
      dctx.globalCompositeOperation = 'destination-out';
      const holes = [{ x: (p.x - camX) * ZOOM, y: (p.y - camY) * ZOOM, r: 190 * ZOOM }];
      for (const f of state.campfires) {
        holes.push({ x: (f.x - camX) * ZOOM, y: (f.y - camY) * ZOOM, r: (CAMPFIRE.lightRadius + 40) * ZOOM });
      }
      for (const h of holes) {
        const g = dctx.createRadialGradient(h.x, h.y, 10, h.x, h.y, h.r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g;
        dctx.beginPath();
        dctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        dctx.fill();
      }
      dctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(dark, 0, 0);
    }

    drawHud(state, screen);

    if (screen === SCREEN_TITLE) {
      overlay('EMBERFALL', [
        'A survival game: gather by day, survive the night.',
        'Chop wood, mine stone, pick berries — build a campfire',
        'before the wolves come out. Eat to stay alive.',
        '',
        'Press Space or click to start',
      ], '#ffb703');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P to keep playing.'], '#e8e8e8');
    } else if (screen === SCREEN_OVER) {
      overlay('YOU DID NOT SURVIVE', [
        `You lasted ${state.day} day${state.day === 1 ? '' : 's'}  ·  Score ${state.score}`,
        `Gathered ${state.gathered}  ·  Wolves slain ${state.slain}  ·  Built ${state.built}`,
        `Best score: ${best}`,
        '',
        'Press Space to try again',
      ], '#e63946');
    }
  }

  return { draw, lightLevel };
}
