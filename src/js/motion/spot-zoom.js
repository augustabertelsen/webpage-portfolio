// --------------------------------------------------------------
// SPOT ZOOM: data-spot-zoom on an image box zooms in on the spot under the
// cursor, like a magnifying glass. The box itself keeps its size, only the
// image inside it gets bigger (the box cuts off the rest, overflow: hidden).
//
// How it works:
//   - CSS (motion.css) makes the <img> bigger with `scale` while hovered.
//   - `transform-origin` is the point an element grows out from. This file
//     moves that point toward wherever the cursor is, by setting two CSS
//     variables on the box: --zoom-x and --zoom-y (in % of the box).
//   - So the spot under the cursor stays roughly under the cursor, and moving
//     the cursor around moves around in the zoomed image.
//
// Smoothing: if the zoom point jumped straight to the cursor, every tiny hand
// movement would make the zoomed image jump too (it moves more than the
// cursor does), which looks shaky. Instead, every frame the point moves only
// part of the way toward the cursor (spotSmoothing in config.js, images).
// That makes it glide after the cursor. It's the same idea as the soft cursor
// follow in pointer.js.
//
// How much it zooms: spotZoom in config.js (images), or the B panel.
// --------------------------------------------------------------

import { config } from '../../config.js';

// One entry per image box that's moving: where the zoom point is now (x, y)
// and where the cursor is (tx, ty, "target"). A Map is like a HashMap in Java.
const boxes = new Map();
let running = false;

// Runs every frame while a zoom point is still on its way to the cursor.
function step() {
  // Read the setting every frame, so the B panel slider works live.
  // 0.05 = slow and floaty, 0.3 = follows quickly.
  const k = config.images?.spotSmoothing ?? 0.12;
  let stillMoving = false;

  for (const [box, p] of boxes) {
    p.x += (p.tx - p.x) * k; // move part of the way toward the cursor
    p.y += (p.ty - p.y) * k;
    box.style.setProperty('--zoom-x', `${p.x.toFixed(3)}%`);
    box.style.setProperty('--zoom-y', `${p.y.toFixed(3)}%`);
    // close enough (less than 0.01% away): stop moving this one
    if (Math.abs(p.tx - p.x) < 0.01 && Math.abs(p.ty - p.y) < 0.01) boxes.delete(box);
    else stillMoving = true;
  }

  running = stillMoving;
  if (running) requestAnimationFrame(step); // ask the browser to call step() again next frame
}

export function initSpotZoom() {
  // One listener for the whole page instead of one per image ("event
  // delegation"). That way it also works for images that arrive later,
  // for example after sliding to another page.
  document.addEventListener('pointermove', (e) => {
    // closest() walks up from the element under the cursor to the first
    // parent that matches, or gives null if there is none.
    const box = e.target.closest?.('[data-spot-zoom]');
    if (!box) return;
    const r = box.getBoundingClientRect(); // the box's position on screen
    const tx = ((e.clientX - r.left) / r.width) * 100;
    const ty = ((e.clientY - r.top) / r.height) * 100;

    let p = boxes.get(box);
    if (!p) {
      // Start from where the zoom point was last time (or the middle).
      const x = parseFloat(box.style.getPropertyValue('--zoom-x')) || 50;
      const y = parseFloat(box.style.getPropertyValue('--zoom-y')) || 50;
      p = { x, y, tx, ty };
      boxes.set(box, p);
    }
    p.tx = tx;
    p.ty = ty;

    if (!running) {
      running = true;
      requestAnimationFrame(step);
    }
  }, { passive: true });

  // When the cursor comes into a box from outside, start zooming right at
  // the spot where it came in, instead of gliding over from the old spot.
  document.addEventListener('pointerover', (e) => {
    const box = e.target.closest?.('[data-spot-zoom]');
    if (!box || box.contains(e.relatedTarget)) return; // only when really coming in from outside
    const r = box.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    boxes.delete(box);
    box.style.setProperty('--zoom-x', `${x.toFixed(3)}%`);
    box.style.setProperty('--zoom-y', `${y.toFixed(3)}%`);
  });
}
