// --------------------------------------------------------------
// IMAGE LOOK: the zoom amounts and the color filters for my images.
//
// The settings are in src/config.js (images: {...}). This file turns them into
// CSS and puts it in one <style> element in the page. The B panel (images tab)
// changes the same settings object and calls applyImageLook() again, so I see
// every change live.
//
// Why a <style> element instead of setting styles on each image? Because the
// rules then also work for images that arrive later, for example after sliding
// to another page. It's like writing to a CSS file while the page runs.
//
// How each part works:
//   zoom      two CSS variables, --hover-zoom and --spot-zoom, used in motion.css
//   look      a CSS `filter` on the <img>: grayscale(), contrast() ... and
//             `opacity`. Those are the browser's built-in image filters.
//   2 colors  CSS has no two-color filter, so I make an SVG filter (SVG is the
//             browser's drawing language, its filters can do more than CSS)
//             and point the CSS filter at it with url(#image-look-colors).
//             It works on the image's own pixels, so the see-through parts of
//             my drawings stay see-through.
//   whites    another SVG filter (url(#image-look-whites)) that only touches the
//             lightest parts: makes them see-through and/or gives them a color.
//   zoom in   imageZoom: how far zoomed in the image is inside its box.
//
// The CSS sets three variables on the image BOXES (--img-look-filter,
// --img-opacity, --img-zoom), and media.css uses them on the images inside.
// That way it also works for the switching isometrics, whose images use
// opacity to show one at a time.
// --------------------------------------------------------------

import { config } from '../config.js';

// Which images "target" means, as CSS selectors (the same way I'd find them
// with document.querySelectorAll).
export const IMAGE_TARGETS = {
  'all images': '.media',
  isometrics: '#la-isometrics',
  'big images': ':is(#la-hero, #la-detail)', // :is() = "any of these". #la-detail isn't on the page right now, so it's only the big plan
  portrait: '#home-portrait',
};

const STYLE_ID = 'image-look';
const SVG_ID = 'image-look-svg';

// "#386dcf" -> [0.22, 0.43, 0.81] (each color channel from 0 to 1, what SVG wants)
function channels(hex) {
  return hex.replace('#', '').match(/.{2}/g).map((x) => (parseInt(x, 16) / 255).toFixed(3));
}

// The SVG two-color filter, step by step:
//   1. feColorMatrix saturate 0     makes the image black and white
//   2. feComponentTransfer          maps black -> colorDark and white -> colorLight
//                                   (and every grey in between to a mix of the two)
//   3. feComposite arithmetic       mixes that with the original:
//                                   colorMix * twoColors + (1 - colorMix) * original
function colorFilterSvg(s) {
  const [r1, g1, b1] = channels(s.colorDark);
  const [r2, g2, b2] = channels(s.colorLight);
  const mix = Number(s.colorMix);
  return `
    <filter id="image-look-colors" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="saturate" values="0" result="grey" />
      <feComponentTransfer in="grey" result="twoColors">
        <feFuncR type="table" tableValues="${r1} ${r2}" />
        <feFuncG type="table" tableValues="${g1} ${g2}" />
        <feFuncB type="table" tableValues="${b1} ${b2}" />
      </feComponentTransfer>
      <feComposite in="twoColors" in2="SourceGraphic" operator="arithmetic" k1="0" k2="${mix}" k3="${1 - mix}" k4="0" />
    </filter>`;
}

