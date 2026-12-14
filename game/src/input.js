// Pointer and keyboard input for Ember Isles Tactics. This module only
// translates raw events into board tiles and named commands; the battle
// controller in main.js decides what each one means.

import { BOARD } from './config.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = Math.floor(((event.clientX - rect.left) * scaleX) / BOARD.tile);
  const y = Math.floor(((event.clientY - rect.top) * scaleY) / BOARD.tile);
  if (x < 0 || y < 0 || x >= BOARD.cols || y >= BOARD.rows) return null;
  return { x, y };
}

export function attachInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (event) => {
    const tile = tileFromEvent(canvas, event);
    handlers.onHover(tile);
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => {
    const tile = tileFromEvent(canvas, event);
    if (tile) handlers.onTile(tile);
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCommand('cancel');
  });
  window.addEventListener('keydown', (event) => {
    const keyName = event.key.toLowerCase();
    const moves = {
      arrowup: [0, -1], w: [0, -1],
      arrowdown: [0, 1], s: [0, 1],
      arrowleft: [-1, 0], a: [-1, 0],
      arrowright: [1, 0], d: [1, 0],
    };
    if (moves[keyName]) {
      event.preventDefault();
      handlers.onCursorMove(moves[keyName][0], moves[keyName][1]);
    } else if (keyName === 'enter' || keyName === ' ') {
      event.preventDefault();
      handlers.onCommand('confirm');
    } else if (keyName === 'escape') {
      handlers.onCommand('cancel');
    } else if (keyName === 'e' || keyName === '.') {
      handlers.onCommand('wait');
    } else if (keyName === 'tab') {
      event.preventDefault();
      handlers.onCommand('focus');
    } else if (keyName === 'h') {
      handlers.onCommand('help');
    } else if (keyName === 'm') {
      handlers.onCommand('mute');
    }
  });
}
