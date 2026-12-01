// --------------------------------------------------------------
// HEADER: the menu at the top, shared by every page.
// It's written once here, instead of being copied into every HTML file.
//
// Where it sits and how it looks: src/styles/header.css
// What it says: content/text/en.json, under "nav"
// The page I'm on is shown in bold (the .is-active class). Which page that is
// comes from <body data-page="..."> in each HTML file.
// --------------------------------------------------------------

import { config } from '../config.js';

export function renderHeader() {
  // The empty <header id="site-header"> in the HTML that I fill in here.
  const header = document.getElementById('site-header');
  if (!header) return;

  const page = document.body.dataset.page; // 'home', 'software' or 'landscape'

  // Small helper functions. `(key) => ...` is a short way to write a function,
  // like `lambda key: ...` in Python.
  const href = (key) => `./${config.pages[key]}`; // 'software' becomes './software.html'
  // If this is the page I'm on, add the is-active class (bold) and tell
  // screen readers it's the current page. Otherwise add nothing.
  const active = (key) => (page === key ? ' is-active" aria-current="page' : '');

  // My name links back to the frontpage, so it's not shown on the frontpage itself.
  const name =
    page === 'home'
      ? ''
      : `<a class="place t-nav" id="nav-name" href="${href('home')}" data-text="nav.name"></a>`;

  // Writes the HTML into the header. The text inside the links is filled in
  // afterwards by content.js (that's what data-text is for).
  header.innerHTML = `
    ${name}
    <nav aria-label="Main">
      <a class="place t-nav align-right${active('software')}" id="nav-software"
         href="${href('software')}" data-text="nav.software" data-figma="44:651"></a>
      <a class="place t-nav align-right${active('landscape')}" id="nav-landscape"
         href="${href('landscape')}" data-text="nav.landscape" data-figma="44:381"></a>
    </nav>
  `;
}
