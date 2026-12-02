// Bloom Garden — boot and glue.
// Builds the shop, calendar and toolbar, wires the canvas input to the state
// rules, runs the animation loop, and shows the title / end-of-season cards.
// All game rules live in state.js; this file only connects the pieces.

import { CROPS, SEASONS, TOTAL_DAYS, GOAL_COINS, cropById, salePrice, seasonOf } from './crops.js';
import {
  COLS, TOOLS, newGame, useToolOn, buySeed, sellBasket, endDay,
  basketTotal, basketCount, goalProgress, addLog,
} from './state.js';
import { CANVAS_W, CANVAS_H, drawScene, plotRect, spawnWater, spawnHarvest, spawnPlant } from './render.js';
import { attachInput } from './input.js';
import { playEvent, setMuted, isMuted } from './audio.js';
import { applyShotPreset } from './shots.js';

const $ = (id) => document.getElementById(id);
const canvas = $('garden');
const ctx = canvas.getContext('2d');

// Crisp rendering on high-DPI screens; the game logic still sees 720x560.
const dpr = Math.min(2, window.devicePixelRatio || 1);
canvas.width = CANVAS_W * dpr;
canvas.height = CANVAS_H * dpr;
ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

let state = newGame();
let hoverPlot = -1;
let mousePos = null;

// Exposed for automated play-testing only; the game never reads it.
window.__bloom = { get state() { return state; } };

// --- static panels built once ---

function buildCalendar() {
  const cal = $('calendar');
  cal.innerHTML = '';
  for (let day = 1; day <= TOTAL_DAYS; day++) {
    const season = seasonOf(day);
    const cell = document.createElement('div');
    cell.className = `cal-cell ${season.id}`;
    cell.dataset.day = String(day);
    cell.textContent = day === season.days[0] ? season.name : String(day);
    cell.title = `${season.name}, Day ${day}`;
    cal.appendChild(cell);
  }
}

function buildShop() {
  const list = $('shopList');
  list.innerHTML = '';
  for (const crop of CROPS) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'shop-card';
    card.dataset.crop = crop.id;
    card.innerHTML = `
      <span class="swatch" style="background:${crop.bloom}"></span>
      <span><span class="shop-name">${crop.name}</span><br>
      <span class="shop-sub">${crop.seedCost}c · sells ${crop.sellPrice}c · ${crop.growDays}d</span></span>
      <span class="season-star" title="Pays double in ${crop.season}">★</span>
      <span class="shop-owned">0</span>`;
    card.addEventListener('click', () => {
      if (buySeed(state, crop.id)) { playEvent({ kind: 'buy' }); refreshUI(); }
      else refreshUI();
    });
    list.appendChild(card);
  }
}

function buildSeasonStats() {
  const box = $('seasonStats');
  box.innerHTML = SEASONS.map((s) => {
    const favoured = CROPS.filter((c) => c.season === s.id).map((c) => c.name.replace('Star ', '').replace('Ember ', '').replace('Golden ', '').replace('Moonberry', 'Berry')).join(', ');
    return `<div><b>${s.name}:</b> ${favoured ? `★ ${favoured} pay double` : 'slow growth, no favourite'}</div>`;
  }).join('');
}

function buildToolbar() {
  const bar = $('toolBar');
  bar.innerHTML = '';
  for (const crop of CROPS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn seed-btn';
    btn.dataset.crop = crop.id;
    btn.innerHTML = `🌱 ${crop.name} <span class="key">${CROPS.indexOf(crop) + 1}</span> <span class="owned"></span>`;
    btn.addEventListener('click', () => selectSeed(crop.id));
    bar.appendChild(btn);
  }
  for (const tool of TOOLS) {
    const icon = tool.id === 'water' ? '💧' : tool.id === 'harvest' ? '🧤' : '⛏️';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tool-btn';
    btn.dataset.tool = tool.id;
    btn.innerHTML = `${icon} ${tool.name} <span class="key">${tool.key}</span>`;
    btn.title = tool.hint;
    btn.addEventListener('click', () => selectTool(tool.id));
    bar.appendChild(btn);
  }
}

// --- selection and actions ---

function selectSeed(cropId) {
  state.selectedCrop = cropId;
  state.tool = cropId;
  refreshUI();
}

function selectTool(toolId) {
  state.tool = toolId;
  refreshUI();
}

function takeEvent() {
  const event = state.lastEvent;
  state.lastEvent = null;
  return event;
}

function handlePlotClick(index) {
  const before = state.plots[index];
  const did = useToolOn(state, index);
  if (!did) { refreshUI(); return; }
  const event = takeEvent();
  const rect = plotRect(index);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  if (event?.kind === 'water') spawnWater(cx, cy);
  else if (event?.kind === 'harvest') spawnHarvest(cx, cy);
  else if (event?.kind === 'plant') spawnPlant(cx, cy);
  playEvent(event);
  void before;
  refreshUI();
}

function handleEndDay() {
  if (state.phase !== 'playing') return;
  endDay(state);
  const event = takeEvent();
  playEvent(event);
  refreshUI();
  if (state.phase === 'won' || state.phase === 'lost') showEndOverlay();
}

