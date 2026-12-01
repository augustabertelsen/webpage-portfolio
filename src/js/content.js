// --------------------------------------------------------------
// CONTENT: fills the HTML with the text, links and images from src/content/.
//
// In the HTML I only write keys, never the actual text:
//   data-text="home.intro"     the text comes from content/text/<language>.json
//   data-link="github"         the URL comes from content/links.json (on <a> tags)
//   data-img="bachelor.hero"   the image comes from content/images.json (on image boxes)
//   data-img-cycle="a, b, c"   several images in one box, shown one at a time
//                              (the switching itself is in image-cycle.js)
//
// This keeps the words separate from the layout, so I can change the text
// without touching the HTML, and later add a Danish version.
// --------------------------------------------------------------

import { config } from '../config.js';
import links from '../content/links.json';   // a JSON file imports as a normal object (like a dict)
import images from '../content/images.json';

// Loads every language file in content/text/ automatically (en.json, da.json, ...).
// The result is an object like { '../content/text/en.json': {...}, '../content/text/da.json': {...} }
const languages = import.meta.glob('../content/text/*.json', { eager: true, import: 'default' });

// Gets the texts for one language. `?? {}` means "or an empty object if it doesn't exist".
const texts = (lang) => languages[`../content/text/${lang}.json`] ?? {};

// Which language to show: ?lang=da in the address wins, otherwise the default from config.js.
export function getLanguage() {
  const fromUrl = new URLSearchParams(location.search).get('lang');
  return fromUrl || config.defaultLanguage;
}

// Finds a value from a dotted key, like going down through nested dictionaries.
// "home.contact.email" means texts["home"]["contact"]["email"].
// If any step is missing it returns undefined instead of crashing.
function lookup(obj, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), obj);
}

// Gets one text. If it's missing in the chosen language, it falls back to English.
// If it's missing everywhere, I see the key in [brackets] while I work, so I notice.
export function t(key) {
  const lang = getLanguage();
  const value = lookup(texts(lang), key) ?? lookup(texts('en'), key);
  if (value === undefined) {
    if (import.meta.env.DEV) console.warn(`[content] missing text key: "${key}"`);
    return import.meta.env.DEV ? `[${key}]` : '';
  }
  return value;
}

// Every element with data-text gets its text.
// querySelectorAll('[data-text]') finds all elements that have that attribute.
// el.dataset.text reads the value of data-text="...".
function fillTexts(root) {
  root.querySelectorAll('[data-text]').forEach((el) => {
    el.textContent = t(el.dataset.text);
  });
}

// Every <a data-link="..."> gets its URL from links.json.
function fillLinks(root) {
  root.querySelectorAll('[data-link]').forEach((el) => {
    const url = links[el.dataset.link];
    if (url) {
      el.setAttribute('href', url);
      // Links to other websites (starting with http:// or https://) open in a new tab.
      if (/^https?:\/\//.test(url)) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer'); // a safety setting for new-tab links
      }
      el.classList.remove('link-empty');
    } else {
      // No URL yet: the text still shows, it just isn't clickable.
      el.removeAttribute('href');
      el.classList.add('link-empty');
      if (import.meta.env.DEV) console.info(`[links] no URL yet for "${el.dataset.link}"`);
    }
  });
}

// Makes one <img> element for an entry from images.json.
function makeImg(entry, box) {
  const img = document.createElement('img');                  // make a new <img> element
  img.src = `${import.meta.env.BASE_URL}images/${entry.src}`; // files live in public/images/
  img.alt = entry.alt ?? '';
  // 'lazy' = only load the image when it's about to be scrolled into view.
  // Images that slide in (data-reveal) or switch (data-img-cycle) load straight
  // away instead, so they're ready before they show and don't pop up late.
  const eager = box.hasAttribute('data-reveal') || box.hasAttribute('data-img-cycle');
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';  // don't block the page while the image is being prepared
  return img;
}

// Every image box with data-img gets its image, if images.json has a file name for it.
function fillImages(root) {
  root.querySelectorAll('[data-img]').forEach((box) => {
    const entry = images[box.dataset.img];
    if (!entry || !entry.src) return; // no file yet: it stays a black placeholder box
    box.replaceChildren(makeImg(entry, box)); // put the image inside the box
    box.classList.add('has-image');
    // "fit": "contain" in images.json shows the whole image instead of cropping it
    // (the CSS for it is in media.css)
    if (entry.fit) box.dataset.fit = entry.fit;
  });

  // Boxes with several images (data-img-cycle="key1, key2, key3"): all of them go
  // in the box, on top of each other. The first one starts as the visible one
  // (class "is-current"). image-cycle.js then moves "is-current" along.
  root.querySelectorAll('[data-img-cycle]').forEach((box) => {
    const entries = box.dataset.imgCycle
      .split(',')                     // "a, b, c" -> ["a", " b", " c"]
      .map((key) => images[key.trim()])
      .filter((entry) => entry && entry.src); // skip keys with no file
    if (!entries.length) return;
    const imgs = entries.map((entry) => makeImg(entry, box));
    imgs[0].classList.add('is-current');
    box.replaceChildren(...imgs); // `...` spreads the list out: replaceChildren(img1, img2, img3)
    box.classList.add('has-image');
    if (entries[0].fit) box.dataset.fit = entries[0].fit;
  });
}

// Called once from main.js. `root = document` means: if nothing is passed in,
// use the whole page (a default value, like `def f(root=document)` in Python).
export function fillContent(root = document) {
  document.documentElement.lang = getLanguage(); // tells the browser which language the page is in
  fillTexts(root);
  fillLinks(root);
  fillImages(root);
}
