// --------------------------------------------------------------
// MY DESIGN PANEL (press B). Only exists while I work on the site (npm run dev),
// it's never part of the published site.
//
// At the top: the Figma grid switch and my color palette.
// Then three tabs:
//   background  sliders for the page's background. "Copy settings" copies them
//               so I can paste them into src/config.js (backgrounds.<page>).
//   areas       one tab per background area (backgroundAreas in config.js), for
//               example "grey area": its own colors and opacity, on top of the
//               same moving background. The rows are AREA_TUNER in stripes.js.
//   line        the line layer on top of the background (line-layer.js): color,
//               opacity, thickness, curvature, softness, placement.
//   images      zoom amounts and color filters for my images. "Copy settings"
//               copies them for the images block in src/config.js. The list
//               of sliders is IMAGES_TUNER in src/js/image-look.js.
//   text        color and font for each kind of text (that part is in text-tuner.js).
// Everything changes live. Reloading the page goes back to what's saved in the files.
//
// The sliders for the background tab come from a list in each background file
// (STRIPES_TUNER in stripes.js, RIPPLES_TUNER in ripples.js). Each row in that
// list is one of these:
//   ['Heading']                               section title
//   [key, label, min, max, step]              slider
//   ['#color', key, label]                    color picker
//   ['#colors', key]                          list of gradient stops (color + position)
//   ['#toggle', key, label]                   on/off checkbox
//   ['#select', key, label, [options]]        dropdown
// --------------------------------------------------------------

import { setGrid } from '../grid-overlay.js';
import { config } from '../../config.js';
import { textTabHtml, bindTextTab } from '../text-tuner.js';
import { applyImageLook, IMAGES_TUNER } from '../image-look.js';
import { startImageCycle } from '../image-cycle.js';
import { AREA_TUNER, AREA_KEYS } from './stripes.js';
import { redrawLineLayer, LINE_TUNER } from './line-layer.js';

function rowHtml(settings, row) {
  const [kind, key, label, extra] = row;
  switch (kind) {
    case '#color':
      return `<label><span>${label}</span><input type="color" list="dev-palette" data-key="${key}" value="${settings[key]}">
              <output data-out="${key}">${settings[key]}</output></label>`;
    case '#colors':
      return settings[key].map((stop, i) => `
        <label class="dev-panel__stop">
          <input type="color" list="dev-palette" data-key="${key}.${i}.color" value="${stop.color}">
          <input type="range" data-key="${key}.${i}.at" min="0" max="1" step="0.01" value="${stop.at}">
          <output data-out="${key}.${i}.at">${stop.at}</output>
        </label>`).join('');
    case '#toggle':
      return `<label><span>${label}</span><input type="checkbox" data-key="${key}" ${settings[key] ? 'checked' : ''}><output></output></label>`;
    case '#select':
      return `<label><span>${label}</span><select data-key="${key}">${extra
        .map((o) => `<option ${o === settings[key] ? 'selected' : ''}>${o}</option>`).join('')}</select><output></output></label>`;
    default:
      if (row.length === 1) return `<h3>${kind}</h3>`;
      // slider: [key, label, min, max, step]
      return `
        <label>
          <span>${row[1]}</span>
          <input type="range" data-key="${row[0]}" min="${row[2]}" max="${row[3]}" step="${row[4]}" value="${settings[row[0]]}">
          <output data-out="${row[0]}">${settings[row[0]]}</output>
        </label>`;
  }
}

// "shapeColors.2.at" -> settings.shapeColors[2].at
function setPath(obj, path, value) {
  const parts = path.split('.');
  const last = parts.pop();
  parts.reduce((o, p) => o[p], obj)[last] = value;
}
function getPath(obj, path) {
  return path.split('.').reduce((o, p) => o[p], obj);
}

function readInput(input) {
  if (input.type === 'range') return parseFloat(input.value);
  if (input.type === 'checkbox') return input.checked;
  return input.value;
}
function writeInput(input, value) {
  if (input.type === 'checkbox') input.checked = !!value;
  else input.value = value;
}

/**
 * The B panel. Tabs at the top: "background · <type>" (only on pages that have
 * a background) and "text" (every page). Grid switch + palette are shared.
 * bg = { settings, schema, onChange } or null.
 */