function handleSell() {
  const total = sellBasket(state);
  if (total > 0) playEvent({ kind: 'sell' });
  refreshUI();
}

function toggleMute() {
  setMuted(!isMuted());
  $('muteBtn').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
}

function startGame() {
  state.phase = 'playing';
  $('titleOverlay').classList.add('hidden');
  refreshUI();
}

function restartGame() {
  const muted = isMuted();
  state = newGame();
  state.muted = muted;
  $('endOverlay').classList.add('hidden');
  $('titleOverlay').classList.add('hidden');
  state.phase = 'playing';
  refreshUI();
}

function showEndOverlay() {
  const won = state.phase === 'won';
  $('endTitle').textContent = won ? '🌻 Season complete — you did it!' : '🥀 The season is over';
  $('endText').textContent = won
    ? `You earned ${state.coins} coins — past the ${GOAL_COINS}-coin goal! The garden is famous across the valley.`
    : `You finished with ${state.coins} coins, short of the ${GOAL_COINS}-coin goal. The soil will wait for a better season.`;
  $('endStats').textContent =
    `Harvested ${state.harvested} crops · earned ${state.earned} coins from ${state.soldCount} sales · ` +
    `cleared ${state.weedsCleared} weeds · shooed ${state.pestsRemoved} aphid outbreaks.`;
  $('endOverlay').classList.remove('hidden');
}

// --- UI refresh ---

function refreshUI() {
  const season = seasonOf(Math.min(state.day, TOTAL_DAYS));
  $('seasonLabel').textContent = season.name;
  $('dayLabel').textContent = `Day ${Math.min(state.day, TOTAL_DAYS)} / ${TOTAL_DAYS}`;
  $('coins').textContent = String(state.coins);
  $('goalText').textContent = `Goal: ${GOAL_COINS} coins by Day ${TOTAL_DAYS} — ${state.coins} now`;
  $('goalFill').style.width = `${Math.round(goalProgress(state) * 100)}%`;

  document.querySelectorAll('#calendar .cal-cell').forEach((cell) => {
    const day = Number(cell.dataset.day);
    cell.classList.toggle('today', day === state.day && state.phase === 'playing');
    cell.classList.toggle('past', day < state.day);
  });

  document.querySelectorAll('#shopList .shop-card').forEach((card) => {
    const crop = cropById(card.dataset.crop);
    card.querySelector('.shop-owned').textContent = `×${state.seeds[crop.id] ?? 0}`;
    card.disabled = state.phase !== 'playing' || state.coins < crop.seedCost;
    card.querySelector('.season-star').style.visibility =
      crop.season === season.id ? 'visible' : 'hidden';
  });

  const basket = $('basketList');
  if (basketCount(state) === 0) {
    basket.innerHTML = '<div class="basket-empty">Nothing yet — harvest ripe crops with the glove.</div>';
  } else {
    basket.innerHTML = Object.entries(state.basket).map(([id, count]) => {
      const crop = cropById(id);
      const price = salePrice(crop, state.day);
      const bonus = crop.season === season.id ? ' (2×)' : '';
      return `<div class="basket-row"><span>${crop.name} ×${count}${bonus}</span>` +
        `<span class="basket-price">${price * count}c</span></div>`;
    }).join('');
  }
  const total = basketTotal(state);
  const sellBtn = $('sellBtn');
  sellBtn.textContent = `Sell harvest — ${total} coins`;
  sellBtn.disabled = total <= 0 || state.phase !== 'playing';

  $('logList').innerHTML = state.log.map((line) => `<li>${line}</li>`).join('');

  document.querySelectorAll('#toolBar .seed-btn').forEach((btn) => {
    const cropId = btn.dataset.crop;
    btn.classList.toggle('active', state.tool === cropId);
    btn.querySelector('.owned').textContent = `×${state.seeds[cropId] ?? 0}`;
  });
  document.querySelectorAll('#toolBar .tool-btn[data-tool]').forEach((btn) => {
    btn.classList.toggle('active', state.tool === btn.dataset.tool);
  });
  $('endDayBtn').disabled = state.phase !== 'playing';
}

// --- wiring ---

attachInput(canvas, state, {
  onHover: (plot, point) => { hoverPlot = plot; mousePos = point; },
  onPlotClick: handlePlotClick,
  onSelectSeed: selectSeed,
  onSelectTool: selectTool,
  onEndDay: handleEndDay,
  onSell: handleSell,
  onToggleMute: toggleMute,
  onRestart: () => { if (state.phase === 'won' || state.phase === 'lost') restartGame(); },
});

$('endDayBtn').addEventListener('click', handleEndDay);
$('sellBtn').addEventListener('click', handleSell);
$('muteBtn').addEventListener('click', toggleMute);
$('startBtn').addEventListener('click', startGame);
$('restartBtn').addEventListener('click', restartGame);

buildCalendar();
buildShop();
buildSeasonStats();
buildToolbar();
refreshUI();

// A screenshot preset stages a real mid-game state and starts at once.
const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  applyShotPreset(state, shot);
  state.phase = 'playing';
  $('titleOverlay').classList.add('hidden');
  refreshUI();
}

// --- animation loop ---
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  drawScene(ctx, state, { hoverPlot, mouse: mousePos, time: now, dt });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
