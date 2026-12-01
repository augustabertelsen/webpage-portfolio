// --------------------------------------------------------------
// MAIN: the starting point of the site.
// Every HTML page loads this one file (see the <script> tag in the HTML).
// It works like a `main()` method in Java: it imports all the other parts
// and starts them, one after the other.
// --------------------------------------------------------------

// Fonts. They're installed locally with npm, so the site doesn't need Google Fonts.
// Importing a .css file here just makes Vite add it to the page.
// All text uses Lilex: Light (300), Regular (400) and Bold (700, used for the
// active menu item and labels).
import '@fontsource/lilex/300.css';
import '@fontsource/lilex/400.css';
import '@fontsource/lilex/700.css';
// Not in use right now. They're still installed, so I can switch them back on
// by removing the // in front:
// import '@fontsource/iosevka-charon-mono/400.css';
// import '@fontsource/iosevka-charon-mono/700.css';
// import '@fontsource/inter/400.css';
// import '@fontsource/inter/700.css';

// All my stylesheets (main.css imports all the others in the right order)
import './styles/main.css';

// The other parts of the site. `import { x } from './file.js'` is like
// `from file import x` in Python. Only things marked `export` in the other
// file can be imported.
import { config } from './config.js';
import { renderHeader } from './js/header.js';
import { fillContent } from './js/content.js';
import { initGridOverlay, toggleGrid } from './js/grid-overlay.js';
import { initFilters, setFilter } from './js/filters/index.js';
import { initMotion } from './js/motion/index.js';
import { initBackground } from './js/background/index.js';
import { initPageTransitions } from './js/page-transitions.js';
import { applyImageLook } from './js/image-look.js';
import { startImageCycle } from './js/image-cycle.js';
import { initJustify } from './js/justify.js';

// Start everything. The order matters: the menu has to exist before
// fillContent() can put text into it.
renderHeader();                      // 1. build the menu at the top
fillContent();                       // 2. put the text, links and images into the page
initGridOverlay();                   // 3. the Figma grid I can show with G
initFilters(config.filters.preset);  // 4. the image filter (does nothing when set to 'none')
applyImageLook(config.images);       //    and my image look + zoom amounts (config.js, images)
startImageCycle(config.images);      //    and boxes that switch between several images
initJustify();                       //    even justified body text (bio, descriptions)
initMotion(config.motion);           // 5. scroll, cursor and fade-in effects
const background = initBackground(); // 6. the page background (the stripes on every page)
initPageTransitions();               // 7. switching pages with a slide, without reloading

// Only while I'm working on the site (`npm run dev`), never on the published site.
// `import.meta.env.DEV` is true in dev and false in the finished build, so this
// whole block is left out when I run `npm run build`.
if (import.meta.env.DEV) {
  // Makes a few functions available in the browser console, for example:
  //   portfolio.setFilter('duotone')   or   portfolio.toggleGrid()
  // `{ ...window.portfolio, ... }` copies what's already there and adds to it.
  window.portfolio = { ...window.portfolio, setFilter, toggleGrid, config };

  // My design panel (press B). It's loaded with import() only in dev,
  // so it never ends up on the published site.
  import('./js/background/tuner.js').then(({ initTuner }) => initTuner(background));
}
