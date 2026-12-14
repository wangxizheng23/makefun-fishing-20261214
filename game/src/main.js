// Browser bootstrap: initializes canvas, URL seed/shot parameters, audio, input, and animation loop.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { normalizeSeed } from './random.js';
import { createAudioEngine } from './audio.js';
import { createGame } from './game.js';
import { bindInputController } from './input.js';
import { applyShotScene } from './shots.js';

function boot() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) return;

  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const params = new URLSearchParams(window.location.search);
  const seed = normalizeSeed(params.get('seed') || '1');
  const shot = params.get('shot');

  const audio = createAudioEngine();
  const game = createGame({ seed, audio });
  bindInputController(canvas, game);

  // Expose handle for debugging or automated capture verification
  window.__gildedTide = game;

  if (shot && applyShotScene(game, shot)) {
    // Render deterministic staged screenshot immediately and keep subtle visual polish
    game.render(ctx);
    return;
  }

  let lastTime = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    game.step(dt);
    game.render(ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot);
} else {
  boot();
}
