# Digital portfolio

The project includes the code for my portfolio website, which shows my coding projects and my bachelor's project in landscape architecture. I designed it in Figma and built it in code, iteratively going back and forth between the two. This is my first project working with building a website. The project has also been a chance to explore how I can work side by side with claude code, combining my own programming skills with learning how to use generative AI well in my work. 

See the website: https://portfolio-augustasb.netlify.app/

It's a static site: plain HTML, CSS and JavaScript, with [Vite](https://vitejs.dev) to run and build it.

This repository shows the code only. My images, drawings, fonts and reference material are not included, so the site won't look complete if you run it from here. The project is ongoing, and I'll keep exploring new effects and tools.

## What's in it

Design and code
- Layout built 1:1 from Figma on an 8-column grid, kept in sync as the design changed (`src/styles/`)
- All text, links and image names in JSON files, separate from the layout (`src/content/`)

Typography
- My own handwriting font, Augusta Pen, made from the open source font Comforter Brush with a Python script, in light, regular and bold
- Justified text for narrow columns, with my own line breaking (`src/js/justify.js`)

Motion
- A WebGL background with a cursor effect, lines that sit in the grid gaps, and an area with its own colors (`src/js/background/`)
- Page transitions without reloading: the content slides, the background and menu stay put (`src/js/page-transitions.js`)
- Images that crossfade from one to the next

Tools
- A design panel with live sliders for the background, line, images and text (press B while it runs locally)
- Python scripts for splitting images into layers, making drawings see-through, tracing lines, making the font and making small web images (`scripts/`)

Publishing
- A private repository for everything, and this public one for the code, filled by a publish script
- Hosted on Netlify

## Running it

```bash
npm install
npm run dev
```

The site opens on http://localhost:5173.
