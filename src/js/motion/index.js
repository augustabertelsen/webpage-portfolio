// --------------------------------------------------------------
// MOTION: starts the whole motion system.
// Right now only the three isometrics on the landscape page use it
// (data-reveal), but the engine is running and ready for more.
// See docs/05-motion.md for how to add effects.
// --------------------------------------------------------------

import { startLoop } from './loop.js';
import { initScroll } from './scroll.js';
import { initPointer } from './pointer.js';
import { initParallax } from './parallax.js';
import { initReveal } from './reveal.js';
import { initSpotZoom } from './spot-zoom.js';

export function initMotion({ enabled = true, pointerSmoothing } = {}) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!enabled || reducedMotion) return;

  initScroll();
  initPointer({ smoothing: pointerSmoothing });
  initParallax();
  initReveal();
  initSpotZoom();

  // Future modules plug in here, e.g.:
  // initBackground();   // moving/animated .site-bg
  // initCursor();       // custom cursor

  document.documentElement.classList.add('motion-ready');
  startLoop();
}
