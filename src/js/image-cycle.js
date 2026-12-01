// --------------------------------------------------------------
// IMAGE CYCLE: boxes with several images (data-img-cycle in the HTML) show
// them one at a time, and switch to the next one every so often:
// 1, 2, 3, back to 1, and so on.
//
// content.js puts all the images in the box, on top of each other, and
// marks the first one with the class "is-current". CSS (media.css) shows
// only the "is-current" one. This file moves "is-current" to the next
// image on a timer, and CSS fades between them.
//
// Settings in config.js (images), also in the B panel:
//   cycleInterval   ms between switches (1000 = every second)
//   cycleFade       seconds the fade between two images takes (0 = a hard switch)
//
// Legends: a list with data-cycle-legend="<id of the box>" follows the box.
// Its line number N gets the class "is-current" (bold) while image N shows.
// --------------------------------------------------------------

import { config } from '../config.js';

let timer = null;

// Makes every legend's bold line match the image its box is showing.
// Exported so page-transitions.js can call it for a page that just slid in.
export function syncLegends(root = document) {
  root.querySelectorAll('[data-cycle-legend]').forEach((list) => {
    // Look inside root first: right after a page slide, the new content isn't
    // on the page yet, so document.getElementById wouldn't find the box.
    const id = list.dataset.cycleLegend;
    const box = root.querySelector?.(`#${id}`) ?? document.getElementById(id);
    if (!box) return;
    const now = [...box.querySelectorAll('img')].findIndex((img) => img.classList.contains('is-current'));
    // toggle(name, on) adds the class when `on` is true and removes it otherwise
    [...list.children].forEach((line, i) => line.classList.toggle('is-current', i === now));
  });
}

// Moves every cycling box on the page one image along.
function nextImage() {
  // Looked up again every time, so it also works for boxes that arrive later
  // (for example after sliding over from another page).
  document.querySelectorAll('[data-img-cycle]').forEach((box) => {
    const imgs = [...box.querySelectorAll('img')]; // [...] turns the result into a normal array
    if (imgs.length < 2) return;
    const now = imgs.findIndex((img) => img.classList.contains('is-current'));
    const next = (now + 1) % imgs.length; // % = remainder, so after the last one it's 0 again
    imgs[now]?.classList.remove('is-current');
    imgs[next].classList.add('is-current');
  });
  syncLegends();
}

// Starts (or restarts) the timer. The B panel calls this again when I move
// the speed slider, so the new speed is used straight away.
export function startImageCycle(s = config.images) {
  clearInterval(timer); // stop the old timer first, so there are never two
  document.documentElement.style.setProperty('--cycle-fade', `${s.cycleFade ?? 1}s`);
  // setInterval runs nextImage over and over, every cycleInterval ms
  // (like a scheduled task in Java).
  timer = setInterval(nextImage, s.cycleInterval ?? 2000);
  syncLegends(); // bold the first line straight away, not only after the first switch
}
