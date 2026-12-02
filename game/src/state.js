// Bloom Garden — game state and rules.
// The whole simulation lives here: plots, moisture, growth, weeds, pests,
// the shop, the harvest basket, the day cycle and the win/lose conditions.
// Rendering and input never mutate state except through these functions.

import { CROPS, TOTAL_DAYS, GOAL_COINS, cropById, growthRate, salePrice, seasonOf } from './crops.js';

export const COLS = 6;
export const ROWS = 4;
export const PLOT_COUNT = COLS * ROWS;

export const TOOLS = [
  { id: 'water', name: 'Watering Can', key: '6', hint: 'Water a plot' },
  { id: 'harvest', name: 'Harvest Glove', key: '7', hint: 'Pick ripe crops' },
  { id: 'shovel', name: 'Shovel', key: '8', hint: 'Clear weeds & pests' },
];

// A tiny seeded random source so overnight events are reproducible per day.
export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function emptyPlot() {
  return { crop: null, growth: 0, moisture: 45, weed: false, withered: false, pest: false, dryDays: 0 };
}

export function newGame() {
  const state = {
    day: 1,
    coins: 40,
    phase: 'title', // title | playing | won | lost
    tool: 'water',
    selectedCrop: 'sunpetal',
    seeds: { sunpetal: 2, starcarrot: 1, moonberry: 0, tomato: 0, pumpkin: 0 },
    basket: {},
    plots: Array.from({ length: PLOT_COUNT }, () => emptyPlot()),
    harvested: 0,
    earned: 0,
    soldCount: 0,
    weedsCleared: 0,
    pestsRemoved: 0,
    log: [],
    muted: false,
    lastEvent: null, // { kind, plot } for one-shot sounds/particles
  };
  addLog(state, 'Welcome to Bloom Garden! Plant seeds, keep them watered, and earn 800 coins by Day 28.');
  return state;
}

export function addLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.length = 4;
}

export function plotAt(state, index) {
  return state.plots[index] ?? null;
}

export function isMature(plot) {
  if (!plot.crop) return false;
  const crop = cropById(plot.crop);
  return crop !== null && plot.growth >= crop.growDays;
}

export function basketTotal(state) {
  let total = 0;
  for (const [id, count] of Object.entries(state.basket)) {
    const crop = cropById(id);
    if (crop) total += salePrice(crop, state.day) * count;
  }
  return total;
}

export function basketCount(state) {
  return Object.values(state.basket).reduce((a, b) => a + b, 0);
}

// --- player actions (each returns true when it did something) ---

export function buySeed(state, cropId) {
  const crop = cropById(cropId);
  if (!crop || state.phase !== 'playing') return false;
  if (state.coins < crop.seedCost) {
    addLog(state, `Not enough coins for ${crop.name} seeds (${crop.seedCost}c).`);
    return false;
  }
  state.coins -= crop.seedCost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + 1;
  state.lastEvent = { kind: 'buy', crop: cropId };
  addLog(state, `Bought 1 ${crop.name} seed for ${crop.seedCost} coins.`);
  return true;
}

export function plantSeed(state, index) {
  const plot = plotAt(state, index);
  const crop = cropById(state.selectedCrop);
  if (!plot || !crop || state.phase !== 'playing') return false;
  if (plot.crop || plot.weed || plot.withered) return false;
  if ((state.seeds[crop.id] ?? 0) <= 0) {
    addLog(state, `No ${crop.name} seeds left — buy more in the Seed Shop.`);
    return false;
  }
  state.seeds[crop.id] -= 1;
  plot.crop = crop.id;
  plot.growth = 0;
  plot.dryDays = 0;
  plot.pest = false;
  state.lastEvent = { kind: 'plant', plot: index };
  return true;
}

export function waterPlot(state, index) {
  const plot = plotAt(state, index);
  if (!plot || state.phase !== 'playing') return false;
  if (plot.moisture >= 100) return false;
  plot.moisture = 100;
  state.lastEvent = { kind: 'water', plot: index };
  return true;
}

export function harvestPlot(state, index) {
  const plot = plotAt(state, index);
  if (!plot || !isMature(plot) || state.phase !== 'playing') return false;
  const crop = cropById(plot.crop);
  state.basket[crop.id] = (state.basket[crop.id] ?? 0) + 1;
  state.harvested += 1;
  plot.crop = null;
  plot.growth = 0;
  plot.pest = false;
  plot.moisture = Math.max(20, plot.moisture - 10);
  state.lastEvent = { kind: 'harvest', plot: index };
  addLog(state, `Harvested a ${crop.name}! Sell it from the basket.`);
  return true;
}

