// Bloom Garden — mouse and keyboard input.
// Translates pointer clicks on the garden canvas into plot actions and maps
// the keyboard shortcuts to tools and commands. It never touches the DOM
// panels; main.js owns those and passes its callbacks in here.

import { CANVAS_W, CANVAS_H, plotAtPoint } from './render.js';
import { CROPS } from './crops.js';

function canvasPoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS_W,
    y: ((clientY - rect.top) / rect.height) * CANVAS_H,
  };
}

export function attachInput(canvas, state, hooks) {
  let hoverPlot = -1;

  canvas.addEventListener('pointermove', (event) => {
    const p = canvasPoint(canvas, event.clientX, event.clientY);
    hoverPlot = plotAtPoint(p.x, p.y);
    hooks.onHover(hoverPlot, p);
  });
  canvas.addEventListener('pointerleave', () => {
    hoverPlot = -1;
    hooks.onHover(-1, null);
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (state.phase !== 'playing') return;
    const p = canvasPoint(canvas, event.clientX, event.clientY);
    const index = plotAtPoint(p.x, p.y);
    if (index >= 0) hooks.onPlotClick(index);
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    // 1-5 pick a seed packet, 6-8 pick a tool.
    const seedIndex = ['1', '2', '3', '4', '5'].indexOf(key);
    if (seedIndex >= 0 && CROPS[seedIndex]) {
      hooks.onSelectSeed(CROPS[seedIndex].id);
      return;
    }
    if (key === '6' || key === 'w') { hooks.onSelectTool('water'); return; }
    if (key === '7' || key === 'h') { hooks.onSelectTool('harvest'); return; }
    if (key === '8' || key === 'x') { hooks.onSelectTool('shovel'); return; }
    if (key === ' ') { event.preventDefault(); hooks.onEndDay(); return; }
    if (key === 's') { hooks.onSell(); return; }
    if (key === 'm') { hooks.onToggleMute(); return; }
    if (key === 'r') { hooks.onRestart(); }
  });

  return { getHover: () => hoverPlot };
}
