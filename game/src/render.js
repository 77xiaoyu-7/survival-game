// Emberfall: the canvas renderer. It paints the world from above — grass,
// pond, trees, rocks, campfires, wolves and the player — then the night
// darkness with pools of firelight, the HUD, and the title / pause /
// game-over screens.
import {
  CAMPFIRE, CYCLE, DAY_LENGTH, DUSK_LENGTH, NIGHT_LENGTH, SANITY, TORCH,
  VIEW_H, VIEW_W, WORLD_H, WORLD_W,
} from './config.js';
import { phaseOf } from './config.js';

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

  // 0 = deep night, 1 = full day. Dusk fades the light out and dawn
  // brings it back; the middle of the night is darker than before.
  function lightLevel(state) {
    const { phase, frac } = phaseOf(state.time);
    if (phase === 'day') return 1;
    if (phase === 'dusk') return 1 - frac * 0.88;
    if (phase === 'night') return 0.12;
    return 1;
  }

  // One light direction for the whole scene: the sun sits up-left, so
  // every shadow falls down-right. At dusk shadows stretch long and soft.
  function shadowVec(state) {
    const { phase, frac } = phaseOf(state.time);
    const len = phase === 'dusk' ? 1 + frac * 1.6 : 1;
    return { dx: 13 * len, dy: 9 * len, alpha: phase === 'dusk' ? 0.16 : 0.24 };
  }

  function groundShadow(x, y, rx, ry, state) {
    const s = shadowVec(state);
    ctx.fillStyle = `rgba(0,0,0,${s.alpha})`;
    ctx.beginPath();
    ctx.ellipse(x + s.dx, y + s.dy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Deterministic 0..1 hash from a pair of coordinates, for texture
  // speckles that never flicker between frames.
  function hash2(x, y) {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return h - Math.floor(h);
  }

  function drawTree(x, y, sway, hp, maxHp, size, state) {
    groundShadow(x, y + 4, 24 * size, 7 * size, state);
    const lean = Math.sin(sway) * 3;
    // Bark: a trunk with two darker grain lines, not a flat brown bar.
    ctx.fillStyle = '#5d4120';
    ctx.fillRect(x - 5 * size, y - 6, 10 * size, 18 * size);
    ctx.strokeStyle = 'rgba(40,26,8,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x - 2 * size, y - 5);
    ctx.lineTo(x - 2 * size, y + 10);
    ctx.moveTo(x + 2 * size, y - 4);
    ctx.lineTo(x + 2 * size, y + 11);
    ctx.stroke();
    // Canopy in three layers — dark base, mid green, sunlit top — so the
    // crown reads as a volume with a lit side, not a flat blob.
    ctx.fillStyle = '#1f5138';
    ctx.beginPath();
    ctx.arc(x + lean, y - 20 * size, 23 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath();
    ctx.arc(x + lean - 4 * size, y - 24 * size, 19 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#40916c';
    ctx.beginPath();
    ctx.arc(x + lean - 7 * size, y - 32 * size, 13 * size, 0, Math.PI * 2);
    ctx.arc(x + lean + 8 * size, y - 28 * size, 11 * size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#74c69d';
    ctx.beginPath();
    ctx.arc(x + lean - 9 * size, y - 36 * size, 6 * size, 0, Math.PI * 2);
    ctx.arc(x + lean + 4 * size, y - 38 * size, 5 * size, 0, Math.PI * 2);
    ctx.fill();
    if (hp < maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(x - 14, y - 52, 28, 5);
      ctx.fillStyle = '#90e07a';
      ctx.fillRect(x - 13, y - 51, 26 * (hp / maxHp), 3);
    }
  }

  function drawRock(x, y, seed, state) {
    groundShadow(x, y + 10, 20, 6, state);
    // A faceted stone: a dark base face, a lit top face and a pale edge.
    ctx.fillStyle = '#6c757d';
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
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 10);
    ctx.lineTo(x + 1, y - 14);
    ctx.lineTo(x + 5, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 12);
    ctx.lineTo(x - 2, y + 4);
    ctx.stroke();
    void seed;
  }

  function drawBush(x, y, hasBerries, state) {
    groundShadow(x, y + 6, 16, 5, state);
    ctx.fillStyle = '#2c5233';
    ctx.beginPath();
    ctx.arc(x - 9, y, 12, 0, Math.PI * 2);
    ctx.arc(x + 9, y, 12, 0, Math.PI * 2);
    ctx.arc(x, y - 9, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#386641';
    ctx.beginPath();
    ctx.arc(x - 5, y - 4, 10, 0, Math.PI * 2);
    ctx.arc(x + 7, y - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#52b788';
    ctx.beginPath();
    ctx.arc(x - 6, y - 10, 5, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 12, 4, 0, Math.PI * 2);
    ctx.fill();
    if (hasBerries) {
      ctx.fillStyle = '#e63946';
      for (const [bx, by] of [[-8, -4], [6, -8], [0, 2], [10, 2], [-2, -10]]) {
        ctx.beginPath();
        ctx.arc(x + bx, y + by, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(x - 8, y - 5, 1.2, 0, Math.PI * 2);
      ctx.arc(x + 6, y - 9, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawWolf(x, y, phase, flash, state) {
    groundShadow(x, y + 8, 22, 6, state);
    const bob = Math.sin(phase) * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1.25, 1.25);
    ctx.translate(-x, -y);
    ctx.fillStyle = flash > 0 ? '#f8f9fa' : '#5a6470';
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
    // Two glowing red eyes — the threat has to read at a glance, day or night.
    ctx.shadowColor = '#ff2d2d';
    ctx.shadowBlur = 7;
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(x + 21, y - 9 + bob, 2.6, 0, Math.PI * 2);
    ctx.arc(x + 15, y - 9 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#5a6470';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 18, y + 6 + bob);
    ctx.lineTo(x - 26, y + 10 + bob);
    ctx.stroke();
    ctx.restore();
  }

  // A shadow wisp: a drifting smoky blob, darker than the night around
  // it, with two pale eyes. It only exists while sanity is low.
  function drawWisp(w, time) {
    const wob = Math.sin(time * 3 + w.phase) * 4;
    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = '#3c096c';
    ctx.beginPath();
    ctx.ellipse(w.x + wob, w.y, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#240046';
    ctx.beginPath();
    ctx.ellipse(w.x + wob, w.y + 8, 11, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#e0aaff';
    ctx.beginPath();
    ctx.arc(w.x + wob - 5, w.y - 3, 2.6, 0, Math.PI * 2);
    ctx.arc(w.x + wob + 5, w.y - 3, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(p, time, state) {
    groundShadow(p.x, p.y + 12, 16, 5, state);
    const bob = Math.sin(time * 6) * 1.5;
    ctx.save();
    ctx.translate(p.x, p.y + bob);
    // ~35% bigger than the first version, with a dark outline so the hero
    // pops out of the grass instead of blending into it.
    ctx.scale(1.35, 1.35);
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
    ctx.strokeStyle = 'rgba(60,25,0,0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();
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
    // Warm pool of light on the ground under the fire, even by day.
    const glow = ctx.createRadialGradient(f.x, f.y, 6, f.x, f.y, 62);
    glow.addColorStop(0, 'rgba(255,170,40,0.30)');
    glow.addColorStop(1, 'rgba(255,170,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(1.2, 1.2);
    ctx.translate(-f.x, -f.y);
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
    ctx.restore();
  }

  function drawCrate(c) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 14, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8d5a2b';
    ctx.fillRect(c.x - 20, c.y - 14, 40, 28);
    ctx.fillStyle = '#a4713a';
    ctx.fillRect(c.x - 20, c.y - 14, 40, 9);
    ctx.strokeStyle = '#5e3a17';
    ctx.lineWidth = 2;
    ctx.strokeRect(c.x - 20, c.y - 14, 40, 28);
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 14);
    ctx.lineTo(c.x, c.y + 14);
    ctx.stroke();
    ctx.fillStyle = '#ffd60a';
    ctx.fillRect(c.x - 4, c.y - 6, 8, 7);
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
    const { phase } = phaseOf(state.time);
    ctx.textBaseline = 'alphabetic';
    // Top-left panel: health, hunger and sanity (mind).
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    ctx.beginPath();
    ctx.roundRect(14, 12, 372, 122, 10);
    ctx.fill();
    bar(24, 22, 258, 16, p.health / 100, '#e63946', `HP ${Math.ceil(p.health)}`);
    bar(24, 44, 258, 16, p.hunger / 100, '#ffb703', `Food ${Math.ceil(p.hunger)}`);
    bar(24, 66, 258, 16, p.sanity / SANITY.max, '#9d4edd', `Mind ${Math.ceil(p.sanity)}`);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    const phaseLabel = phase === 'day' ? 'Day' : phase === 'dusk' ? 'Dusk' : 'Night';
    ctx.fillText(`Day ${state.day}  ·  Score ${state.score}`, 24, 102);
    let extra = '';
    if (state.torchTime > 0) extra += `🔥 Torch ${Math.ceil(state.torchTime)}s`;
    if (state.hasAxe) extra += extra ? '  ·  🪓 Stone Axe' : '🪓 Stone Axe';
    if (extra) {
      ctx.fillStyle = '#ffd60a';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillText(extra, 24, 124);
    }
    // Day dial, top centre: three segments — gold day, orange dusk, dark
    // night — with the sun/moon dot riding around it.
    const dialX = VIEW_W / 2;
    const dialY = 34;
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    ctx.beginPath();
    ctx.arc(dialX, dialY, 24, 0, Math.PI * 2);
    ctx.fill();
    const seg = (from, to, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(dialX, dialY, 22, Math.PI + from * Math.PI, Math.PI + to * Math.PI);
      ctx.stroke();
    };
    seg(0, DAY_LENGTH / CYCLE, '#ffd60a');
    seg(DAY_LENGTH / CYCLE, (DAY_LENGTH + DUSK_LENGTH) / CYCLE, '#fb8500');
    seg((DAY_LENGTH + DUSK_LENGTH) / CYCLE, 1, '#4361ee');
    const frac = (state.time % CYCLE) / CYCLE;
    const ang = Math.PI + frac * Math.PI;
    const ox = dialX + Math.cos(ang) * 15;
    const oy = dialY + Math.sin(ang) * 15;
    ctx.fillStyle = phase === 'night' ? '#e8e9f1' : phase === 'dusk' ? '#fb8500' : '#ffd60a';
    ctx.beginPath();
    ctx.arc(ox, oy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(phaseLabel, dialX, dialY + 42);
    // Inventory, bottom centre.
    const items = [
      ['🪵', 'Wood', state.inv.wood],
      ['🪨', 'Stone', state.inv.stone],
      ['🫐', 'Berries', state.inv.berries],
      ['🍲', 'Cooked', state.inv.cooked],
      ['🍖', 'Meat', state.inv.meat],
    ];
    ctx.fillStyle = 'rgba(10,14,10,0.62)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - 235, VIEW_H - 52, 470, 40, 10);
    ctx.fill();
    ctx.font = '15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    items.forEach(([icon, name, count], i) => {
      const x = VIEW_W / 2 - 188 + i * 94;
      ctx.fillStyle = '#fff';
      ctx.fillText(`${icon} ${name} ${count}`, x, VIEW_H - 26);
    });
    // Controls hint, bottom left — kept narrow so it never collides with
    // the centred inventory bar.
    ctx.fillStyle = 'rgba(10,14,10,0.55)';
    ctx.beginPath();
    ctx.roundRect(14, VIEW_H - 52, 420, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · E gather · Space attack · F eat · C craft', 24, VIEW_H - 34);
    ctx.fillText('1 fire (2 wood+1 stone) · 2 wall (4 wood) · 3 crate (3 wood) · P pause', 24, VIEW_H - 18);
    // Message log, bottom right.
    ctx.textAlign = 'right';
    ctx.font = '13px system-ui, sans-serif';
    state.messages.slice(-3).forEach((m, i) => {
      const age = state.time - m.t;
      ctx.fillStyle = `rgba(255,255,255,${age > 6 ? 0.45 : 0.95})`;
      ctx.fillText(m.text, VIEW_W - 16, VIEW_H - 66 - (2 - i) * 18);
    });
    ctx.textAlign = 'left';
    // Crafting panel, right side, while open.
    if (state.craftOpen) {
      const rows = [
        { key: '1', name: 'Torch', cost: '1 wood', ok: state.inv.wood >= 1, note: 'light for 60s' },
        { key: '2', name: 'Stone Axe', cost: '1 wood + 1 stone', ok: !state.hasAxe && state.inv.wood >= 1 && state.inv.stone >= 1, note: state.hasAxe ? 'already owned' : 'gather 2× faster' },
        { key: '3', name: 'Cooked Berries', cost: '1 berry · near fire', ok: state.inv.berries >= 1, note: '+45 hunger' },
      ];
      ctx.fillStyle = 'rgba(10,14,10,0.78)';
      ctx.beginPath();
      ctx.roundRect(VIEW_W - 330, 120, 316, 178, 10);
      ctx.fill();
      ctx.fillStyle = '#ffd60a';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('Crafting  —  C to close', VIEW_W - 316, 144);
      rows.forEach((r, i) => {
        const y = 170 + i * 40;
        ctx.fillStyle = r.ok ? '#fff' : 'rgba(255,255,255,0.45)';
        ctx.font = 'bold 13px system-ui, sans-serif';
        ctx.fillText(`[${r.key}] ${r.name}`, VIEW_W - 316, y);
        ctx.font = '12px system-ui, sans-serif';
        ctx.fillStyle = r.ok ? '#b7e4c7' : 'rgba(255,255,255,0.35)';
        ctx.fillText(`${r.cost} · ${r.note}`, VIEW_W - 316, y + 15);
        ctx.fillStyle = r.ok ? '#90e07a' : 'rgba(255,255,255,0.35)';
        ctx.font = 'bold 14px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(r.ok ? '✓' : '—', VIEW_W - 28, y);
        ctx.textAlign = 'left';
      });
    }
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

    // Ground — a rich green meadow, painted in zones.
    ctx.fillStyle = '#4a7f2e';
    ctx.fillRect(camX, camY, viewW, viewH);
    for (const patch of state.patches) {
      if (patch.x < camX - 80 || patch.x > camX + viewW + 80) continue;
      if (patch.type === 'dirt') {
        // A worn dirt path: warm brown with grain speckles and the faint
        // dots of footprints pressed into it.
        ctx.fillStyle = 'rgba(138,109,59,0.55)';
        ctx.beginPath();
        ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(90,66,30,0.5)';
        for (let i = 0; i < 3; i += 1) {
          const a = hash2(patch.x + i * 7, patch.y) * Math.PI * 2;
          ctx.beginPath();
          ctx.ellipse(
            patch.x + Math.cos(a) * patch.r * 0.5, patch.y + Math.sin(a) * patch.r * 0.3,
            3.5, 2, 0, 0, Math.PI * 2,
          );
          ctx.fill();
        }
      } else if (patch.type === 'wet') {
        ctx.fillStyle = 'rgba(20,70,60,0.35)';
        ctx.beginPath();
        ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (patch.type === 'stone') {
        ctx.fillStyle = 'rgba(120,124,128,0.30)';
        ctx.beginPath();
        ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(200,205,210,0.25)';
        ctx.beginPath();
        ctx.ellipse(patch.x - patch.r * 0.3, patch.y - patch.r * 0.2, patch.r * 0.35, patch.r * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = patch.shade >= 0 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.10)';
        ctx.beginPath();
        ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Fine grass blades inside the patch: the ground is a texture,
        // not a flat colour.
        ctx.strokeStyle = patch.shade >= 0 ? 'rgba(190,230,140,0.28)' : 'rgba(20,60,15,0.30)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 4; i += 1) {
          const bx = patch.x + (hash2(patch.x + i, patch.y) - 0.5) * patch.r * 1.4;
          const by = patch.y + (hash2(patch.x, patch.y + i) - 0.5) * patch.r * 0.8;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + 2, by - 5 - hash2(bx, by) * 3);
          ctx.stroke();
        }
      }
    }
    // A dark forest ring along the world border: depth at the edge.
    for (const e of state.edgeTrees) {
      if (e.x < camX - 60 || e.x > camX + viewW + 60) continue;
      ctx.fillStyle = '#16301f';
      ctx.beginPath();
      ctx.arc(e.x, e.y - 18 * e.s, 22 * e.s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1d3a24';
      ctx.beginPath();
      ctx.arc(e.x - 8 * e.s, e.y - 28 * e.s, 13 * e.s, 0, Math.PI * 2);
      ctx.arc(e.x + 9 * e.s, e.y - 26 * e.s, 12 * e.s, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass tufts: cheap little strokes that kill the empty-field look.
    // They sway with the wind, like the tree crowns.
    ctx.strokeStyle = 'rgba(30,90,25,0.5)';
    ctx.lineWidth = 2;
    for (const tuft of state.tufts) {
      if (tuft.x < camX - 20 || tuft.x > camX + viewW + 20) continue;
      const s = tuft.seed;
      const sway = Math.sin(state.time * 1.4 + s) * 2;
      ctx.beginPath();
      ctx.moveTo(tuft.x - 5, tuft.y);
      ctx.lineTo(tuft.x - 7 + sway, tuft.y - 8 - (s % 3));
      ctx.moveTo(tuft.x, tuft.y);
      ctx.lineTo(tuft.x + sway, tuft.y - 10 - (s % 4));
      ctx.moveTo(tuft.x + 5, tuft.y);
      ctx.lineTo(tuft.x + 7 + sway, tuft.y - 8 - (s % 3));
      ctx.stroke();
    }
    // Pebbles scattered on the ground.
    for (const pb of state.pebbles) {
      if (pb.x < camX - 20 || pb.x > camX + viewW + 20) continue;
      ctx.fillStyle = pb.shade >= 0 ? '#9aa0a6' : '#6c757d';
      ctx.beginPath();
      ctx.ellipse(pb.x, pb.y, pb.r, pb.r * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Mushrooms in the damp corners.
    for (const m of state.mushrooms) {
      if (m.x < camX - 20 || m.x > camX + viewW + 20) continue;
      ctx.fillStyle = '#e8dcc8';
      ctx.fillRect(m.x - 2, m.y - 5, 4, 7);
      ctx.fillStyle = m.cap;
      ctx.beginPath();
      ctx.arc(m.x, m.y - 5, 7, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.arc(m.x - 2, m.y - 8, 1.2, 0, Math.PI * 2);
      ctx.arc(m.x + 3, m.y - 7, 1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Pond, with a slow shimmer and expanding ripples.
    ctx.fillStyle = '#2a6f97';
    ctx.beginPath();
    ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx, state.pond.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4a90b8';
    ctx.beginPath();
    ctx.ellipse(state.pond.x, state.pond.y, state.pond.rx * 0.82, state.pond.ry * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(126,200,227,0.8)';
    ctx.beginPath();
    ctx.ellipse(
      state.pond.x - 60 + Math.sin(state.time * 0.5) * 8, state.pond.y - 30,
      60, 18, -0.3, 0, Math.PI * 2,
    );
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,235,245,0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const rr = ((state.time * 14 + i * 47) % 90) + 12;
      ctx.beginPath();
      ctx.ellipse(state.pond.x + 70, state.pond.y + 20, rr, rr * 0.45, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Reeds ringing the pond (fixed angles, so the same seed always matches).
    ctx.strokeStyle = '#2d6a4f';
    ctx.lineWidth = 3;
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2 + 0.22;
      const rx = state.pond.x + Math.cos(a) * state.pond.rx * 0.98;
      const ry = state.pond.y + Math.sin(a) * state.pond.ry * 0.98;
      const sway = Math.sin(state.time * 1.2 + i) * 2;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx + Math.sin(i * 7) * 4 + sway, ry - 16 - (i % 3) * 4);
      ctx.stroke();
      if (i % 4 === 0) {
        ctx.fillStyle = '#6b4f2a';
        ctx.beginPath();
        ctx.ellipse(rx + sway, ry - 20 - (i % 3) * 4, 2.5, 6, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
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
    for (const t of state.trees) items.push({ y: t.y, draw: () => drawTree(t.x, t.y, t.sway + state.time * 0.6, t.hp, t.maxHp, t.size || 1, state) });
    for (const r of state.rocks) items.push({ y: r.y, draw: () => drawRock(r.x, r.y, r.seed, state) });
    for (const b of state.bushes) items.push({ y: b.y, draw: () => drawBush(b.x, b.y, b.berries > 0, state) });
    for (const f of state.campfires) items.push({ y: f.y, draw: () => drawCampfire(f, state.time) });
    for (const c of state.crates) items.push({ y: c.y, draw: () => drawCrate(c) });
    for (const w of state.walls) {
      items.push({
        y: w.y,
        draw: () => {
          groundShadow(w.x, w.y + 8, 24, 5, state);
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
    for (const w of state.wolves) items.push({ y: w.y, draw: () => drawWolf(w.x, w.y, state.time * 8 + w.phase, w.flash, state) });
    for (const w of state.wisps) items.push({ y: w.y, draw: () => drawWisp(w, state.time) });
    items.push({ y: p.y, draw: () => drawPlayer(p, state.time, state) });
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

    // Drifting leaves on the wind.
    for (const lf of state.leaves) {
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.globalAlpha = Math.min(1, lf.life);
      ctx.fillStyle = lf.color;
      ctx.fillRect(-3, -1.5, 6, 3);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Birds crossing the daytime sky.
    ctx.strokeStyle = 'rgba(40,40,40,0.75)';
    ctx.lineWidth = 2;
    for (const b of state.birds) {
      const flap = Math.sin(b.flap) * 4;
      ctx.beginPath();
      ctx.moveTo(b.x - 10, b.y - flap);
      ctx.quadraticCurveTo(b.x - 4, b.y + 2, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 4, b.y + 2, b.x + 10, b.y - flap);
      ctx.stroke();
    }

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

    // Dusk: a wash of orange over the whole frame.
    const { phase: ph, frac: phFrac } = phaseOf(state.time);
    if (ph === 'dusk') {
      ctx.fillStyle = `rgba(255,110,30,${0.10 + Math.sin(phFrac * Math.PI) * 0.10})`;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // Night darkness with pools of light: the campfire, and a torch in
    // the player's hand. Outside the light is cold and dark.
    const light = lightLevel(state);
    if (light < 0.98) {
      const alpha = (1 - light) * 0.72;
      dctx.clearRect(0, 0, VIEW_W, VIEW_H);
      dctx.fillStyle = `rgba(7,10,34,${alpha})`;
      dctx.fillRect(0, 0, VIEW_W, VIEW_H);
      dctx.globalCompositeOperation = 'destination-out';
      const holes = [{ x: (p.x - camX) * ZOOM, y: (p.y - camY) * ZOOM, r: 210 * ZOOM }];
      if (state.torchTime > 0) {
        holes.push({ x: (p.x - camX) * ZOOM, y: (p.y - camY) * ZOOM, r: (TORCH.lightRadius + 40) * ZOOM });
      }
      for (const f of state.campfires) {
        holes.push({ x: (f.x - camX) * ZOOM, y: (f.y - camY) * ZOOM, r: (CAMPFIRE.lightRadius + 90) * ZOOM });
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
      // Fireflies only show after dark, drifting with a slow pulse.
      for (const ff of state.fireflies) {
        const sx = (ff.x - camX) * ZOOM;
        const sy = (ff.y - camY) * ZOOM;
        if (sx < 0 || sx > VIEW_W || sy < 0 || sy > VIEW_H) continue;
        const pulse = 0.35 + 0.65 * Math.abs(Math.sin(state.time * ff.speed + ff.phase));
        ctx.save();
        ctx.shadowColor = '#d9f99d';
        ctx.shadowBlur = 8;
        ctx.globalAlpha = pulse * 0.9;
        ctx.fillStyle = '#e9ff70';
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // A cold vignette at the screen edges at night, closing in further
      // when sanity is low.
      const low = p.sanity < SANITY.lowThreshold
        ? (1 - p.sanity / SANITY.lowThreshold) * 0.35 : 0;
      const vg = ctx.createRadialGradient(
        VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.32, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.78,
      );
      vg.addColorStop(0, 'rgba(0,0,0,0)');
      vg.addColorStop(1, `rgba(4,6,20,${0.42 + low})`);
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      if (low > 0) {
        const pv = ctx.createRadialGradient(
          VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.3, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75,
        );
        pv.addColorStop(0, 'rgba(60,9,108,0)');
        pv.addColorStop(1, `rgba(60,9,108,${low * (0.7 + 0.3 * Math.sin(state.time * 3))})`);
        ctx.fillStyle = pv;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      }
    }

    drawHud(state, screen);

    if (screen === SCREEN_TITLE) {
      overlay('EMBERFALL', [
        'A survival game: gather by day, survive the night.',
        'Chop wood, mine stone, pick berries — build a campfire',
        'before dark. Guard your mind: the dark drains it,',
        'and shadow wisps hunt the hopeless. Survive 10 days to win.',
        '',
        'Press Space or click to start',
      ], '#ffb703');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['Press P to keep playing.'], '#e8e8e8');
    } else if (screen === SCREEN_OVER) {
      if (state.won) {
        overlay('YOU SURVIVED 10 DAYS', [
          `Ten dawns in the valley  ·  Score ${state.score}`,
          `Gathered ${state.gathered}  ·  Wolves slain ${state.slain}  ·  Built ${state.built}  ·  Crafted ${state.crafted}`,
          `Best score: ${best}`,
          '',
          'Press Space to play again',
        ], '#ffd60a');
      } else {
        overlay('YOU DID NOT SURVIVE', [
          `You lasted ${state.day} day${state.day === 1 ? '' : 's'}  ·  Score ${state.score}`,
          `Gathered ${state.gathered}  ·  Wolves slain ${state.slain}  ·  Built ${state.built}`,
          `Best score: ${best}`,
          '',
          'Press Space to try again',
        ], '#e63946');
      }
    }
  }

  return { draw, lightLevel };
}
