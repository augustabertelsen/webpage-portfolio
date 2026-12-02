// --------------------------------------------------------------
// STRIPES BACKGROUND: the stripes image over the whole length of the page.
// The settings are in src/config.js, under backgrounds.home.
//
// This file is the "manager". It:
//   - makes a <canvas> as big as the whole page (so it scrolls with the content)
//   - works out where the grid gaps are, so the lines can be placed in them
//   - listens to the cursor and asks for a redraw when it moves
// The actual drawing (every pixel) happens on the graphics card, in
// stripes-renderer.js.
//
// The cursor effect, on a soft gradient around the cursor:
//   - the whole picture changes opacity (opacityFar to opacityNear)
//   - the circles blur a little, so their shading gets wider and softer
//   - the lines get wider and stronger, and the orange ones grow longer
//
// To keep it fast, a cursor move only redraws the area around the old and the
// new cursor position. That's why it can follow the cursor in the very next frame.
// --------------------------------------------------------------

import { createStripesRenderer, MAX_ANCHORS } from './stripes-renderer.js';
import { imageUrls } from './images.js';
import { config } from '../../config.js';

// vertical-line positions found by scripts/make_shape_png.py, per layers image
const lineFiles = Object.fromEntries(
  Object.entries(import.meta.glob('../../assets/backgrounds/*.lines.json', { eager: true, import: 'default' }))
    .map(([path, data]) => [path.split('/').pop().replace('.lines.json', '.png'), data.lines]),
);

export const STRIPES_TUNER = [
  ['Cursor effect: whole picture'],
  ['opacityNear', 'opacity at cursor', 0, 1, 0.01],
  ['opacityFar', 'opacity far away', 0, 1, 0.01],
  ['cursorRadius', 'reach (px, fades to 0 here)', 50, 1200, 5],
  ['cursorFalloff', 'gradient shape (1 = even)', 0.3, 3, 0.05],
  ['Cursor effect: circles'],
  ['circleBlurNear', 'blur at cursor', 0, 1, 0.01],
  ['circleBlurFar', 'blur far away', 0, 1, 0.01],
  ['circleStrength', 'circle strength', 0, 1.5, 0.01],
  ['Cursor effect: lines'],
  ['lineStrengthNear', 'strength at cursor', 0, 2, 0.01],
  ['lineStrengthFar', 'strength far away', 0, 2, 0.01],
  ['lineWidthNear', 'widen at cursor', 0, 1, 0.01],
  ['lineWidthFar', 'widen far away', 0, 1, 0.01],
  ['Cursor effect: orange lines get longer (outward from circles)'],
  ['lineLengthNear', 'length at cursor (px)', 0, 600, 5],
  ['lineLengthFar', 'length far away (px)', 0, 600, 5],
  ['lineLengthFade', 'fade toward tip', 0, 1, 0.01],
  ['Softness'],
  ['hardness', 'hardness (0 = soft)', 0, 1, 0.01],
  ['hexSoftness', 'hexagon softness', 0, 0.3, 0.005],
  ['Background'],
  ['#color', 'backgroundColor', 'color'],
  ['backgroundOpacity', 'opacity', 0, 1, 0.01],
  ['Shapes (circles, lines + their gradients)'],
  ['#colors', 'shapeColors'],
  ['shapeOpacity', 'opacity', 0, 1, 0.01],
  ['shapeLow', 'shape low', 0, 1, 0.01],
  ['shapeHigh', 'shape high', 0, 1, 0.01],
  ['shapeCurve', 'shape curve', 0.2, 3, 0.01],
  ['Hexagon grid'],
  ['#color', 'hexColor', 'color'],
  ['hexOpacity', 'opacity', 0, 1, 0.005],
  ['#select', 'hexBlend', 'blend', ['multiply', 'normal']],
  ['hexSize', 'cell size (px)', 3, 40, 0.5],
  ['hexLine', 'border width', 0, 0.4, 0.005],
  ['hexGlow', 'cell glow', 0, 1, 0.01],
  ['grain', 'grain', 0, 1, 0.01],
  ['grainSize', 'grain size', 0.5, 4, 0.1],
  ['Placement'],
  ['#toggle', 'flipY', 'upside down'],
  ['#toggle', 'mirror', 'mirror left/right'],
  ['#toggle', 'snapToGrid', 'lines -> grid gaps'],
  ['#select', 'snapTo', 'snap to', ['gutters', 'gutters+edges']],
  ['snapStrength', 'snap strength', 0, 1, 0.01],
  ['zoom', 'zoom', 0.5, 3, 0.01],
  ['positionX', 'position x', 0, 1, 0.01],
  ['positionY', 'position y', 0, 1, 0.01],
  ['imageHeight', 'image height (px)', 600, 4000, 10],
];

