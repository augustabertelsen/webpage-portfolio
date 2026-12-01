// --------------------------------------------------------------
// TEXT TUNER: the "text" tab of the B panel (dev only).
// Changes the font, weight + color of each kind of text live, by setting the
// CSS variables from tokens.css (--display-font, --display-color, ...).
// "Copy CSS" gives me the lines to paste into src/styles/tokens.css.
// --------------------------------------------------------------

// The kinds of text on the site (= the text styles in typography.css)
export const TEXT_STYLES = [
  { key: 'display', label: 'Big text', note: 'intro first + last line' },
  // size: true = this style also gets a size slider (--<key>-size in tokens.css)
  { key: 'display-accent', label: 'Big text, accent', note: 'landscape architect / software developer, project titles', size: true },
  { key: 'display-light', label: 'Big light text', note: 'not used right now' },
  // align: true = this style also gets an align menu and a "split long words" menu
  { key: 'body', label: 'Body text', note: 'bio, project descriptions', size: true, align: true },
  { key: 'nav', label: 'Nav', note: 'menu, name, "see full project"' },
  { key: 'small', label: 'Small text', note: 'contact links' },
  { key: 'caption', label: 'Captions', note: 'Location / Roskilde' },
];

// Fonts to choose from. npm fonts are loaded only when picked (here in dev).
// If I keep a non-Lilex font, I also enable its import in src/main.js.
export const FONTS = [
  { name: 'Lilex', css: "'Lilex', ui-monospace, monospace" },
  {
    name: 'Iosevka Charon Mono',
    css: "'Iosevka Charon Mono', ui-monospace, monospace",
    load: () => Promise.all([
      import('@fontsource/iosevka-charon-mono/400.css'),
      import('@fontsource/iosevka-charon-mono/700.css'),
    ]),
    mainImport: "import '@fontsource/iosevka-charon-mono/400.css'; (+ 700.css)",
  },
  {
    name: 'Inter',
    css: "'Inter', system-ui, sans-serif",
    load: () => Promise.all([import('@fontsource/inter/400.css'), import('@fontsource/inter/700.css')]),
    mainImport: "import '@fontsource/inter/400.css'; (+ 700.css)",
  },
  // My own handwriting font (typography.css, made with scripts/make_pen_font.py)
  { name: 'Augusta Pen (handwriting)', css: "'Augusta Pen', cursive" },
  { name: 'Helvetica / Arial (system)', css: "'Helvetica Neue', Helvetica, Arial, sans-serif" },
  { name: 'Georgia (system serif)', css: "Georgia, 'Times New Roman', serif" },
  { name: 'Courier (system mono)', css: "'Courier New', Courier, monospace" },
];

// Weights to choose from. Lilex and Augusta Pen have all three.
export const WEIGHTS = [
  { name: 'light', value: '300' },
  { name: 'regular', value: '400' },
  { name: 'bold', value: '700' },
];

const root = document.documentElement;

function toHex(color) {
  // computed colors can come back as rgb(...) -> make them #rrggbb for the color picker
  const m = color.match(/\d+(\.\d+)?/g);
  if (!color.startsWith('rgb') || !m) return color.trim();
  return '#' + m.slice(0, 3).map((n) => Math.round(+n).toString(16).padStart(2, '0')).join('');
}

