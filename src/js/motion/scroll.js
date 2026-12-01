// --------------------------------------------------------------
// SCROLL: tracks scroll position, exposes it to CSS + other effects.
// CSS vars on <html>: --scroll-y (px), --scroll-progress (0..1)
// --------------------------------------------------------------

import { onFrame, state } from './loop.js';

const root = document.documentElement;

export function initScroll() {
  const measure = () => {
    state.viewportH = window.innerHeight;
  };
  window.addEventListener('resize', measure, { passive: true });

  let lastY = -1;
  onFrame(() => {
    const y = window.scrollY;
    if (y === lastY) return; // nothing changed -> do nothing
    lastY = y;
    const max = Math.max(1, root.scrollHeight - state.viewportH);
    state.scrollY = y;
    state.scrollProgress = Math.min(1, Math.max(0, y / max));
    root.style.setProperty('--scroll-y', `${y}px`);
    root.style.setProperty('--scroll-progress', state.scrollProgress.toFixed(4));
  });
}
