// Unified mouse and keyboard controller mapping clicks, holds, and hotkeys onto game actions.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';

export function bindInputController(canvas, game) {
  let pointerDown = false;
  let spaceDown = false;

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / Math.max(1, rect.width);
    const scaleY = CANVAS_HEIGHT / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    game.audio.unlock();
    const pt = toCanvasCoords(event);

    // Check UI buttons first so HUD/overlay buttons never accidentally trigger casts
    if (game.handleCanvasClick(pt.x, pt.y)) {
      return;
    }

    pointerDown = true;
    game.handlePrimaryDown(pt.x, pt.y);
  }

  function onPointerUp() {
    if (!pointerDown) return;
    pointerDown = false;
    if (!spaceDown) {
      game.handlePrimaryUp();
    }
  }

  function onPointerMove(event) {
    const pt = toCanvasCoords(event);
    const hit = game.findButtonAt(pt.x, pt.y);
    canvas.style.cursor = hit ? 'pointer' : 'crosshair';
  }

  function onKeyDown(event) {
    const key = event.key;
    if (key === ' ' || key === 'Spacebar') {
      event.preventDefault();
      if (event.repeat) return;
      game.audio.unlock();
      spaceDown = true;
      game.handlePrimaryDown();
      return;
    }

    const lower = key.toLowerCase();
    if (lower === '1') {
      game.selectZone('shallows');
    } else if (lower === '2') {
      game.selectZone('reeds');
    } else if (lower === '3') {
      game.selectZone('deep');
    } else if (lower === 'b') {
      game.toggleOverlay('shop');
    } else if (lower === 'l') {
      game.toggleOverlay('log');
    } else if (lower === 'x') {
      if (game.state.screen === 'shop' || game.state.screen === 'log') {
        game.togglePause();
      }
    } else if (lower === 'p' || key === 'Escape') {
      game.togglePause();
    } else if (lower === 'm') {
      game.toggleMute();
    } else if (lower === 'r') {
      pointerDown = false;
      spaceDown = false;
      game.restartNewDay();
    }
  }

  function onKeyUp(event) {
    if (event.key === ' ' || event.key === 'Spacebar') {
      event.preventDefault();
      if (!spaceDown) return;
      spaceDown = false;
      if (!pointerDown) {
        game.handlePrimaryUp();
      }
    }
  }

  function onBlur() {
    if (pointerDown || spaceDown) {
      pointerDown = false;
      spaceDown = false;
      game.handlePrimaryUp();
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    destroy() {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
