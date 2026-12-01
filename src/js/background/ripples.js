// --------------------------------------------------------------
// RIPPLES BACKGROUND (saved, not in use), grey line drawing fixed behind
// the page; the cursor drops "stones" that send out water ripples.
// To use again: config.js -> backgrounds.home = savedBackgrounds.ripples
// --------------------------------------------------------------

import { onFrame, startLoop } from '../motion/loop.js';
import { createRippleRenderer, MAX_RIPPLES } from './ripple-renderer.js';

export const RIPPLES_TUNER = [
  ['Look'],
  ['#color', 'color', 'color'],
  ['opacity', 'opacity', 0, 1, 0.01],
  ['lineWeight', 'line weight', -0.25, 0.25, 0.005],
  ['edgeSoftness', 'edge softness', 0, 0.3, 0.005],
  ['zoom', 'zoom', 0.5, 3, 0.01],
  ['positionX', 'position x', 0, 1, 0.01],
  ['positionY', 'position y', 0, 1, 0.01],
  ['parallax', 'parallax', -0.5, 0.5, 0.01],
  ['Ripples'],
  ['rippleStrength', 'strength (px)', 0, 40, 0.5],
  ['rippleWavelength', 'ring spacing (px)', 8, 200, 1],
  ['rippleSpeed', 'spread speed', 5, 400, 1],
  ['rippleWidth', 'band width (px)', 10, 400, 1],
  ['rippleFade', 'fade', 0.05, 3, 0.01],
  ['rippleSpacing', 'drop every (px)', 5, 300, 1],
  ['rippleInterval', 'drop every (s)', 0, 2, 0.01],
  ['clickStrength', 'click stone', 0, 8, 0.1],
];

// No WebGL -> show the PNG as a plain, static, tinted background.
function staticFallback(host, s, url) {
  Object.assign(host.style, {
    backgroundColor: s.color,
    opacity: s.opacity,
    maskImage: `url(${url})`,
    maskSize: 'cover',
    maskPosition: `${s.positionX * 100}% ${s.positionY * 100}%`,
    maskRepeat: 'no-repeat',
  });
}

export function initRipples(host, s, url, { interactive }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'site-bg__canvas';
  host.append(canvas);

  const renderer = createRippleRenderer(canvas);
  if (!renderer) {
    canvas.remove();
    staticFallback(host, s, url);
    return null;
  }

  // ring buffer of ripples: [x, y, startTime, strength]
  const ripples = new Float32Array(MAX_RIPPLES * 4);
  let next = 0;
  const t0 = performance.now();
  const now = () => (performance.now() - t0) / 1000;

  function drop(x, y, strength) {
    ripples.set([x, y, now(), strength], next * 4);
    next = (next + 1) % MAX_RIPPLES;
  }

  const lifetime = () => Math.log(100) / Math.max(s.rippleFade, 0.01);
  function anyAlive(t) {
    for (let i = 0; i < MAX_RIPPLES; i++) {
      if (ripples[i * 4 + 3] > 0 && t - ripples[i * 4 + 2] < lifetime()) return true;
    }
    return false;
  }

  let dirty = true;
  const draw = () => renderer.draw(s, now(), ripples, window.scrollY * s.parallax);

  renderer.resize();
  window.addEventListener('resize', () => { renderer.resize(); draw(); }, { passive: true });

  const img = new Image();
  img.onload = () => { renderer.setImage(img); draw(); };
  img.src = url;

  if (interactive) {
    let lastDrop = { x: -9999, y: -9999, t: -9999 };
    window.addEventListener('pointermove', (e) => {
      const t = now();
      if (Math.hypot(e.clientX - lastDrop.x, e.clientY - lastDrop.y) >= s.rippleSpacing
        && t - lastDrop.t >= s.rippleInterval) {
        drop(e.clientX, e.clientY, 1);
        lastDrop = { x: e.clientX, y: e.clientY, t };
      }
    }, { passive: true });

    window.addEventListener('pointerdown', (e) => {
      if (e.target.closest?.('.dev-panel')) return;
      if (s.clickStrength > 0) drop(e.clientX, e.clientY, s.clickStrength);
    }, { passive: true });

    let wasAlive = false;
    let lastScroll = window.scrollY;
    onFrame(() => {
      const alive = anyAlive(now());
      const scrolled = s.parallax !== 0 && window.scrollY !== lastScroll;
      lastScroll = window.scrollY;
      if (alive || wasAlive || scrolled || dirty) { draw(); dirty = false; }
      wasAlive = alive;
    });
    startLoop();
  }

  return { redraw() { dirty = true; draw(); } };
}
