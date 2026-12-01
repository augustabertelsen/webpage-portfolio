// --------------------------------------------------------------
// PAGE TRANSITIONS: switching pages without reloading.
//
// Normally, clicking a link loads a whole new page: everything disappears and is
// built again, so the background and the menu flash. Instead, when I click a link
// to one of my own pages, this file:
//   1. fetches the new page's HTML in the background (like downloading a file)
//   2. takes only its <main> part (the content) out of it
//   3. slides the old content out while the new content slides in. Going further
//      along my pages it slides to the left, going back toward the frontpage it
//      slides to the right (see slideDirection below)
//   4. updates the address bar, the tab title and the menu (the bold item)
// The background canvas and the menu are never removed, so they stay completely
// still. The browser's back and forward buttons still work.
//
// Settings: src/config.js, pageTransition.
// If anything goes wrong (for example the page can't be fetched), it falls back to
// a normal page load, so a link always works.
// --------------------------------------------------------------

import { config } from '../config.js';
import { renderHeader } from './header.js';
import { fillContent } from './content.js';
import { refreshGridOverlay } from './grid-overlay.js';
import { initReveal } from './motion/reveal.js';
import { syncLegends } from './image-cycle.js';
import { justifyAll } from './justify.js';

let busy = false; // true while a transition is running, so double clicks are ignored

// Is this a link to one of my own pages (index.html, software.html, ...)?
function isMyPage(url) {
  if (url.origin !== location.origin) return false; // another website
  const file = url.pathname.split('/').pop() || 'index.html';
  return Object.values(config.pages).includes(file);
}

// The slide distance in px. 'screen' means the width of the browser window,
// so the old content slides all the way out of view.
function slideDistance(t) {
  return t.distance === 'screen' ? window.innerWidth : Number(t.distance) || 0;
}

// Fetches a page and gives back the parts I need from it.
async function loadPage(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`could not load ${url}`);
  const html = await response.text();
  // DOMParser turns the HTML text into a document I can search in,
  // without showing it anywhere.
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const main = doc.querySelector('main');
  const page = doc.body.dataset.page;
  if (!main || !page) throw new Error(`${url} has no <main> or data-page`);
  const description = doc.querySelector('meta[name="description"]')?.content;
  return { main, page, title: doc.title, description };
}

// Slides the old content out and the new content in, at the same time.
// direction 1 = old goes out on the left, new comes in from the right.
// direction -1 = old goes out on the right, new comes in from the left.
// extra = other elements that should move with the content:
//   extra.leaving  slide out together with the old content
//   extra.coming   slide in together with the new content
// (used for my name in the menu, which is only on some pages)
async function slide(oldMain, newMain, direction, extra = { leaving: [], coming: [] }) {
  const t = config.pageTransition;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || t.duration <= 0) return; // just swap, no animation

  const d = slideDistance(t) * direction;
  const fadeTo = 1 - (t.fade ?? 0); // fade 0 = no fading, 1 = fade out completely
  const timing = { duration: t.duration, easing: t.easing, fill: 'forwards' };

  // element.animate() is the browser's built-in animation tool (the Web Animations API).
  // It moves things with transform, which never changes the layout.
  const outFrames = [{ transform: 'translateX(0)', opacity: 1 }, { transform: `translateX(${-d}px)`, opacity: fadeTo }];
  const inFrames = [{ transform: `translateX(${d}px)`, opacity: fadeTo }, { transform: 'translateX(0)', opacity: 1 }];
  const out = [oldMain, ...extra.leaving].map((el) => el.animate(outFrames, timing));
  const into = [newMain, ...extra.coming].map((el) => el.animate(inFrames, timing));
  // `await ... finished` waits until the animations are done (like waiting for threads to finish).
  await Promise.all([...out, ...into].map((a) => a.finished));
  into.forEach((a) => a.cancel()); // remove the animations' leftover styles from what came in
}

// Which way to slide. My pages have an order: the order they're listed in
// config.pages (home, software, landscape). Going to a page further along the
// list slides to the left (old content leaves on the left, new comes in from the
// right). Going back toward the frontpage slides to the right.
//   home -> software, home -> landscape, software -> landscape:  1 (to the left)
//   software -> home, landscape -> home, landscape -> software: -1 (to the right)
function slideDirection(fromPage, toPage) {
  const order = Object.keys(config.pages);
  return order.indexOf(toPage) >= order.indexOf(fromPage) ? 1 : -1;
}

