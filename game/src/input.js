// Keyboard and touch input for Gobble Dash. The game never reads keys
// directly: this module turns presses into named actions (jump, slide,
// pause, mute, restart) and hands the world a queue to consume.

import { KEYS } from './config.js';

export function createInput(canvas) {
  const queue = [];
  const held = new Set();
  const listeners = [];

  function push(action) {
    queue.push(action);
  }

  function onKeyDown(event) {
    if (KEYS.jump.includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) push('jump');
    } else if (KEYS.slide.includes(event.code)) {
      event.preventDefault();
      if (!event.repeat) push('slide');
    } else if (KEYS.pause.includes(event.code)) {
      if (!event.repeat) push('pause');
    } else if (KEYS.mute.includes(event.code)) {
      if (!event.repeat) push('mute');
    } else if (KEYS.restart.includes(event.code)) {
      if (!event.repeat) push('restart');
    }
    held.add(event.code);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  // Touch: the left half of the screen slides, the right half jumps,
  // so a phone player never has to hunt for a tiny button.
  function onTouchStart(event) {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    for (const touch of event.changedTouches) {
      const x = touch.clientX - rect.left;
      push(x < rect.width / 2 ? 'slide' : 'jump');
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  listeners.push(
    () => window.removeEventListener('keydown', onKeyDown),
    () => window.removeEventListener('keyup', onKeyUp),
    () => canvas.removeEventListener('touchstart', onTouchStart),
  );

  return {
    // Drain every action queued since the last frame, in order.
    drain() {
      return queue.splice(0, queue.length);
    },
    isHeld(code) {
      return held.has(code);
    },
    destroy() {
      for (const off of listeners) off();
    },
  };
}
