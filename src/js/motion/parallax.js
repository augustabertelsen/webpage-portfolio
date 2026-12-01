// --------------------------------------------------------------
// PARALLAX: move elements with scroll and/or the cursor, via HTML attributes:
//
//   data-parallax="0.2"   moves with scroll. 0 = normal, 0.2 = drifts slower,
//                          -0.2 = moves against the scroll.
//   data-pointer="15"     shifts up to 15px toward the cursor (negative = away).
//
// Uses the CSS `translate` property so it never fights with layout or
// with reveal animations (which use `transform`).
// --------------------------------------------------------------

import { onFrame } from './loop.js';

export function initParallax() {
  const items = [...document.querySelectorAll('[data-parallax], [data-pointer]')].map((el) => ({
    el,
    scroll: parseFloat(el.dataset.parallax) || 0,
    pointer: parseFloat(el.dataset.pointer) || 0,
  }));
  if (!items.length) return;

  onFrame((s) => {
    for (const item of items) {
      const x = item.pointer * s.pointerX;
      const y = -item.scroll * s.scrollY + item.pointer * s.pointerY;
      item.el.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
    }
  });
}
