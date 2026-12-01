// --------------------------------------------------------------
// BACKGROUND: puts the right background into <div class="site-bg"> on each page.
//
// It looks up this page's settings in src/config.js (backgrounds.home for the
// frontpage, and so on). The `type` setting says which kind of background it is:
//   'stripes'  the stripes image over the whole page, reacting to the cursor (stripes.js)
//   'ripples'  the line drawing with water ripples (ripples.js, saved, not in use)
// The images come from src/assets/backgrounds/ (made with my scripts in scripts/).
//
// It returns what my design panel needs for its background tab, or null if
// this page has no background.
// --------------------------------------------------------------

import { config } from '../../config.js';
import { imageUrls } from './images.js';
import { initStripes, STRIPES_TUNER } from './stripes.js';
import { initRipples, RIPPLES_TUNER } from './ripples.js';
import { initLineLayer } from './line-layer.js';

// The kinds of background I have. Each one has a start function and the list
// of sliders it shows in the design panel. A new kind gets added here.
const TYPES = {
  stripes: { init: initStripes, tuner: STRIPES_TUNER },
  ripples: { init: initRipples, tuner: RIPPLES_TUNER },
};

export function initBackground() {
  const page = document.body.dataset.page;
  const s = config.backgrounds?.[page]; // the tuning panel edits this object live
  const host = document.querySelector('.site-bg');
  if (!s || !host) return null;

  const type = TYPES[s.type];
  if (!type) {
    console.warn(`[background] unknown type "${s.type}". Options: ${Object.keys(TYPES).join(', ')}`);
    return null;
  }
  const url = imageUrls[s.image];
  if (!url) {
    console.warn(`[background] image "${s.image}" not found in src/assets/backgrounds/`);
    return null;
  }

  let bg = null;
  try {
    bg = type.init(host, s, url, { interactive: config.motion.enabled });
  } catch (err) {
    console.warn('[background] could not start (WebGL problem?)', err);
  }

  // The line layer goes on top of the background (config.js, lineLayer).
  initLineLayer(host, config.lineLayer);

  if (!bg) return null;
  if (import.meta.env.DEV) window.portfolio = { ...window.portfolio, background: bg }; // console: portfolio.background.layout()
  // what the B panel needs for its background tab (main.js opens the panel)
  return { settings: s, schema: type.tuner, onChange: () => bg.redraw() };
}
