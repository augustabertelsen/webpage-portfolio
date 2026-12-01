// --------------------------------------------------------------
// FILTER PRESETS: named "design styles" for ALL images at once.
// Pick the active one in src/config.js -> filters.preset.
// Try them live in the browser console: portfolio.setFilter('duotone')
//
// Every setting is optional. Anything left out = no effect.
//
//   css        CSS filter chain on the image itself
//              e.g. 'grayscale(1) contrast(1.2) brightness(0.95) blur(0px) saturate(1)'
//   duotone    map dark->light tones to two colors: { dark: '#hex', light: '#hex' }
//   overlay    a color or gradient laid on top: 'linear-gradient(...)' or '#ff0000'
//   blend      how the overlay mixes: 'multiply' | 'screen' | 'overlay' | 'color' ...
//   overlayOpacity  0..1
//   lineWidth  frame line around each image, e.g. '2px'
//   lineColor  color of that line
//   apply(el)  custom JS per image box: for future canvas/SVG effects
//              (halftone, line drawing, dithering...). Runs once per image.
// --------------------------------------------------------------

export const presets = {
  // The default: no changes at all.
  none: {},

  // -- Examples to start from (not in use yet) --

  mono: {
    css: 'grayscale(1) contrast(1.15)',
  },

  duotone: {
    duotone: { dark: '#1a1a1a', light: '#e8e2d4' },
  },

  'gradient-wash': {
    overlay: 'linear-gradient(180deg, rgba(255,255,255,0) 40%, rgba(0,60,40,0.6) 100%)',
    blend: 'multiply',
  },

  framed: {
    css: 'grayscale(0.3)',
    lineWidth: '2px',
    lineColor: '#000000',
  },
};
