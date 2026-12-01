// --------------------------------------------------------------
// POINTER: tracks the cursor, smoothed so movement feels soft.
// CSS vars on <html>: --pointer-x, --pointer-y  (-1 -> 1, 0 = screen center)
// --------------------------------------------------------------

import { onFrame, state } from './loop.js';

const root = document.documentElement;

export function initPointer({ smoothing = 0.08 } = {}) {
  let targetX = 0;
  let targetY = 0;

  window.addEventListener(
    'pointermove',
    (e) => {
      targetX = (e.clientX / window.innerWidth) * 2 - 1;
      targetY = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  onFrame(() => {
    const dx = targetX - state.pointerX;
    const dy = targetY - state.pointerY;
    if (Math.abs(dx) < 0.0005 && Math.abs(dy) < 0.0005) return;
    // ease toward the real cursor position (linear interpolation)
    state.pointerX += dx * smoothing;
    state.pointerY += dy * smoothing;
    root.style.setProperty('--pointer-x', state.pointerX.toFixed(4));
    root.style.setProperty('--pointer-y', state.pointerY.toFixed(4));
  });
}
