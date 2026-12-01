// Settings for Vite, the tool that runs the site while I work (`npm run dev`)
// and makes the finished site (`npm run build`).
// Every HTML page on the site has to be listed under `input`, otherwise it
// won't be included in the finished site.
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = import.meta.dirname; // the project folder

export default defineConfig({
  // './' makes all paths relative, so the finished site works wherever I put it
  // (GitHub Pages, Netlify or my own domain).
  base: './',

  // The local dev site runs on http://localhost:5173 and opens the browser by itself.
  server: { port: 5173, open: true },

  build: {
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        software: resolve(root, 'software.html'),
        landscape: resolve(root, 'landscape-architecture.html'),
        // a new page would be added like this:
        // newPage: resolve(root, 'new-page.html'),
      },
    },
  },
});