export function initTuner(bg) {
  const settings = bg?.settings ?? {};
  const schema = bg?.schema ?? [];

  // The tabs with sliders, each with its own settings object. When a slider
  // changes, the panel finds which tab it's in and updates that tab's
  // settings, then calls its onChange so the page redraws.
  // `original` is a copy of how things were when the page loaded (for Reset).
  // copyAs says how "Copy settings" should write it, and where to paste it.
  const models = {
    bg: {
      settings,
      onChange: bg?.onChange ?? (() => {}),
      original: structuredClone(settings),
      copyAs: (s) => JSON.stringify(s, null, 2),
    },
    // one model per background area: area0, area1, ...
    ...Object.fromEntries((bg ? config.backgroundAreas ?? [] : []).map((area, i) => [`area${i}`, {
      settings: area,
      onChange: bg.onChange, // same redraw as the main background
      original: structuredClone(area),
      copyAs: (s) => `${JSON.stringify(s, null, 2)},`,
    }])),
    line: {
      settings: config.lineLayer,
      onChange: () => redrawLineLayer(config.lineLayer),
      original: structuredClone(config.lineLayer),
      copyAs: (s) => `lineLayer: ${JSON.stringify(s, null, 2).replace(/\n/g, '\n  ')},`,
    },
    images: {
      settings: config.images,
      onChange: () => { applyImageLook(config.images); startImageCycle(config.images); },
      original: structuredClone(config.images),
      copyAs: (s) => `images: ${JSON.stringify(s, null, 2).replace(/\n/g, '\n  ')},`,
    },
  };
  const panel = document.createElement('aside');
  panel.className = 'dev-panel';
  panel.hidden = true;
  panel.innerHTML = `
    <header>
      <nav class="dev-panel__tabs">
        ${bg ? `<button type="button" data-tab-btn="bg">background · ${settings.type}</button>` : ''}
        ${bg ? (config.backgroundAreas ?? []).map((area, i) =>
          `<button type="button" data-tab-btn="area${i}">${area.name}</button>`).join('') : ''}
        ${bg ? '<button type="button" data-tab-btn="line">line</button>' : ''}
        <button type="button" data-tab-btn="images">images</button>
        <button type="button" data-tab-btn="text">text</button>
      </nav>
      <span>B to hide</span>
    </header>
    <label class="dev-panel__grid"><span>Figma grid (G)</span><input type="checkbox" data-grid-toggle><output></output></label>
    <h3>Palette</h3>
    <div class="dev-panel__palette">${(config.palette ?? []).map((c) =>
      `<button type="button" class="dev-panel__swatch" data-swatch="${c}" title="${c}" style="background:${c}"></button>`).join('')}</div>
    <p class="dev-panel__hint dev-panel__palette-hint">Click a color field below (it gets an outline), then a swatch.</p>
    <datalist id="dev-palette">${(config.palette ?? []).map((c) => `<option value="${c}"></option>`).join('')}</datalist>
    ${bg ? `<section data-tab="bg">
      ${schema.map((row) => rowHtml(settings, row)).join('')}
      <footer>
        <button data-action="copy">Copy settings</button>
        <button data-action="reset">Reset</button>
      </footer>
      <p class="dev-panel__hint">Paste copied settings over the background block at the top of <code>src/config.js</code> (it's used on every page).</p>
    </section>` : ''}
    ${bg ? (config.backgroundAreas ?? []).map((area, i) => `<section data-tab="area${i}">
      <p class="dev-panel__hint">A part of the background on the ${area.page} page (x ${area.x}, y ${area.y}, ${area.w} x ${area.h}) with its own look. The movement is shared with the main background.</p>
      <div data-rows>${AREA_TUNER.map((row) => rowHtml(area, row)).join('')}</div>
      <footer>
        <button data-action="copy">Copy settings</button>
        <button data-action="reset">Reset</button>
      </footer>
      <footer>
        <button data-action="match-main">Same look as the main background</button>
      </footer>
      <p class="dev-panel__hint">"Reset" goes back to what's saved in config.js. "Same look as the main background" copies the main background's current look into the area (colors, opacity, hexagons, grain), so it can't be seen until I change something. Its place, area opacity and soft edges stay.</p>
      <p class="dev-panel__hint">Paste copied settings over this area's <code>{ ... },</code> block in <code>backgroundAreas</code> in <code>src/config.js</code>.</p>
    </section>`).join('') : ''}
    ${bg ? `<section data-tab="line">
      <p class="dev-panel__hint">The hand-drawn line on top of the background, on every page. Its own settings, separate from the background and the areas.</p>
      ${LINE_TUNER.map((row) => rowHtml(config.lineLayer, row)).join('')}
      <footer>
        <button data-action="copy">Copy settings</button>
        <button data-action="reset">Reset</button>
      </footer>
      <p class="dev-panel__hint">Paste copied settings over the <code>lineLayer: { ... },</code> block in <code>src/config.js</code>.</p>
    </section>` : ''}
    <section data-tab="images">
      ${IMAGES_TUNER.map((row) => rowHtml(config.images, row)).join('')}
      <p class="dev-panel__hint">Zoom: 1.3 = 30% bigger. It works on image boxes with data-hover-zoom. The isometrics don't have it right now, so this slider doesn't show anywhere at the moment. "apply to" picks which images the look and the two-color filter are used on.</p>
      <footer>
        <button data-action="copy">Copy settings</button>
        <button data-action="reset">Reset</button>
      </footer>
      <p class="dev-panel__hint">Paste copied settings over the <code>images: { ... },</code> block in <code>src/config.js</code>.</p>
    </section>
    <section data-tab="text">${textTabHtml()}</section>
  `;
  document.body.append(panel);
  // After a reload the browser likes to put back what menus and sliders were set
  // to before ("form restore"). That would show old values that aren't what the
  // page uses. So every field is set back to the value it was built with.
  panel.querySelectorAll('select').forEach((sel) => {
    const chosen = [...sel.options].find((o) => o.defaultSelected);
    if (chosen) sel.value = chosen.value;
  });
  panel.querySelectorAll('input').forEach((input) => {
    if (input.type === 'checkbox') input.checked = input.defaultChecked;
    else input.value = input.defaultValue;
  });
  bindTextTab(panel.querySelector('[data-tab="text"]'));

  // Tabs (remembers the last one I used)
  const showTab = (name) => {
    panel.querySelectorAll('[data-tab]').forEach((sec) => { sec.hidden = sec.dataset.tab !== name; });
    panel.querySelectorAll('[data-tab-btn]').forEach((b) => b.classList.toggle('is-active', b.dataset.tabBtn === name));
    try { localStorage.setItem('portfolio:panelTab', name); } catch { /* ignore */ }
  };
  let startTab = bg ? 'bg' : 'text';
  try { const saved = localStorage.getItem('portfolio:panelTab'); if (panel.querySelector(`[data-tab="${saved}"]`)) startTab = saved; } catch { /* ignore */ }
  showTab(startTab);
  panel.addEventListener('click', (e) => { if (e.target.dataset.tabBtn) showTab(e.target.dataset.tabBtn); });

  // Grid overlay switch: not a background setting, so it's not in "Copy settings".
  const gridBox = panel.querySelector('[data-grid-toggle]');
  const syncGrid = () => { gridBox.checked = document.documentElement.classList.contains('show-grid'); };
  syncGrid();
  gridBox.addEventListener('change', () => setGrid(gridBox.checked));
  new MutationObserver(syncGrid).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] }); // G key

  // Palette: swatches apply to the "target" color field = the one I clicked last
  // (clicking a field's name selects it without opening the color picker).
  let target = panel.querySelector('input[type="color"]');
  const markTarget = (input) => {
    panel.querySelectorAll('input[type="color"]').forEach((el) => el.classList.toggle('is-target', el === input));
    target = input;
  };
  if (target) markTarget(target);
  panel.addEventListener('pointerdown', (e) => {
    const input = e.target.closest('label')?.querySelector('input[type="color"]');
    if (input) markTarget(input);
  });
  panel.addEventListener('click', (e) => {
    const color = e.target.dataset?.swatch;
    if (!color || !target) return;
    target.value = color;
    target.dispatchEvent(new Event('input', { bubbles: true })); // same path as using the picker
  });

  // Which tab (and so which settings) an element in the panel belongs to.
  // closest() walks up to the <section data-tab="...">.
  const modelOf = (el) => {
    const section = el.closest('[data-tab]');
    return section ? [section, models[section.dataset.tab]] : [null, null];
  };

  const update = (e) => {
    const key = e.target.dataset.key;
    if (!key) return;
    const [section, model] = modelOf(e.target);
    if (!model) return;
    const value = readInput(e.target);
    setPath(model.settings, key, value);
    const out = section.querySelector(`[data-out="${key}"]`);
    if (out) out.textContent = value;
    model.onChange();
  };
  panel.addEventListener('input', update);
  panel.addEventListener('change', update); // checkboxes + dropdowns

  panel.addEventListener('click', async (e) => {
    const action = e.target.dataset.action;
    if (!action) return;
    const [section, model] = modelOf(e.target);
    if (!model) return;
    if (action === 'copy') {
      const text = model.copyAs(model.settings);
      try {
        await navigator.clipboard.writeText(text);
        e.target.textContent = 'Copied!';
      } catch {
        e.target.textContent = 'See console';
      }
      console.log(text);
      setTimeout(() => (e.target.textContent = 'Copy settings'), 1500);
    }
    if (action === 'match-main') {
      // Copy every look setting from the main background into the area.
      // structuredClone makes a real copy (like .clone() in Java), so changing
      // the area's colors later doesn't change the main background's too.
      for (const key of AREA_KEYS) model.settings[key] = structuredClone(models.bg.settings[key]);
      // Draw the rows again: the main background can have a different number
      // of color stops, so just updating the existing inputs isn't enough.
      section.querySelector('[data-rows]').innerHTML = AREA_TUNER.map((row) => rowHtml(model.settings, row)).join('');
      model.onChange();
    }
    if (action === 'reset') {
      Object.assign(model.settings, structuredClone(model.original));
      section.querySelectorAll('[data-key]').forEach((input) => {
        const v = getPath(model.settings, input.dataset.key);
        writeInput(input, v);
        const out = section.querySelector(`[data-out="${input.dataset.key}"]`);
        if (out) out.textContent = v;
      });
      model.onChange();
    }
  });

  window.addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input[type="text"], textarea, select, [contenteditable]');
    if (!typing && !e.metaKey && !e.ctrlKey && e.key.toLowerCase() === 'b') panel.hidden = !panel.hidden;
  });
}