export function shovelPlot(state, index) {
  const plot = plotAt(state, index);
  if (!plot || state.phase !== 'playing') return false;
  if (plot.withered) {
    plot.withered = false;
    plot.crop = null;
    plot.growth = 0;
    state.lastEvent = { kind: 'clear', plot: index };
    addLog(state, 'Cleared a withered plant.');
    return true;
  }
  if (plot.weed) {
    plot.weed = false;
    state.weedsCleared += 1;
    state.lastEvent = { kind: 'clear', plot: index };
    return true;
  }
  if (plot.pest) {
    plot.pest = false;
    state.pestsRemoved += 1;
    state.lastEvent = { kind: 'clear', plot: index };
    addLog(state, 'Shooed the aphids away!');
    return true;
  }
  return false;
}

// One click on a plot does whatever the current tool does.
export function useToolOn(state, index) {
  if (state.tool === 'water') return waterPlot(state, index);
  if (state.tool === 'harvest') return harvestPlot(state, index);
  if (state.tool === 'shovel') return shovelPlot(state, index);
  return plantSeed(state, index);
}

export function sellBasket(state) {
  if (state.phase !== 'playing') return 0;
  const total = basketTotal(state);
  if (total <= 0) {
    addLog(state, 'Your basket is empty — harvest something first.');
    return 0;
  }
  state.soldCount += basketCount(state);
  state.coins += total;
  state.earned += total;
  state.basket = {};
  state.lastEvent = { kind: 'sell' };
  addLog(state, `Sold the harvest for ${total} coins!`);
  return total;
}

// --- the day cycle ---

export function endDay(state) {
  if (state.phase !== 'playing') return;
  const rng = seededRandom(state.day * 7919 + 13);
  const rate = growthRate(state.day);
  const season = seasonOf(state.day);

  for (const plot of state.plots) {
    // A crop only grows on a day its soil was watered.
    if (plot.crop && !plot.withered) {
      if (plot.moisture > 0) {
        plot.growth += rate;
        if (plot.pest) plot.growth -= rate * 0.5; // aphids steal half the day
      } else {
        plot.dryDays += 1;
        if (plot.dryDays >= 2) {
          plot.withered = true;
          addLog(state, 'A thirsty plant withered. Shovel it out!');
        }
      }
    }
    // Soil dries out overnight; wet soil carries into the next day.
    plot.moisture = Math.max(0, plot.moisture - 40);
    if (plot.crop) plot.dryDays = plot.moisture > 0 ? 0 : plot.dryDays;
  }

  // Weeds creep onto empty plots, and aphids find a crop or two.
  const empty = state.plots.map((p, i) => ({ p, i })).filter(({ p }) => !p.crop && !p.weed);
  const weedCount = 1 + Math.floor(rng() * 2);
  for (let n = 0; n < weedCount && empty.length > 0; n++) {
    const pick = empty.splice(Math.floor(rng() * empty.length), 1)[0];
    pick.p.weed = true;
  }
  const cropped = state.plots.map((p, i) => ({ p, i })).filter(({ p }) => p.crop && !p.withered && !p.pest);
  if (cropped.length > 0 && rng() < 0.55) {
    const pick = cropped[Math.floor(rng() * cropped.length)];
    pick.p.pest = true;
    addLog(state, 'Aphids appeared on a crop! Shovel them off.');
  }

  state.day += 1;
  if (state.day > TOTAL_DAYS) {
    state.phase = state.coins >= GOAL_COINS ? 'won' : 'lost';
    state.lastEvent = { kind: state.phase };
    addLog(state, state.phase === 'won'
      ? `Season complete — ${state.coins} coins! The garden thrives.`
      : `Season over with ${state.coins} coins. The ${GOAL_COINS}-coin goal was missed.`);
    return;
  }
  const nextSeason = seasonOf(state.day);
  if (nextSeason.id !== season.id) {
    addLog(state, `${nextSeason.name} arrives! ${seasonalTip(nextSeason.id)}`);
  } else {
    addLog(state, `Day ${state.day} begins. Water anything thirsty.`);
  }
  state.lastEvent = { kind: 'day' };

  // Broke with nothing to sell and nothing growing: the season ends early.
  const hasCrop = state.plots.some((p) => p.crop);
  const hasSeed = Object.values(state.seeds).some((n) => n > 0);
  const cheapest = Math.min(...CROPS.map((c) => c.seedCost));
  if (state.coins < cheapest && !hasCrop && !hasSeed && basketCount(state) === 0) {
    state.phase = 'lost';
    state.lastEvent = { kind: 'lost' };
    addLog(state, 'Out of coins, seeds and crops — the garden is lost.');
  }
}

function seasonalTip(seasonId) {
  if (seasonId === 'summer') return 'Tomatoes and carrots pay double now.';
  if (seasonId === 'autumn') return 'Moonberries and pumpkins pay double now.';
  if (seasonId === 'winter') return 'Growth is slow in the cold — harvest what you can.';
  return 'Sunpetals pay double now.';
}

export function goalProgress(state) {
  return Math.max(0, Math.min(1, state.coins / GOAL_COINS));
}
