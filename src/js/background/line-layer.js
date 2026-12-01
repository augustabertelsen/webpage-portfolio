// --------------------------------------------------------------
// LINE LAYER: one long hand-drawn line on top of the background, on every page.
//
// The line comes from my reference image (src/assets/backgrounds/source/
// line-reference.webp). scripts/trace_line.py traced it into a list of points
// (line-path.json): where the line goes, and how thick it is at each point.
// This file turns those points into an SVG shape. SVG is the browser's own
// vector drawing format, like an Illustrator file, so the line stays sharp at
// any size and is easy to recolor.
//
// Settings: src/config.js, lineLayer. Live in the B panel, "line" tab.
//
// How the settings change the shape, step by step (see buildPath below):
//   corners    how many points the line is built from. Few = long straight
//              pieces with corners between them, many = follows every wiggle
//   curvature  1 = as drawn, 0 = a straight line between the two ends,
//              above 1 = even more curved. Every point is moved toward (or away
//              from) the straight line between the first and the last point
//   softness   0 = straight pieces between the points (angular), 1 = smooth
//              curves through them
//   thickness  px, and thicknessVariation: 0 = the same everywhere,
//              1 = thicker and thinner like the drawing
//
// Two ways to place it (orientation):
//   vertical    stretched over the page from top to bottom: the top of the line
//               is at the top of the page and the bottom at `height` px (2128,
//               my frontpage height). Shorter pages (software) show the top
//               part, so the line is at the same place on every page.
//   horizontal  turned on its side and stretched along one long strip, as long
//               as all my pages side by side (3 x 1280px). Every page shows its
//               own part: the frontpage the first part, software the middle,
//               landscape the last. When I slide to another page, the strip
//               slides along with the same timing as the content, so it looks
//               like one continuous line passing by.
// --------------------------------------------------------------

import { config } from '../../config.js';
import linePath from '../../assets/backgrounds/line-path.json';

const PAGE_W = 1280; // the page is always 1280px wide (desktop only)
let wrap = null;     // the <div> that holds the <svg>
let svg = null;
let shownIndex = 0;  // which page's part of the horizontal strip is showing (0 = frontpage)

const horizontal = (s) => s.orientation === 'horizontal';
// Where the page I'm on is in my list of pages (config.pages): 0, 1, 2 ...
const pageIndex = () => Math.max(0, Object.keys(config.pages).indexOf(document.body.dataset.page));
// How big the drawing area is: one page wide (vertical), or the long strip (horizontal)
function stripSize(s) {
  return horizontal(s)
    ? { w: s.hLength ?? PAGE_W * Object.keys(config.pages).length, h: s.height }
    : { w: PAGE_W, h: s.height };
}

