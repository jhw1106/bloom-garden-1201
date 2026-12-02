// Bloom Garden — canvas rendering.
// Draws the garden itself: sky and hills by season, the soil beds, every
// crop at its growth stage, weeds, pests and withered plants, the gardener
// holding the current tool, and the little particles that answer each action.

import { COLS, ROWS, isMature } from './state.js';
import { cropById, growthStage, seasonOf } from './crops.js';

export const CANVAS_W = 720;
export const CANVAS_H = 560;

// Garden bed geometry, shared with input hit-testing.
export const PLOT_SIZE = 100;
export const PLOT_GAP = 8;
export const PLOT_X0 = 40;
export const PLOT_Y0 = 62;

export function plotRect(index) {
  const col = index % COLS;
  const row = Math.floor(index / COLS);
  return {
    x: PLOT_X0 + col * (PLOT_SIZE + PLOT_GAP),
    y: PLOT_Y0 + row * (PLOT_SIZE + PLOT_GAP),
    w: PLOT_SIZE,
    h: PLOT_SIZE,
  };
}

export function plotAtPoint(x, y) {
  for (let i = 0; i < COLS * ROWS; i++) {
    const r = plotRect(i);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) return i;
  }
  return -1;
}

// --- particles: droplets, sparkles and floating coin text ---

const particles = [];

export function spawnWater(x, y) {
  for (let i = 0; i < 14; i++) {
    particles.push({
      kind: 'drop', x: x - 18 + Math.random() * 36, y: y - 30,
      vx: (Math.random() - 0.5) * 20, vy: 60 + Math.random() * 60,
      life: 0.7, max: 0.7, color: '#4aa8e0',
    });
  }
}

export function spawnHarvest(x, y) {
  for (let i = 0; i < 10; i++) {
    particles.push({
      kind: 'spark', x, y: y - 10,
      vx: (Math.random() - 0.5) * 90, vy: -40 - Math.random() * 60,
      life: 0.8, max: 0.8, color: '#ffd23f',
    });
  }
  particles.push({ kind: 'text', x, y: y - 24, vx: 0, vy: -28, life: 1.1, max: 1.1, color: '#2f7d3a', text: 'Harvest!' });
}

export function spawnPlant(x, y) {
  for (let i = 0; i < 8; i++) {
    particles.push({
      kind: 'spark', x, y,
      vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40,
      life: 0.6, max: 0.6, color: '#7ed491',
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { particles.splice(i, 1); continue; }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'drop') p.vy += 160 * dt;
    if (p.kind === 'spark') p.vy += 120 * dt;
  }
}

function drawParticles(ctx) {
  for (const p of particles) {
    const alpha = Math.max(0, p.life / p.max);
    ctx.globalAlpha = alpha;
    if (p.kind === 'text') {
      ctx.fillStyle = p.color;
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    } else if (p.kind === 'drop') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 2.5, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

// --- scenery ---

function drawSky(ctx, season, time) {
  const grad = ctx.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, season.sky);
  grad.addColorStop(1, '#fdf6e3');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, 300);

  // Sun with a slow drift.
  const sunX = 620 + Math.sin(time / 9000) * 12;
  const sunY = 52 + Math.cos(time / 11000) * 5;
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 210, 63, 0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.stroke();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 3; i++) {
    const cx = ((time / 90 + i * 260) % 820) - 60;
    const cy = 40 + i * 26;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 13, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 24, cy + 4, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rolling hills and the garden fence.
  ctx.fillStyle = season.hill;
  ctx.beginPath();
  ctx.moveTo(0, 250);
  ctx.quadraticCurveTo(180, 210, 360, 246);
  ctx.quadraticCurveTo(540, 278, 720, 238);
  ctx.lineTo(720, 300);
  ctx.lineTo(0, 300);
  ctx.fill();

  ctx.strokeStyle = '#a9805a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 252);
  ctx.lineTo(720, 252);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (let x = 30; x < 720; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, 238);
    ctx.lineTo(x, 268);
    ctx.stroke();
  }
}

function soilColor(moisture) {
  // Wet soil is dark and rich; dry soil is pale and dusty.
  const t = Math.max(0, Math.min(1, moisture / 100));
  const r = Math.round(122 + (1 - t) * 62);
  const g = Math.round(82 + (1 - t) * 44);
  const b = Math.round(52 + (1 - t) * 30);
  return `rgb(${r},${g},${b})`;
}