// Goes to another of my pages. push = add it to the browser history
// (false when the back/forward button was used, the browser already did that).
async function goTo(url, { push = true } = {}) {
  if (busy) return;
  busy = true;
  try {
    const next = await loadPage(url.href);

    // A page with a different background can't keep the current one, so it loads normally.
    const current = document.body.dataset.page;
    const direction = slideDirection(current, next.page);
    if (config.backgrounds?.[next.page] !== config.backgrounds?.[current]) {
      location.href = url.href;
      return;
    }

    const oldMain = document.querySelector('main');
    // Copy the new <main> into this page and fill in its text, links and images.
    const newMain = document.importNode(next.main, true);
    fillContent(newMain);
    syncLegends(newMain); // bold the right line under a switching image box straight away

    // Update everything around the content. Setting body data-page also
    // changes the page height (each page sets --page-h in its CSS file).
    if (push) history.pushState({}, '', url.href);
    document.title = next.title;
    if (next.description) document.querySelector('meta[name="description"]')?.setAttribute('content', next.description);
    document.body.dataset.page = next.page;
    // Tell the rest of the site the page changed (a "custom event", like firing
    // an event in Java). The background listens for it, to redraw its areas.
    document.dispatchEvent(new CustomEvent('portfolio:pagechange'));
    window.scrollTo(0, 0);

    // The menu: rebuilt so the bold item (and my name, which isn't on the
    // frontpage) matches the new page. The text is the same, so it doesn't move.
    // My name is the exception: it's only on the software and landscape pages,
    // so it slides with the content when it comes or goes:
    //   to the software/landscape page from the frontpage: it comes in with the new content
    //   to the frontpage: a copy of it stays on screen and leaves with the old content
    const header = document.getElementById('site-header');
    const oldName = document.getElementById('nav-name');
    const leavingName = oldName?.cloneNode(true); // a copy (like .clone() in Java), the real one is replaced below
    // its exact place, measured now, before the menu is rebuilt and the original is gone
    const namePlace = oldName && { left: getComputedStyle(oldName).left, top: getComputedStyle(oldName).top };
    renderHeader();
    fillContent(header);
    const newName = document.getElementById('nav-name');
    const extra = { leaving: [], coming: [] };
    if (newName && !oldName) extra.coming.push(newName);
    if (oldName && !newName && leavingName) {
      leavingName.removeAttribute('id');               // ids must be unique, and it's only a copy
      leavingName.setAttribute('aria-hidden', 'true'); // screen readers ignore it
      leavingName.style.pointerEvents = 'none';        // can't be clicked while it slides away
      leavingName.style.left = namePlace.left; // keep its exact place (the copy has no id,
      leavingName.style.top = namePlace.top;   // so the CSS rule for #nav-name doesn't reach it)
      header.append(leavingName);
      extra.leaving.push(leavingName);
    }

    // Both contents are on the page for a moment while they slide past each other.
    oldMain.after(newMain);
    justifyAll(newMain); // the new page's body text, now that it's on the page and has a size

    // Start the reveal effects (data-reveal) in the new content. Only when the
    // motion system is running (it adds .motion-ready to <html>), otherwise
    // the elements are simply shown.
    if (document.documentElement.classList.contains('motion-ready')) initReveal(newMain);
    await slide(oldMain, newMain, direction, extra);
    oldMain.remove();
    extra.leaving.forEach((el) => el.remove()); // the copy of my name is done

    refreshGridOverlay(); // the new page has its own height
  } catch (err) {
    console.warn('[page transition] falling back to a normal page load', err);
    location.href = url.href;
  } finally {
    busy = false;
  }
}

export function initPageTransitions() {
  if (!config.pageTransition?.enabled) return;

  // I handle the scroll position myself (back to the top on every switch).
  history.scrollRestoration = 'manual';

  // Listen for clicks anywhere on the page (one listener instead of one per link).
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href]');
    if (!link || link.target === '_blank') return;
    // Cmd/Ctrl/Shift-click means "open in a new tab/window": let the browser do that.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const url = new URL(link.href);
    if (!isMyPage(url)) return;
    e.preventDefault(); // stop the normal page load
    if (url.pathname === location.pathname) return; // already on that page
    goTo(url);
  });

  // The browser's back and forward buttons.
  // They slide the same way as clicking, depending on which page I end up on.
  window.addEventListener('popstate', () => goTo(new URL(location.href), { push: false }));
}
