// Bloom Garden — screenshot presets.
// `?shot=cover|planting|harvest|autumn` stages a real, playable game state
// (mixed growth stages, a watering can in hand, a full basket, late season)
// so the screenshots show the game at its best. No preset changes the rules:
// every plot is an ordinary plot and the game plays on from there.

import { cropById } from './crops.js';

function setPlot(state, index, cropId, growth, moisture) {
  const plot = state.plots[index];
  plot.crop = cropId;
  plot.growth = growth;
  plot.moisture = moisture;
  plot.weed = false;
  plot.withered = false;
  plot.pest = false;
  plot.dryDays = 0;
}

function growDaysOf(cropId) {
  return cropById(cropId).growDays;
}

export function applyShotPreset(state, name) {
  state.phase = 'playing';
  state.log = [];
  if (name === 'planting') {
    // Day 2: fresh sprouts, a couple of seeds just planted, can in hand.
    state.day = 2;
    state.coins = 34;
    state.seeds = { sunpetal: 4, starcarrot: 2, moonberry: 1, tomato: 0, pumpkin: 0 };
    state.basket = {};
    setPlot(state, 0, 'sunpetal', 1, 90);
    setPlot(state, 1, 'sunpetal', 1, 90);
    setPlot(state, 2, 'starcarrot', 0.5, 80);
    setPlot(state, 6, 'sunpetal', 1.2, 70);
    setPlot(state, 7, 'starcarrot', 1, 85);
    setPlot(state, 12, 'sunpetal', 0.4, 60);
    state.plots[4].weed = true;
    state.tool = 'sunpetal';
    state.selectedCrop = 'sunpetal';
    state.log.unshift('Day 2 — sprouts are up! Keep watering every morning.');
    return;
  }
  if (name === 'harvest') {
    // Day 9, summer: ripe crops glowing, basket already half full.
    state.day = 9;
    state.coins = 186;
    state.seeds = { sunpetal: 3, starcarrot: 2, moonberry: 2, tomato: 1, pumpkin: 1 };
    state.basket = { sunpetal: 4, starcarrot: 3, tomato: 2 };
    setPlot(state, 0, 'tomato', growDaysOf('tomato'), 60);
    setPlot(state, 1, 'tomato', growDaysOf('tomato'), 60);
    setPlot(state, 2, 'starcarrot', growDaysOf('starcarrot'), 55);
    setPlot(state, 3, 'moonberry', 3, 70);
    setPlot(state, 6, 'sunpetal', growDaysOf('sunpetal'), 40);
    setPlot(state, 7, 'sunpetal', growDaysOf('sunpetal'), 40);
    setPlot(state, 8, 'starcarrot', growDaysOf('starcarrot'), 50);
    setPlot(state, 12, 'tomato', 2.5, 65);
    setPlot(state, 13, 'pumpkin', 4, 75);
    state.plots[5].weed = true;
    state.plots[3].pest = true;
    state.tool = 'harvest';
    state.log.unshift('Summer bounty! Ripe crops glow gold — pick them with the glove.');
    return;
  }
  if (name === 'autumn') {
    // Day 17, autumn: pumpkins and moonberries, golden light, goal in reach.
    state.day = 17;
    state.coins = 512;
    state.seeds = { sunpetal: 2, starcarrot: 1, moonberry: 3, tomato: 1, pumpkin: 2 };
    state.basket = { moonberry: 3, pumpkin: 1 };
    setPlot(state, 0, 'pumpkin', growDaysOf('pumpkin'), 70);
    setPlot(state, 1, 'pumpkin', 5, 65);
    setPlot(state, 2, 'moonberry', growDaysOf('moonberry'), 60);
    setPlot(state, 3, 'moonberry', growDaysOf('moonberry'), 60);
    setPlot(state, 6, 'pumpkin', 3, 80);
    setPlot(state, 7, 'moonberry', 2.5, 55);
    setPlot(state, 8, 'sunpetal', growDaysOf('sunpetal'), 45);
    setPlot(state, 12, 'tomato', growDaysOf('tomato'), 50);
    setPlot(state, 13, 'pumpkin', growDaysOf('pumpkin'), 70);
    setPlot(state, 14, 'starcarrot', growDaysOf('starcarrot'), 40);
    state.plots[18].crop = 'sunpetal';
    state.plots[18].growth = 1;
    state.plots[18].moisture = 20;
    state.plots[18].withered = true;
    state.tool = 'water';
    state.log.unshift('Autumn gold! Pumpkins and moonberries pay double now.');
    return;
  }
  // Default: the cover. Day 6, late spring: beds at every growth stage,
  // watering can in hand, seeds and harvest on screen, calendar visible.
  state.day = 6;
  state.coins = 128;
  state.seeds = { sunpetal: 5, starcarrot: 3, moonberry: 2, tomato: 1, pumpkin: 1 };
  state.basket = { sunpetal: 2, starcarrot: 1 };
  setPlot(state, 0, 'sunpetal', growDaysOf('sunpetal'), 55);
  setPlot(state, 1, 'sunpetal', 1, 80);
  setPlot(state, 2, 'starcarrot', 0.8, 90);
  setPlot(state, 3, 'moonberry', 1.5, 75);
  setPlot(state, 6, 'sunpetal', growDaysOf('sunpetal'), 45);
  setPlot(state, 7, 'starcarrot', growDaysOf('starcarrot'), 50);
  setPlot(state, 8, 'tomato', 2.5, 70);
  setPlot(state, 9, 'moonberry', 3.2, 60);
  setPlot(state, 12, 'sunpetal', 0.5, 85);
  setPlot(state, 13, 'pumpkin', 2, 80);
  setPlot(state, 14, 'starcarrot', 1.8, 65);
  setPlot(state, 18, 'tomato', growDaysOf('tomato'), 55);
  state.plots[5].weed = true;
  state.plots[9].pest = true;
  state.tool = 'water';
  state.log.unshift('Late spring — beds at every stage. Water the thirsty ones!');
}