function drawPlot(ctx, state, index, time) {
  const plot = state.plots[index];
  const r = plotRect(index);
  const cx = r.x + r.w / 2;
  const baseY = r.y + r.h - 12;

  ctx.fillStyle = soilColor(plot.moisture);
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  // Furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(r.x + 8, r.y + (i * r.h) / 4);
    ctx.lineTo(r.x + r.w - 8, r.y + (i * r.h) / 4);
    ctx.stroke();
  }

  if (plot.weed) drawWeed(ctx, cx, baseY);
  if (plot.withered) { drawWithered(ctx, cx, baseY); return; }
  if (plot.crop) {
    const crop = cropById(plot.crop);
    const stage = growthStage(crop, plot.growth);
    const mature = isMature(plot);
    if (mature) {
      // A soft glow says "ready to pick".
      const pulse = 0.5 + 0.3 * Math.sin(time / 300);
      ctx.strokeStyle = `rgba(255, 210, 63, ${pulse})`;
      ctx.lineWidth = 4;
      roundRect(ctx, r.x + 3, r.y + 3, r.w - 6, r.h - 6, 8);
      ctx.stroke();
    }
    drawCrop(ctx, crop, stage, cx, baseY, time, index);
    if (plot.pest) drawPest(ctx, cx, r.y + 16, time);
  }

  // A thirsty crop asks for water: a small drawn droplet.
  if (plot.crop && !plot.withered && plot.moisture < 25) {
    ctx.fillStyle = '#2f7fc4';
    ctx.beginPath();
    ctx.moveTo(r.x + 14, r.y + 8);
    ctx.quadraticCurveTo(r.x + 20, r.y + 16, r.x + 14, r.y + 20);
    ctx.quadraticCurveTo(r.x + 8, r.y + 16, r.x + 14, r.y + 8);
    ctx.fill();
  }
}