// Spreads n points evenly along the traced line (by length, not by index),
// in image px. Returns [{x, y, w}].
function resample(points, n, W, H) {
  const pts = points.map((p) => ({ x: p.x * W, y: p.y * H, w: p.w * W }));
  const along = [0];
  for (let i = 1; i < pts.length; i++) {
    along.push(along[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = along[along.length - 1];
  const out = [];
  let j = 0;
  for (let k = 0; k < n; k++) {
    const target = (total * k) / (n - 1);
    while (j < pts.length - 2 && along[j + 1] < target) j++;
    const t = (target - along[j]) / Math.max(along[j + 1] - along[j], 1e-6);
    const a = pts[j];
    const b = pts[j + 1];
    out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t });
  }
  return out;
}

// SVG path text for a smooth curve through the points ("Catmull-Rom" spline,
// written as the cubic curves SVG understands). `soft` 0 = straight pieces,
// 1 = round. It sets how far the curve's control handles reach, like the
// handles on a point in Illustrator.
function curveThrough(pts, soft) {
  let d = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    const c1x = p1.x + ((p2.x - p0.x) * soft) / 6;
    const c1y = p1.y + ((p2.y - p0.y) * soft) / 6;
    const c2x = p2.x - ((p3.x - p1.x) * soft) / 6;
    const c2y = p2.y - ((p3.y - p1.y) * soft) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

// Builds the outline of the line as one closed SVG shape.
function buildPath(s) {
  const { width: W, height: H, points } = linePath;
  const n = Math.max(3, Math.round(s.corners));
  const pts = resample(points, n, W, H);

  // 1. onto the page. "along" = how far along the line a point is (0 at its top
  //    end, 1 at its bottom end), "across" = how far it swings to the side.
  const top = Math.min(...pts.map((p) => p.y));
  const bottom = Math.max(...pts.map((p) => p.y));
  const minX = Math.min(...pts.map((p) => p.x));
  const maxX = Math.max(...pts.map((p) => p.x));
  const meanW = pts.reduce((sum, p) => sum + p.w, 0) / pts.length;
  const size = stripSize(s);
  let page = pts.map((p) => {
    const along = (p.y - top) / (bottom - top);
    let x;
    let y;
    if (horizontal(s)) {
      // on its side: along the strip from left to right, swinging up and down
      // around hY (the middle of the swing), hSpread = how far it swings
      const across = ((p.x - (minX + maxX) / 2) / W) * PAGE_W;
      x = along * size.w;
      y = s.hY + across * s.hSpread;
      if (s.mirror) x = size.w - x;     // runs the other way
      if (s.flipY) y = 2 * s.hY - y;     // swings the other way
    } else {
      x = (p.x / W) * PAGE_W;
      x = PAGE_W / 2 + (x - PAGE_W / 2) * s.stretchX + s.offsetX; // wider/narrower around the middle, then shift
      y = along * s.height;
      if (s.mirror) x = PAGE_W - x;
      if (s.flipY) y = s.height - y;
    }
    // thickness: the same everywhere (variation 0) or as drawn (variation 1)
    const w = s.thickness * (1 + (p.w / meanW - 1) * s.thicknessVariation);
    return { x, y, w };
  });

  // 2. curvature: move every point toward/away from the straight line between the ends
  const a = page[0];
  const b = page[page.length - 1];
  page = page.map((p, i) => {
    const t = i / (page.length - 1);
    const cx = a.x + (b.x - a.x) * t;
    const cy = a.y + (b.y - a.y) * t;
    return { ...p, x: cx + (p.x - cx) * s.curvature, y: cy + (p.y - cy) * s.curvature };
  });

  // 3. the two edges of the line: half the thickness to each side, at a right
  //    angle to the direction the line goes in at that point ("normal")
  const left = [];
  const right = [];
  page.forEach((p, i) => {
    const prev = page[i - 1] ?? p;
    const next = page[i + 1] ?? p;
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len; ty /= len;
    const half = Math.max(p.w, 0.2) / 2;
    left.push({ x: p.x - ty * half, y: p.y + tx * half });
    right.push({ x: p.x + ty * half, y: p.y - tx * half });
  });

  // 4. one shape: down one edge, back up the other
  right.reverse();
  return `M ${left[0].x.toFixed(1)} ${left[0].y.toFixed(1)}${curveThrough(left, s.softness)}`
    + ` L ${right[0].x.toFixed(1)} ${right[0].y.toFixed(1)}${curveThrough(right, s.softness)} Z`;
}

// Puts the <svg> in the right place: it lines up with the 1280px page, which is
// centered in the window. In horizontal mode the long strip is moved left by
// one page width per page, so this page's part of it is showing.
function place(s = config.lineLayer) {
  if (!svg) return;
  const page = document.querySelector('.page');
  const left = page ? page.getBoundingClientRect().left + window.scrollX : 0;
  svg.style.left = `${left}px`;
  shownIndex = horizontal(s) ? pageIndex() : 0;
  svg.style.transform = `translateX(${-shownIndex * PAGE_W}px)`;
}

// When I slide to another page (page-transitions.js sends "portfolio:pagechange"),
// the horizontal strip slides along to the new page's part, with the same
// duration and speed curve as the content, so the line moves with the pages.
function slideAlong(s = config.lineLayer) {
  if (!svg || !horizontal(s)) return;
  const from = shownIndex;
  const to = pageIndex();
  if (from === to) return;
  shownIndex = to;
  const t = config.pageTransition;
  const end = `translateX(${-to * PAGE_W}px)`;
  svg.style.transform = end; // where it ends up
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !t?.enabled || t.duration <= 0) return;
  // element.animate(): the browser's built-in animation tool, same as the page slide
  svg.animate([{ transform: `translateX(${-from * PAGE_W}px)` }, { transform: end }],
    { duration: t.duration, easing: t.easing });
}

// Draws the line again with the current settings. The B panel calls this.
export function redrawLineLayer(s = config.lineLayer) {
  if (!svg || !s) return;
  wrap.hidden = !s.enabled;
  const size = stripSize(s);
  svg.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
  svg.setAttribute('width', size.w);
  svg.setAttribute('height', size.h);
  const path = svg.querySelector('path');
  path.setAttribute('d', buildPath(s));
  path.setAttribute('fill', s.color);
  svg.style.opacity = s.opacity;
  place(s);
}

// Called once from background/index.js, with the background's <div class="site-bg">.
export function initLineLayer(host, s = config.lineLayer) {
  if (!host || !s) return;
  // The wrapper covers the background and cuts off what's outside it
  // (overflow: hidden), so on the shorter software page the line doesn't make
  // the page longer. Styles: background.css.
  wrap = document.createElement('div');
  wrap.className = 'site-bg__line';
  svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); // SVG elements need their own "namespace"
  svg.setAttribute('aria-hidden', 'true');
  svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
  wrap.append(svg);
  host.append(wrap); // after the stripes canvas, so it's drawn on top of it
  redrawLineLayer(s);
  window.addEventListener('resize', () => place());
  document.addEventListener('portfolio:pagechange', () => slideAlong());
}

// The rows of the "line" tab in the B panel (same format as the background tab).
export const LINE_TUNER = [
  ['#toggle', 'enabled', 'line on'],
  ['#select', 'orientation', 'orientation', ['vertical', 'horizontal']],
  ['Look'],
  ['#color', 'color', 'color'],
  ['opacity', 'opacity', 0, 1, 0.01],
  ['thickness', 'thickness (px)', 0.5, 40, 0.5],
  ['thicknessVariation', 'thickness variation', 0, 1.5, 0.01],
  ['Shape'],
  ['curvature', 'curvature (0 = straight)', 0, 2, 0.01],
  ['softness', 'softness (0 = angular)', 0, 1, 0.01],
  ['corners', 'points (few = more corners)', 3, 240, 1],
  ['Placement when vertical'],
  ['height', 'stretched over (px)', 900, 4000, 10],
  ['stretchX', 'width', 0.2, 2, 0.01],
  ['offsetX', 'move left/right (px)', -640, 640, 1],
  ['Placement when horizontal (across all pages)'],
  ['hY', 'height on the page (px)', 0, 2128, 1],
  ['hSpread', 'how far it swings up/down', 0.1, 2, 0.01],
  ['hLength', 'strip length (px)', 1280, 7680, 10],
  ['Both'],
  ['#toggle', 'mirror', 'mirror (other way round)'],
  ['#toggle', 'flipY', 'flip (upside down)'],
];