// A smooth step from 0 to 1 between lo and hi (0 below lo, 1 above hi, an
// S-curve in between). The same as smoothstep() in shader code.
function smoothstep(lo, hi, x) {
  if (hi <= lo) return x >= hi ? 1 : 0;
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

// A list of numbers for an SVG "table": the value at lightness 0, 1/32, 2/32 ... 1.
// The browser draws straight lines between them, so 33 points is smooth enough.
function table(fn) {
  return Array.from({ length: 33 }, (_, i) => fn(i / 32).toFixed(4)).join(' ');
}

// The SVG filter for the whites, step by step:
//   1. "light"   how light every pixel is (0 = black, 1 = white), put in the
//                alpha channel so the next steps can use it as a mask.
//                0.2126 R + 0.7152 G + 0.0722 B is the standard lightness formula
//                (green looks lightest to our eyes, blue darkest).
//   2. "white"   the white mask: 0 for pixels darker than whiteLevel - whiteSoftness,
//                1 for pixels lighter than whiteLevel, a soft step in between.
//   3. (only with whiteColorOn) paint whiteColor where the mask is, keep the
//                original everywhere else, and blend the two along the soft edge:
//                whiteColor * mask + original * (1 - mask)
//   4. "keep"    how much of each pixel stays visible: 1 for darker parts,
//                whiteOpacity for the whites. The image is multiplied by it.
// The see-through background of my drawings stays see-through, because every
// step only works on pixels that are already there.
function whitesFilterSvg(s) {
  const hi = Number(s.whiteLevel);
  const lo = Math.max(0, hi - Number(s.whiteSoftness));
  const white = (l) => smoothstep(lo, hi, l);
  const keep = (l) => 1 - (1 - Number(s.whiteOpacity)) * white(l);

  const recolor = s.whiteColorOn ? `
      <feFlood flood-color="${s.whiteColor}" result="paint" />
      <feComposite in="paint" in2="white" operator="in" result="paintOnWhite" />
      <feComposite in="paintOnWhite" in2="SourceGraphic" operator="in" result="paintOnImage" />
      <feComposite in="SourceGraphic" in2="white" operator="out" result="rest" />
      <feComposite in="paintOnImage" in2="rest" operator="arithmetic" k1="0" k2="1" k3="1" k4="0" result="recolored" />`
    : '';

  return `
    <filter id="image-look-whites" color-interpolation-filters="sRGB">
      <feColorMatrix in="SourceGraphic" type="matrix" result="light"
        values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0.2126 0.7152 0.0722 0 0" />
      <feComponentTransfer in="light" result="white">
        <feFuncA type="table" tableValues="${table(white)}" />
      </feComponentTransfer>${recolor}
      <feComponentTransfer in="light" result="keep">
        <feFuncA type="table" tableValues="${table(keep)}" />
      </feComponentTransfer>
      <feComposite in="${s.whiteColorOn ? 'recolored' : 'SourceGraphic'}" in2="keep" operator="in" />
    </filter>`;
}

// Are the whites changed at all? If not, the filter is left out completely.
const whitesActive = (s) => s.whiteColorOn || Number(s.whiteOpacity) !== 1;

// Gets the <style> or <svg> element, making it the first time.
function getStyleEl() {
  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.append(el); // last in <head>, so it wins over the stylesheets before it
  }
  return el;
}
function setSvg(markup) {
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

// Builds the CSS text from the settings. Exported so the B panel can show it.
export function imageLookCss(s = config.images) {
  const lines = [`:root { --hover-zoom: ${s.hoverZoom}; --spot-zoom: ${s.spotZoom}; }`];

  // Only the filters that actually change something go in, so with the default
  // settings the images are left completely alone (and the presets in
  // filters/presets.js still work through --img-filter).
  const parts = [];
  if (s.colorOn) parts.push('url(#image-look-colors)');
  if (s.grayscale > 0) parts.push(`grayscale(${s.grayscale})`);
  if (s.contrast !== 1) parts.push(`contrast(${s.contrast})`);
  if (s.brightness !== 1) parts.push(`brightness(${s.brightness})`);
  if (s.saturate !== 1) parts.push(`saturate(${s.saturate})`);
  if (s.sepia > 0) parts.push(`sepia(${s.sepia})`);
  if (s.hue !== 0) parts.push(`hue-rotate(${s.hue}deg)`);
  if (s.blur > 0) parts.push(`blur(${s.blur}px)`);
  // last, so the white color wins over the other color changes
  if (whitesActive(s)) parts.push('url(#image-look-whites)');

  // The variables go on the image boxes; media.css uses them on the images.
  const selector = IMAGE_TARGETS[s.target] ?? '.media';
  const rules = [];
  if (parts.length) rules.push(`--img-look-filter: ${parts.join(' ')};`);
  if (s.opacity !== 1) rules.push(`--img-opacity: ${s.opacity};`);
  if ((s.imageZoom ?? 1) !== 1) rules.push(`--img-zoom: ${s.imageZoom};`);
  if (rules.length) lines.push(`${selector} { ${rules.join(' ')} }`);

  return lines.join('\n');
}

// Applies the settings to the page. Called once at the start (main.js) and
// again by the B panel every time I move a slider.
export function applyImageLook(s = config.images) {
  if (!s) return;
  getStyleEl().textContent = imageLookCss(s);
  const filters = (s.colorOn ? colorFilterSvg(s) : '') + (whitesActive(s) ? whitesFilterSvg(s) : '');
  setSvg(filters || null);
}

// The rows of the "images" tab in the B panel (same format as the background
// tab's list, explained at the top of background/tuner.js).
export const IMAGES_TUNER = [
  ['Zoom'],
  ['hoverZoom', 'isometrics, whole', 1, 2, 0.01],
  ['Isometrics switching'],
  ['cycleInterval', 'every (ms)', 300, 4000, 50],
  ['cycleFade', 'fade (s)', 0, 3, 0.05],
  ['Look'],
  ['#select', 'target', 'apply to', Object.keys(IMAGE_TARGETS)],
  ['opacity', 'opacity', 0, 1, 0.01],
  ['grayscale', 'black & white', 0, 1, 0.01],
  ['contrast', 'contrast', 0, 2, 0.01],
  ['brightness', 'brightness', 0, 2, 0.01],
  ['saturate', 'saturation', 0, 3, 0.01],
  ['sepia', 'sepia', 0, 1, 0.01],
  ['hue', 'hue shift', 0, 360, 1],
  ['blur', 'blur', 0, 10, 0.1],
  ['imageZoom', 'zoom in (1 = none)', 1, 3, 0.01],
  ['Whites (only the lightest parts)'],
  ['whiteOpacity', 'white opacity', 0, 1, 0.01],
  ['#toggle', 'whiteColorOn', 'recolor white'],
  ['#color', 'whiteColor', 'white becomes'],
  ['whiteLevel', 'counts as white from', 0.5, 1, 0.01],
  ['whiteSoftness', 'softness', 0, 0.5, 0.01],
  ['Two-color filter'],
  ['#toggle', 'colorOn', 'on'],
  ['#color', 'colorDark', 'dark parts'],
  ['#color', 'colorLight', 'light parts'],
  ['colorMix', 'strength', 0, 1, 0.01],
];