function drawCrop(ctx, crop, stage, cx, baseY, time, index) {
  const sway = Math.sin(time / 700 + index) * 2;
  if (stage === 0) {
    // Two first leaves.
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx, baseY - 12);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    leaf(ctx, cx - 7, baseY - 12, -0.7);
    leaf(ctx, cx + 7, baseY - 12, 0.7);
    return;
  }
  if (stage === 1) {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx + sway, baseY - 26);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    leaf(ctx, cx - 10, baseY - 16, -0.6);
    leaf(ctx, cx + 10 + sway, baseY - 20, 0.6);
    leaf(ctx, cx - 4, baseY - 26, -0.2);
    return;
  }
  if (stage === 2) {
    ctx.strokeStyle = crop.stem;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.lineTo(cx + sway, baseY - 42);
    ctx.stroke();
    ctx.fillStyle = crop.leaf;
    leaf(ctx, cx - 14, baseY - 24, -0.6);
    leaf(ctx, cx + 14 + sway, baseY - 30, 0.6);
    leaf(ctx, cx - 8, baseY - 38, -0.3);
    // A bud in the crop's bloom colour.
    ctx.fillStyle = crop.bloom;
    ctx.beginPath();
    ctx.arc(cx + sway, baseY - 46, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Stage 3: the full plant, fruit and all.
  drawMaturePlant(ctx, crop, cx, baseY, sway);
}

function drawMaturePlant(ctx, crop, cx, baseY, sway) {
  ctx.strokeStyle = crop.stem;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + sway, baseY - 30, cx + sway, baseY - 52);
  ctx.stroke();
  ctx.fillStyle = crop.leaf;
  leaf(ctx, cx - 16, baseY - 26, -0.6);
  leaf(ctx, cx + 16 + sway, baseY - 32, 0.6);
  leaf(ctx, cx - 10, baseY - 46, -0.3);
  leaf(ctx, cx + 12 + sway, baseY - 48, 0.4);

  if (crop.id === 'sunpetal') {
    // One big golden flower head.
    ctx.fillStyle = crop.bloom;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(cx + sway + Math.cos(a) * 12, baseY - 58 + Math.sin(a) * 12, 7, 4, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8a5a00';
    ctx.beginPath();
    ctx.arc(cx + sway, baseY - 58, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.ellipse(cx + sway, baseY - 12, 24, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#d84315';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + sway - 8, baseY - 26);
    ctx.quadraticCurveTo(cx + sway - 6, baseY - 8, cx + sway - 8, baseY + 2);
    ctx.moveTo(cx + sway + 8, baseY - 26);
    ctx.quadraticCurveTo(cx + sway + 6, baseY - 8, cx + sway + 8, baseY + 2);
    ctx.stroke();
  } else if (crop.id === 'starcarrot') {
    ctx.fillStyle = crop.fruit;
    ctx.beginPath();
    ctx.moveTo(cx + sway - 9, baseY - 22);
    ctx.lineTo(cx + sway + 9, baseY - 22);
    ctx.lineTo(cx + sway, baseY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = crop.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + sway, baseY - 22);
    ctx.lineTo(cx + sway - 6, baseY - 34);
    ctx.moveTo(cx + sway, baseY - 22);
    ctx.lineTo(cx + sway + 6, baseY - 34);
    ctx.stroke();
  } else {
    // Berries and tomatoes hang in clusters.
    ctx.fillStyle = crop.fruit;
    const spots = [[-12, -34], [10, -30], [0, -20], [-4, -42]];
    for (const [dx, dy] of spots) {
      ctx.beginPath();
      ctx.arc(cx + sway + dx, baseY + dy, crop.id === 'moonberry' ? 6 : 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(cx + sway - 14, baseY - 36, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function leaf(ctx, x, y, tilt) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.beginPath();
  ctx.ellipse(0, 0, 10, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWeed(ctx, cx, baseY) {
  ctx.strokeStyle = '#5d8a3c';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * 7, baseY);
    ctx.quadraticCurveTo(cx + i * 9, baseY - 16, cx + i * 12, baseY - 24 - Math.abs(i) * 2);
    ctx.stroke();
  }
}

function drawWithered(ctx, cx, baseY) {
  ctx.strokeStyle = '#8d6e3f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx - 12, baseY - 18, cx - 18, baseY - 8);
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + 10, baseY - 14, cx + 16, baseY - 4);
  ctx.stroke();
  ctx.fillStyle = '#a1887f';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('withered', cx, baseY - 26);
}

function drawPest(ctx, cx, y, time) {
  const bob = Math.sin(time / 240) * 2;
  ctx.fillStyle = '#3e2723';
  for (const dx of [-8, 2, 10]) {
    ctx.beginPath();
    ctx.arc(cx + dx, y + bob + (dx % 3), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#d32f2f';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('!', cx + 14, y - 6);
}

// The gardener stands at the foot of the beds, holding the selected tool.
function drawGardener(ctx, state, time) {
  const gx = 92;
  const gy = 542;
  const bob = Math.sin(time / 500) * 1.5;
  // Body: a green apron over a shirt.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(gx, gy - 58 + bob, 13, 0, Math.PI * 2);
  ctx.fill();
  // Straw hat.
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath();
  ctx.ellipse(gx, gy - 66 + bob, 22, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(gx, gy - 68 + bob, 11, Math.PI, 0);
  ctx.fill();
  // Apron body.
  ctx.fillStyle = '#4e9a51';
  roundRect(ctx, gx - 14, gy - 46 + bob, 28, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#7ec850';
  roundRect(ctx, gx - 14, gy - 46 + bob, 28, 12, 6);
  ctx.fill();
  // Arm reaching toward the beds, holding the tool.
  ctx.strokeStyle = '#f2c89b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(gx + 10, gy - 36 + bob);
  ctx.lineTo(gx + 34, gy - 22 + bob);
  ctx.stroke();
  drawToolInHand(ctx, state.tool, state.selectedCrop, gx + 38, gy - 24 + bob);
  // Legs.
  ctx.strokeStyle = '#5d4037';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(gx - 6, gy - 12);
  ctx.lineTo(gx - 8, gy + 2);
  ctx.moveTo(gx + 6, gy - 12);
  ctx.lineTo(gx + 8, gy + 2);
  ctx.stroke();
}

function drawToolInHand(ctx, tool, selectedCrop, x, y) {
  if (tool === 'water') {
    // A little blue watering can.
    ctx.fillStyle = '#3f8fd2';
    roundRect(ctx, x - 4, y - 10, 18, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#3f8fd2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 14, y - 6);
    ctx.lineTo(x + 26, y - 14);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x - 6, y - 3, 6, Math.PI * 0.6, Math.PI * 1.6);
    ctx.stroke();
  } else if (tool === 'harvest') {
    ctx.fillStyle = '#ffb74d';
    ctx.beginPath();
    ctx.arc(x + 6, y - 4, 9, 0, Math.PI * 2);
    ctx.fill();
  } else if (tool === 'shovel') {
    ctx.strokeStyle = '#8d6e63';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x, y + 8);
    ctx.lineTo(x + 10, y - 12);
    ctx.stroke();
    ctx.fillStyle = '#b0bec5';
    ctx.beginPath();
    ctx.moveTo(x + 10, y - 12);
    ctx.lineTo(x + 18, y - 20);
    ctx.lineTo(x + 22, y - 10);
    ctx.closePath();
    ctx.fill();
  } else {
    // A seed packet.
    const crop = cropById(selectedCrop);
    ctx.fillStyle = crop ? crop.bloom : '#fff';
    roundRect(ctx, x - 2, y - 14, 16, 20, 2);
    ctx.fill();
    ctx.strokeStyle = '#6d4c41';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x - 2, y - 14, 16, 20, 2);
    ctx.stroke();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// --- the frame ---

export function drawScene(ctx, state, ui) {
  const season = seasonOf(state.day);
  const time = ui.time;
  updateParticles(ui.dt);

  drawSky(ctx, season, time);

  // Lawn the beds sit on.
  ctx.fillStyle = '#7cbf6a';
  ctx.fillRect(0, 300, CANVAS_W, CANVAS_H - 300);

  for (let i = 0; i < COLS * ROWS; i++) drawPlot(ctx, state, i, time);

  // Hover ring + the watering can over the plot under the mouse.
  if (ui.hoverPlot >= 0 && state.phase === 'playing') {
    const r = plotRect(ui.hoverPlot);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 8);
    ctx.stroke();
    if (state.tool === 'water' && ui.mouse) {
      drawToolInHand(ctx, 'water', state.selectedCrop, ui.mouse.x - 8, ui.mouse.y - 34);
      if (Math.floor(time / 160) % 2 === 0) {
        ctx.fillStyle = '#4aa8e0';
        for (const dx of [0, 8, 16]) {
          ctx.beginPath();
          ctx.ellipse(ui.mouse.x + 12 + dx, ui.mouse.y - 18 + (time / 12 + dx * 3) % 22, 2, 3.5, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawGardener(ctx, state, time);
  drawParticles(ctx);
}