// The settings a background area (backgroundAreas in config.js) can have its
// own value for. Everything else (cursor reach, blur, line width and length,
// placement) always comes from the main background, so the area moves with it.
export const AREA_KEYS = [
  'opacityNear', 'opacityFar', 'circleStrength', 'lineStrengthNear', 'lineStrengthFar', 'hardness',
  'backgroundColor', 'backgroundOpacity', 'shapeColors', 'shapeOpacity', 'shapeLow', 'shapeHigh', 'shapeCurve',
  'hexColor', 'hexOpacity', 'hexBlend', 'hexSoftness', 'hexLine', 'hexGlow', 'grain', 'grainSize',
];

// The B panel rows for an area's tab: an on/off switch, then the same rows as
// the background tab, but only the ones in AREA_KEYS (and the headings).
export const AREA_TUNER = [
  ['#toggle', 'enabled', 'area on'],
  ['Blending into the main background'],
  ['areaOpacity', 'area opacity (0 = main only)', 0, 1, 0.01],
  ['edgeFade', 'soft edges (px)', 0, 500, 1],
  ['edgeCurve', 'edge curve (1 = even)', 0.3, 3, 0.05],
  ['fadeDuration', 'fade in/out when switching pages (ms)', 0, 4000, 50],
  ...STRIPES_TUNER.filter((row, i, all) => {
    const key = row[0].startsWith('#') ? row[1] : row[0];
    if (row.length === 1) {
      // keep a heading only if at least one row under it is kept
      const next = all.slice(i + 1);
      const end = next.findIndex((r) => r.length === 1);
      return next.slice(0, end === -1 ? undefined : end)
        .some((r) => AREA_KEYS.includes(r[0].startsWith('#') ? r[1] : r[0]));
    }
    return AREA_KEYS.includes(key);
  }),
];

/**
 * Reads the grid numbers from tokens.css (the same ones the layout uses),
 * and where the 1280px page sits in the window (it's centered, so on a wide
 * screen there's space on the left).
 */
function readGrid() {
  const css = getComputedStyle(document.documentElement);
  const num = (name) => parseFloat(css.getPropertyValue(name));
  const page = document.querySelector('.page');
  return {
    left: page ? page.getBoundingClientRect().left + window.scrollX : 0,
    width: num('--page-w'),
    margin: num('--margin'),
    colW: num('--col-w'),
    gutter: num('--gutter'),
    cols: num('--cols'),
  };
}

/**
 * The middle of every gap between the grid columns, in px from the left of the page.
 * With 8 columns there are 7 gaps. With 'gutters+edges' the two outer margins are added.
 * Example: margin 30 + one column 142 + half a gap 6 = 178px for the first gap.
 */
function gapCenters(grid, mode) {
  const step = grid.colW + grid.gutter;
  const xs = [];
  for (let k = 1; k < grid.cols; k++) xs.push(grid.left + grid.margin + k * step - grid.gutter / 2);
  if (mode === 'gutters+edges') {
    xs.unshift(grid.left + grid.margin / 2);
    xs.push(grid.left + grid.width - grid.margin / 2);
  }
  return xs;
}

/**
 * Works out which part of the image each point on the page shows.
 *
 * Image positions go from 0 (left/top of the image) to 1 (right/bottom).
 *   anchors: a list of [page x, image x] pairs. Between two pairs the image is
 *            stretched evenly. Normally it's just the two edges of the page, but
 *            with snapToGrid there's a pair for every grid gap, which is how the
 *            lines end up exactly in the gaps.
 *   ay, by:  for up/down it's a straight line: image y = page y * ay + by
 */
function computeLayout(s, W, H, img, grid, lines) {
  let ax, bx, ay, by;
  if (s.fit === 'cover') {
    const scale = Math.max(W / img[0], H / img[1]) * s.zoom;
    const sw = img[0] * scale;
    const sh = img[1] * scale;
    ax = 1 / sw; bx = -((W - sw) * s.positionX) / sw;
    ay = 1 / sh; by = -((H - sh) * s.positionY) / sh;
  } else { // fill: stretch over the whole page
    // Up/down, the image is stretched over imageHeight px (if set) instead of the
    // page's own height. That way a short page shows the top part of the image at
    // the same size as on the frontpage, instead of the whole image squashed.
    const imageH = s.imageHeight || H;
    ax = 1 / (W * s.zoom); bx = s.positionX - s.positionX / s.zoom;
    ay = 1 / (imageH * s.zoom); by = s.positionY - s.positionY / s.zoom;
  }
  const base = (px) => px * ax + bx;
  const anchors = [[0, base(0)]];

  if (s.snapToGrid && lines?.length) {
    // The N most prominent lines (N = number of gaps), left to right -> gap 1, gap 2, ...
    // So every strong line sits in a gap; the faint lines in between just follow along.
    // Chosen lines must be at least half a column apart, otherwise two neighbouring
    // fine lines would get stretched across a whole column.
    const gaps = gapCenters(grid, s.snapTo).filter((x) => x > 0 && x < W).slice(0, MAX_ANCHORS - 2);
    const minApart = 0.5 * (grid.colW + grid.gutter) * ax;
    const strongest = [];
    for (const l of [...lines].sort((a, b) => b.strength - a.strength)) {
      if (strongest.length === gaps.length) break;
      const x = s.mirror ? 1 - l.x : l.x; // same (un-mirrored) space the shader works in
      if (strongest.every((y) => Math.abs(x - y) >= minApart)) strongest.push(x);
    }
    strongest.sort((a, b) => a - b);
    // if there are fewer lines than gaps, use the gaps nearest the middle
    const start = Math.floor((gaps.length - strongest.length) / 2);
    strongest.forEach((lineX, i) => {
      const gap = gaps[start + i];
      const target = base(gap);
      anchors.push([gap, target + (lineX - target) * s.snapStrength]);
    });
  }
  anchors.push([W, base(W)]);
  return { anchors, ay, by };
}

