# Webpage portfolio

The code for my portfolio website, which I designed in Figma and built myself.
It's a static site: plain HTML, CSS and JavaScript, with [Vite](https://vitejs.dev) to run and build it.

**This repository shows the code only.** My images, drawings, fonts, background
images and reference material are not included, so the site won't look complete
if you run it from here.

## What's in it

- **Layout from Figma, 1:1.** Every element is placed on the same 8-column grid as
  my Figma file (`src/styles/grid.css`, `src/styles/pages/`).
- **Content separate from layout.** All text, links and image names live in JSON
  files (`src/content/`), so the HTML only holds keys.
- **A WebGL background** (`src/js/background/`): a layered stripes image drawn on the
  graphics card, with a cursor effect, lines snapped to the grid gaps, a background
  area with its own look, and a hand-drawn line layer on top.
- **Page transitions without reloading** (`src/js/page-transitions.js`): the content
  slides while the background and menu stay put.
- **Even justified text** (`src/js/justify.js`): my own line breaking for narrow
  monospaced columns, spreading the space over letters and words.
- **A design panel** for working on the site (press `B` while it runs locally):
  live sliders for the background, images, line and text, with the palette.
  It's only in the development version, never on the published site.
- **Python scripts** (`scripts/`): splitting a background image into layers,
  making see-through PNGs from drawings, tracing a drawn line into points,
  making my own handwriting font from an open source font, and making small web
  versions of images.

## Running it

```bash
npm install
npm run dev
```

The site opens on http://localhost:5173.
