// --------------------------------------------------------------
// FILTER ENGINE: applies a preset (from presets.js) to every image box.
// It works by setting CSS variables on <html>, which media.css reads.
// With preset 'none' it sets nothing -> images look untouched.
// --------------------------------------------------------------

import { presets } from './presets.js';

const root = document.documentElement;
const VARS = ['--img-filter', '--img-overlay', '--img-blend', '--img-overlay-opacity', '--line-width', '--line-color'];
const SVG_ID = 'portfolio-svg-filters';

// Builds an SVG duotone filter (SVG filters can do things CSS filters can't).
function duotoneSvg(id, dark, light) {
  const hex = (h) => h.replace('#', '').match(/.{2}/g).map((x) => parseInt(x, 16) / 255);
  const [r1, g1, b1] = hex(dark);
  const [r2, g2, b2] = hex(light);
  return `
    <filter id="${id}" color-interpolation-filters="sRGB">
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer>
        <feFuncR type="table" tableValues="${r1} ${r2}" />
        <feFuncG type="table" tableValues="${g1} ${g2}" />
        <feFuncB type="table" tableValues="${b1} ${b2}" />
      </feComponentTransfer>
    </filter>`;
}

function setSvgDefs(markup) {
  let svg = document.getElementById(SVG_ID);
  if (!markup) { svg?.remove(); return; }
  if (!svg) {
    svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = SVG_ID;
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    document.body.append(svg);
  }
  svg.innerHTML = `<defs>${markup}</defs>`;
}

export function setFilter(name = 'none') {
  const preset = presets[name];
  if (!preset) {
    console.warn(`[filters] unknown preset "${name}". Options: ${Object.keys(presets).join(', ')}`);
    return;
  }

  // Reset everything first
  VARS.forEach((v) => root.style.removeProperty(v));
  setSvgDefs(null);

  const filterChain = [];
  if (preset.duotone) {
    setSvgDefs(duotoneSvg('duotone', preset.duotone.dark, preset.duotone.light));
    filterChain.push('url(#duotone)');
  }
  if (preset.css) filterChain.push(preset.css);
  if (filterChain.length) root.style.setProperty('--img-filter', filterChain.join(' '));

  if (preset.overlay) root.style.setProperty('--img-overlay', preset.overlay);
  if (preset.blend) root.style.setProperty('--img-blend', preset.blend);
  if (preset.overlayOpacity != null) root.style.setProperty('--img-overlay-opacity', preset.overlayOpacity);
  if (preset.lineWidth) root.style.setProperty('--line-width', preset.lineWidth);
  if (preset.lineColor) root.style.setProperty('--line-color', preset.lineColor);

  if (typeof preset.apply === 'function') {
    document.querySelectorAll('.media:not([data-filter="off"])').forEach((el) => preset.apply(el));
  }

  root.dataset.filter = name; // lets CSS target a preset: [data-filter="mono"] .something {}
}

export function initFilters(name) {
  setFilter(name);
}