export function initStripes(host, s, url, { interactive }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'site-bg__canvas';
  host.classList.add('site-bg--page'); // covers the whole page and scrolls (background.css)
  host.append(canvas);

  const renderer = createStripesRenderer(canvas);
  if (!renderer) {
    host.style.background = s.backgroundColor; // no WebGL: plain background color
    canvas.remove();
    return null;
  }

  const lines = lineFiles[s.image];
  if (s.snapToGrid && !lines) console.warn(`[background] no line data for ${s.image}, run scripts/make_shape_png.py`);

  const cursor = { x: 0, y: 0, on: false }; // page coordinates (includes scroll)
  let client = null;
  let lastRect = null;
  let frame = 0;
  let fullRedraw = true;
  let size = { w: 1, h: 1 };
  let grid = readGrid();

  function pageSize() {
    const doc = document.documentElement;
    const page = document.querySelector('.page');
    const box = page?.getBoundingClientRect();
    // at least as wide as the 1280px page, even if the window is narrower
    const pageRight = box ? Math.ceil(box.right + window.scrollX) : 0;
    // The height comes from the page itself (not the whole document), because the
    // document also includes this background. Otherwise, when I switch to a shorter
    // page, the background would keep the old height and never shrink.
    const pageBottom = box ? Math.ceil(box.bottom + window.scrollY) : doc.scrollHeight;
    return { w: Math.max(doc.clientWidth, pageRight), h: Math.max(pageBottom, window.innerHeight) };
  }

  function fitToPage() {
    host.style.height = '0px'; // measure without the background itself
    host.style.width = '0px';
    size = pageSize();
    host.style.height = `${size.h}px`;
    host.style.width = `${size.w}px`;
    renderer.resize(size.w, size.h);
    grid = readGrid();
    fullRedraw = true;
  }

  const layout = () => computeLayout(s, size.w, size.h, renderer.imageSize, grid, lines);

  // The background areas on the page I'm on right now (backgroundAreas in
  // config.js), ready for the renderer: where they are on the canvas, and their
  // settings = the main settings with the area's own look on top.
  // `{ ...s, ...look }` copies s, then overwrites it with the area's values
  // (like putting one dict over another in Python: {**s, **look}).
  // How visible each area is right now, from 0 (not at all) to 1 (fully).
  // When I switch pages, every area fades toward 1 on its own page and toward 0
  // on the others, over the area's fadeDuration, instead of switching on or off
  // in one go. A Map is like a HashMap in Java: area -> number.
  const presence = new Map();
  const targetOf = (a) => (a.page === document.body.dataset.page ? 1 : 0);
  (config.backgroundAreas ?? []).forEach((a) => presence.set(a, targetOf(a))); // on page load: no fade
  let fade = null; // { start, from: Map } while a fade is running

  // Moves every area's presence along the fade. Returns true while still fading.
  function updatePresence() {
    if (!fade) return false;
    let busy = false;
    for (const a of config.backgroundAreas ?? []) {
      const duration = a.fadeDuration ?? 1200;
      const t = duration > 0 ? Math.min(1, (performance.now() - fade.start) / duration) : 1;
      const eased = t * t * (3 - 2 * t); // smoothstep: starts slow, ends slow
      const from = fade.from.get(a) ?? 0;
      presence.set(a, from + (targetOf(a) - from) * eased);
      if (t < 1) busy = true;
    }
    if (!busy) fade = null;
    return busy;
  }

  function currentAreas() {
    return (config.backgroundAreas ?? [])
      .filter((a) => a.enabled && (presence.get(a) ?? targetOf(a)) > 0.001)
      .map((a) => {
        const look = Object.fromEntries(AREA_KEYS.filter((k) => k in a).map((k) => [k, a[k]]));
        // the canvas starts at the left of the window, the page is centered, so add grid.left
        return {
          x: grid.left + a.x, y: a.y, w: a.w, h: a.h,
          settings: { ...s, ...look },
          // how strongly the area covers the main background, times how far it has faded in
          opacity: (a.areaOpacity ?? 1) * (presence.get(a) ?? targetOf(a)),
          fade: a.edgeFade ?? 0,       // px of soft edge, fading into the main background
          curve: a.edgeCurve ?? 1,     // shape of that fade
        };
      });
  }

  function areaAround(x, y) {
    const r = s.cursorRadius + Math.max(s.lineLengthNear, s.lineLengthFar) + 4; // effect is exactly 0 beyond the reach
    return { x: x - r, y: y - r, w: r * 2, h: r * 2 };
  }
  function union(a, b) {
    if (!a) return b;
    if (!b) return a;
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  }

  // Draws the background. Called at most once per frame (see requestRender below).
  // The first time (and after a resize) it draws the whole page. After that it only
  // redraws a square around the cursor: the old square (to clean up where the
  // effect was) plus the new one.
  function render() {
    frame = 0;
    if (!renderer.imageSize) return; // the images haven't loaded yet
    if (client) {
      cursor.x = client.x + window.scrollX;
      cursor.y = client.y + window.scrollY;
    }
    const l = layout();
    const fading = updatePresence();
    const areas = currentAreas();
    if (fullRedraw) {
      renderer.draw(s, cursor, l, null, areas);
      fullRedraw = false;
      lastRect = cursor.on ? areaAround(cursor.x, cursor.y) : null;
    } else {
      const now = cursor.on ? areaAround(cursor.x, cursor.y) : null;
      let rect = union(lastRect, now); // clean up the old spot + draw the new one
      // while an area fades, its whole rectangle is drawn again every frame
      if (fading) {
        for (const a of config.backgroundAreas ?? []) rect = union(rect, { x: grid.left + a.x, y: a.y, w: a.w, h: a.h });
      }
      if (rect) renderer.draw(s, cursor, l, rect, areas);
      lastRect = now;
    }
    if (fading) requestRender(); // keep going until the fade is done
  }
  // requestAnimationFrame asks the browser to run render() right before it shows
  // the next frame on screen (about 60 times a second). If the cursor moves
  // several times within one frame, it still only draws once.
  const requestRender = () => { if (!frame) frame = requestAnimationFrame(render); };

  fitToPage();
  // When the page height changes (fonts loading, resizing the window, or switching
  // to a page with a different height), the canvas is resized. Resizing a canvas
  // wipes it, so I draw again straight away, in the same frame. If I waited for the
  // next frame, there would be one blank frame, which shows as a flash.
  const refitIfNeeded = () => {
    const now = pageSize();
    if (Math.abs(now.h - size.h) > 1 || now.w !== size.w) {
      fitToPage();
      if (frame) { cancelAnimationFrame(frame); frame = 0; }
      render();
    }
  };
  new ResizeObserver(refitIfNeeded).observe(document.querySelector('.page') ?? document.body); // watch the page's size
  // The page is always 1280px wide, so it doesn't notice when the browser window
  // gets wider or narrower. But the background covers the whole window, and the
  // page sits in the middle of it, so on a window resize it has to be fitted again
  // too (otherwise it stops short and leaves a white strip on the right).
  window.addEventListener('resize', refitIfNeeded);

  const layers = new Image();
  layers.onload = () => { renderer.setLayers(layers); fullRedraw = true; requestRender(); };
  layers.src = url;
  const wide = new Image();
  wide.onload = () => { renderer.setWideLines(wide); fullRedraw = true; requestRender(); };
  wide.src = imageUrls[s.imageWide];
  if (!imageUrls[s.imageWide]) console.warn(`[background] imageWide "${s.imageWide}" not found`);

  // When I slide to another page (page-transitions.js), the areas change
  // (the grey area is only on the landscape page), so draw everything again.
  // The areas fade in or out instead of switching (see updatePresence above).
  document.addEventListener('portfolio:pagechange', () => {
    fade = { start: performance.now(), from: new Map(presence) }; // fade from wherever they are now
    requestRender();
  });

  if (interactive) {
    window.addEventListener('pointermove', (e) => {
      client = { x: e.clientX, y: e.clientY };
      cursor.on = true;
      requestRender();
    }, { passive: true });
    window.addEventListener('scroll', () => { if (cursor.on) requestRender(); }, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => {
      cursor.on = false;
      requestRender();
    });
  }

  return {
    redraw() { fullRedraw = true; requestRender(); },
    layout, // handy for checking: portfolio-style debugging
  };
}
