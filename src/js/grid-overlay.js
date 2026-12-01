// --------------------------------------------------------------
// GRID OVERLAY: draws the Figma layout grid behind the page.
// Press G to toggle. Or add ?grid=1 / ?grid=0 to the URL.
// It is the same grid as the hidden "Container" grid in Figma:
// 8 columns × 142px, 12px gutters, 30px margins, rows 148px tall.
// --------------------------------------------------------------

import { config } from '../config.js';

const STORAGE_KEY = 'portfolio:showGrid';

function readPreference() {
  const fromUrl = new URLSearchParams(location.search).get('grid');
  if (fromUrl !== null) return fromUrl !== '0';
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved !== null) return saved === '1';
  } catch { /* if storage is blocked, just skip it */ }
  return config.grid.showByDefault;
}

export function setGrid(show) {
  document.documentElement.classList.toggle('show-grid', show);
  try { localStorage.setItem(STORAGE_KEY, show ? '1' : '0'); } catch { /* ignore */ }
}

export function toggleGrid() {
  setGrid(!document.documentElement.classList.contains('show-grid'));
}

// Fills the overlay with enough grid cells to cover the whole page height.
// It's also called after switching pages, because each page has its own height.
export function refreshGridOverlay() {
  const page = document.querySelector('.page');
  const overlay = document.querySelector('.grid-overlay');
  if (!page || !overlay) return;

  const styles = getComputedStyle(document.documentElement);
  const rowStep = parseFloat(styles.getPropertyValue('--row-h')) + parseFloat(styles.getPropertyValue('--gutter'));
  const cols = parseInt(styles.getPropertyValue('--cols'), 10);
  const rows = Math.ceil(page.offsetHeight / rowStep);
  overlay.replaceChildren(); // remove the old cells
  for (let i = 0; i < rows * cols; i++) {
    const cell = document.createElement('div');
    // Label each cell "col,row" so I can read off positions for placing elements.
    cell.dataset.label = `${(i % cols) + 1},${Math.floor(i / cols) + 1}`;
    overlay.append(cell);
  }
}

export function initGridOverlay() {
  const page = document.querySelector('.page');
  if (!page) return;

  const overlay = document.createElement('div');
  overlay.className = 'grid-overlay';
  overlay.setAttribute('aria-hidden', 'true');
  page.prepend(overlay);
  refreshGridOverlay();

  if (readPreference()) document.documentElement.classList.add('show-grid');

  window.addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input, textarea, [contenteditable]');
    if (!typing && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'g') toggleGrid();
  });
}