function currentFont(key) {
  const value = getComputedStyle(root).getPropertyValue(`--${key}-font`).trim();
  const first = value.split(',')[0].replace(/['"]/g, '').trim();
  return FONTS.find((f) => f.css.toLowerCase().includes(first.toLowerCase()))?.name ?? FONTS[0].name;
}
// How much links grow on hover (--link-hover-scale in tokens.css)
function currentHoverScale() {
  return parseFloat(getComputedStyle(root).getPropertyValue('--link-hover-scale')) || 1;
}

function currentWeight(key) {
  return getComputedStyle(root).getPropertyValue(`--${key}-weight`).trim() || '400';
}

// Alignment and word splitting, for the styles that have the align menus
const ALIGNS = ['left', 'justify', 'center', 'right'];
const HYPHENS = [{ name: 'split long words', value: 'auto' }, { name: "don't split", value: 'none' }];
function currentVar(key, prop, fallback) {
  return getComputedStyle(root).getPropertyValue(`--${key}-${prop}`).trim() || fallback;
}

// Font size in px, for the styles that have a size slider
function currentSize(key) {
  return parseFloat(getComputedStyle(root).getPropertyValue(`--${key}-size`)) || 40;
}

function currentColor(key) {
  return toHex(getComputedStyle(root).getPropertyValue(`--${key}-color`).trim()) || '#000000';
}

export function textTabHtml() {
  const rows = TEXT_STYLES.map((t) => `
    <h3>${t.label} <span class="dev-panel__note">${t.note}</span></h3>
    <label><span>color</span><input type="color" list="dev-palette" data-text-color="${t.key}" value="${currentColor(t.key)}">
      <output data-text-out="${t.key}">${currentColor(t.key)}</output></label>
    <label><span>font</span><select data-text-font="${t.key}">${FONTS.map((f) =>
      `<option ${f.name === currentFont(t.key) ? 'selected' : ''}>${f.name}</option>`).join('')}</select><output></output></label>
    <label><span>weight</span><select data-text-weight="${t.key}">${WEIGHTS.map((w) =>
      `<option value="${w.value}" ${w.value === currentWeight(t.key) ? 'selected' : ''}>${w.name}</option>`).join('')}</select><output></output></label>
    ${t.size ? `<label><span>size (px)</span>
      <input type="range" data-text-size="${t.key}" min="16" max="96" step="1" value="${currentSize(t.key)}">
      <output data-text-size-out="${t.key}">${currentSize(t.key)}</output></label>
    <p class="dev-panel__hint">The line height stays the same, so the lines don't move. Much bigger and the lines start to touch.</p>` : ''}
    ${t.align ? `<label><span>align</span><select data-text-align="${t.key}">${ALIGNS.map((a) =>
      `<option ${a === currentVar(t.key, 'align', 'left') ? 'selected' : ''}>${a}</option>`).join('')}</select><output></output></label>
    <label><span>words</span><select data-text-hyphens="${t.key}">${HYPHENS.map((h) =>
      `<option value="${h.value}" ${h.value === currentVar(t.key, 'hyphens', 'auto') ? 'selected' : ''}>${h.name}</option>`).join('')}</select><output></output></label>
    <p class="dev-panel__hint">justify = every full line reaches both edges, with even spacing (justify.js). Splitting long words only works with left, center or right.</p>` : ''}
  `).join('');
  return `
    ${rows}
    <h3>Links on hover <span class="dev-panel__note">they turn bold and grow a little</span></h3>
    <label><span>enlarge</span>
      <input type="range" data-link-scale min="1" max="1.4" step="0.01" value="${currentHoverScale()}">
      <output data-link-scale-out>${currentHoverScale()}</output></label>
    <p class="dev-panel__hint">1 = no growing, 1.06 = 6% bigger. Hover a link to see it.</p>
    <footer>
      <button data-text-action="copy">Copy CSS</button>
      <button data-text-action="reset">Reset</button>
    </footer>
    <p class="dev-panel__hint">Paste copied CSS over the "Text styles" block (down to --link-hover-scale) in <code>src/styles/tokens.css</code>.</p>
  `;
}

export function bindTextTab(section) {
  section.addEventListener('input', (e) => {
    // the hover enlarge slider
    if (e.target.matches('[data-link-scale]')) {
      root.style.setProperty('--link-hover-scale', e.target.value);
      section.querySelector('[data-link-scale-out]').textContent = e.target.value;
      return;
    }
    // the size slider: sets --<style>-size in px
    if (e.target.dataset.textSize) {
      const k = e.target.dataset.textSize;
      root.style.setProperty(`--${k}-size`, `${e.target.value}px`);
      section.querySelector(`[data-text-size-out="${k}"]`).textContent = e.target.value;
      return;
    }
    const key = e.target.dataset.textColor;
    if (!key) return;
    root.style.setProperty(`--${key}-color`, e.target.value);
    section.querySelector(`[data-text-out="${key}"]`).textContent = e.target.value;
  });

  section.addEventListener('change', async (e) => {
    // the weight menu: sets --<style>-weight, which typography.css uses
    if (e.target.dataset.textWeight) {
      root.style.setProperty(`--${e.target.dataset.textWeight}-weight`, e.target.value);
      return;
    }
    // the align and word splitting menus: --<style>-align and --<style>-hyphens
    if (e.target.dataset.textAlign) {
      root.style.setProperty(`--${e.target.dataset.textAlign}-align`, e.target.value);
      return;
    }
    if (e.target.dataset.textHyphens) {
      root.style.setProperty(`--${e.target.dataset.textHyphens}-hyphens`, e.target.value);
      return;
    }
    const key = e.target.dataset.textFont;
    if (!key) return;
    const font = FONTS.find((f) => f.name === e.target.value);
    if (font.load) await font.load();
    root.style.setProperty(`--${key}-font`, font.css);
  });

  section.addEventListener('click', async (e) => {
    const action = e.target.dataset.textAction;
    if (action === 'copy') {
      const needs = new Set();
      const lines = TEXT_STYLES.flatMap((t) => {
        const font = FONTS.find((f) => f.name === section.querySelector(`[data-text-font="${t.key}"]`).value);
        if (font.mainImport) needs.add(`${font.name}: ${font.mainImport}`);
        const color = section.querySelector(`[data-text-color="${t.key}"]`).value;
        const weight = section.querySelector(`[data-text-weight="${t.key}"]`).value;
        const lines = [`  --${t.key}-font: ${font.css};`, `  --${t.key}-weight: ${weight};`, `  --${t.key}-color: ${color};`];
        if (t.size) lines.push(`  --${t.key}-size: ${section.querySelector(`[data-text-size="${t.key}"]`).value}px;`);
        if (t.align) {
          lines.push(`  --${t.key}-align: ${section.querySelector(`[data-text-align="${t.key}"]`).value};`);
          lines.push(`  --${t.key}-hyphens: ${section.querySelector(`[data-text-hyphens="${t.key}"]`).value};`);
        }
        return lines;
      });
      lines.push('', `  --link-hover-scale: ${section.querySelector('[data-link-scale]').value};`);
      let text = lines.join('\n');
      if (needs.size) text += `\n\n  /* also enable in src/main.js:\n     ${[...needs].join('\n     ')} */`;
      try {
        await navigator.clipboard.writeText(text);
        e.target.textContent = 'Copied!';
      } catch {
        e.target.textContent = 'See console';
      }
      console.log(text);
      setTimeout(() => (e.target.textContent = 'Copy CSS'), 1500);
    }
    if (action === 'reset') {
      TEXT_STYLES.forEach((t) => {
        root.style.removeProperty(`--${t.key}-font`);
        root.style.removeProperty(`--${t.key}-color`);
        root.style.removeProperty(`--${t.key}-weight`);
        if (t.align) {
          root.style.removeProperty(`--${t.key}-align`);
          root.style.removeProperty(`--${t.key}-hyphens`);
          section.querySelector(`[data-text-align="${t.key}"]`).value = currentVar(t.key, 'align', 'left');
          section.querySelector(`[data-text-hyphens="${t.key}"]`).value = currentVar(t.key, 'hyphens', 'auto');
        }
        if (t.size) {
          root.style.removeProperty(`--${t.key}-size`);
          section.querySelector(`[data-text-size="${t.key}"]`).value = currentSize(t.key);
          section.querySelector(`[data-text-size-out="${t.key}"]`).textContent = currentSize(t.key);
        }
        section.querySelector(`[data-text-weight="${t.key}"]`).value = currentWeight(t.key);
        const color = currentColor(t.key);
        section.querySelector(`[data-text-color="${t.key}"]`).value = color;
        section.querySelector(`[data-text-out="${t.key}"]`).textContent = color;
        section.querySelector(`[data-text-font="${t.key}"]`).value = currentFont(t.key);
      });
      root.style.removeProperty('--link-hover-scale');
      section.querySelector('[data-link-scale]').value = currentHoverScale();
      section.querySelector('[data-link-scale-out]').textContent = currentHoverScale();
    }
  });
}
