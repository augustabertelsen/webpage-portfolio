// --------------------------------------------------------------
// SITE CONFIG: the main on/off switches for the whole site.
// (Think of this like a settings/constants class in Java.)
// --------------------------------------------------------------

// --------------------------------------------------------------
// MY BACKGROUND: the stripes background used on every page.
// It's written once here and used for all three pages below, so if I change
// it (or paste new settings from the B panel), every page changes.
// --------------------------------------------------------------
const stripesBackground = {
  type: 'stripes',                     // orange stripes, whole page, cursor effect
  image: 'stripes-layers.png',         // circles + lines layers (scripts/make_shape_png.py)
  imageWide: 'stripes-lines-wide.png', // wider lines (same script)

  // -- Cursor effect: a smooth gradient around the cursor --
  // Whole picture (circles, lines, hexagons, background):
  opacityNear: 0.95,      // opacity at the cursor
  opacityFar: 1,       // opacity everywhere else
  cursorRadius: 655,     // px: where the effect has completely faded out (even fade, no edge)
  cursorFalloff: 1.65,      // gradient shape: 1 = even fade, >1 = concentrated near the cursor, <1 = broader
  // Circles (only slightly affected):
  circleBlurNear: 0.35,  // 0..1 blur at the cursor -> wider, softer shading
  circleBlurFar: 0,      // 0..1 blur everywhere else
  circleStrength: 1.32,     // overall strength of the circles
  // Lines (strongly affected: they widen + lengthen as the cursor passes):
  lineStrengthNear: 1.93, // line strength at the cursor (1 = as in the image)
  lineStrengthFar: 0.13,  // line strength everywhere else
  lineWidthNear: 0.7,    // 0..1 how much wider at the cursor
  lineWidthFar: 0.2,     // 0..1 everywhere else (a bit = softer lines)
  // Orange lines get LONGER at the cursor, growing up/down away from the circles.
  // (Light lines running into the circles don't change. Only length, not strength.)
  lineLengthNear: 105,   // px the orange lines extend at the cursor
  lineLengthFar: 265,      // px everywhere else
  lineLengthFade: 0.62,   // 0 = extension stays strong to the tip, 1 = fades early (looks shorter)

  // -- Softness --
  hardness: 0,           // 0 = soft gradients (as the image), 1 = hard, contrasty edges
  hexSoftness: 0,     // 0 = crisp hexagon borders, higher = softer

  // -- Background (behind everything) --
  backgroundColor: '#c6bd94',  // beige (palette)
  backgroundOpacity: 1,        // 0 = see-through to the page's white

  // -- Shapes: the circles, lines and their soft gradients --
  // Color along the gradient: at 0 = faint outer edge of a shape -> 1 = solid core.
  // Up to 6 stops. Where a shape is faint it's also see-through, so the
  // background shows through (that's what makes the soft gradients).
  shapeColors: [
    { at: 0.13, color: '#ed992e' },
    { at: 0.47, color: '#9299bf' },
    { at: 1, color: '#ed992e' },
  ],
  shapeOpacity: 1,    // 0..1 for all shapes together
  shapeLow: 0,        // raise -> faint orange disappears
  shapeHigh: 1,       // lower -> more solid orange
  shapeCurve: 1.3,      // <1 = orange spreads out, >1 = orange shrinks

  // -- Hexagon grid (the beehive print texture) --
  hexColor: '#b29baf',  // border color
  hexOpacity: 0.12,     // 0 = no hexagons
  hexBlend: 'multiply', // 'multiply' = darkens like ink (stays natural on every color), 'normal' = paints hexColor on top
  hexSize: 9,           // px between cells
  hexLine: 0,        // border thickness
  hexGlow: 0.3,         // cell centers slightly lighter
  grain: 0.29,          // fine print noise
  grainSize: 1,         // px

  // -- Placement over the page --
  fit: 'fill',        // 'fill' = stretch over the whole page, 'cover' = keep the image's proportions
  zoom: 1,
  positionX: 0.5,     // 0..1
  positionY: 0.5,     // 0..1
  imageHeight: 2128,  // px: the image is laid out as if the page were this tall (my frontpage height),
                      // so shorter pages (like software) show the top part at the same size instead of a squashed image.
                      // Leave it out to stretch the image over each page's own height.
  flipY: true,        // upside down (mirrored through the horizontal middle)
  mirror: false,       // flip left/right (flipY + mirror = rotated 180°)
  snapToGrid: true,   // pull the vertical lines so their middles sit in the gaps between grid columns
  snapTo: 'gutters',  // 'gutters' = the 7 gaps between columns, 'gutters+edges' = also the two outer margins
  snapStrength: 1,    // 1 = exactly in the gap, 0 = where the image naturally has them

};

export const config = {
  // Language shown by default. 'en' | 'da'. Can also be forced with ?lang=da in the URL.
  defaultLanguage: 'en',

  // Pages on the site: key -> file. Used by the header nav. Add new pages here.
  pages: {
    home: 'index.html',
    software: 'software.html',
    landscape: 'landscape-architecture.html',
  },

  // Grid overlay (press G to toggle). Shown by default only while developing,
  // never on the published site.
  grid: {
    showByDefault: import.meta.env.DEV,
  },

  // Switching between my pages: the background and the menu stay, the old content
  // slides out to the left and the new content slides in from the right.
  // See docs/05-motion.md.
  pageTransition: {
    enabled: true,
    duration: 1200,                          // ms, how long the slide takes (higher = slower)
    easing: 'cubic-bezier(0.65, 0, 0.35, 1)', // starts slow, speeds up, ends slow
    distance: 'screen',                      // how far it slides: 'screen' = the window width, or a number in px
    fade: 0,                                 // 0 = no fading, 1 = the content fades out completely while it slides
  },

  // How my images look and zoom. Applied by src/js/image-look.js.
  // I can change all of it live in the B panel (images tab) and paste
  // "Copy settings" over this block. See docs/04-images-and-filters.md.
  images: {
    // -- Zoom --
    hoverZoom: 1.3,   // boxes with data-hover-zoom: how much bigger under the cursor (1.3 = 30% bigger). Not used on any box right now

    // -- Switching images (data-img-cycle, the isometrics box) --
    cycleInterval: 2000, // ms between switches (2000 = every 2 seconds)
    cycleFade: 1,        // seconds the fade between two images takes (0 = a hard switch). Should be shorter than cycleInterval

    // Spot zoom (data-spot-zoom). Not used on any image right now, I took it off
    // the two big images. Still here in case I put it on an image again.
    spotZoom: 1.5,    // how far it zooms in on the spot under the cursor (1.5 = 150%)
    spotSmoothing: 0.12, // how quickly the zoomed spot follows the cursor: 0.05 = slow and floaty, 0.3 = quick

    // -- Look --
    target: 'all images', // which images the look below is used on:
                          // 'all images' | 'isometrics' | 'big images' | 'portrait'
    opacity: 0.85,       // 0 = invisible, 1 = solid
    grayscale: 0,     // 0 = normal colors, 1 = black and white
    contrast: 1,      // 1 = normal, higher = more contrast
    brightness: 1,    // 1 = normal, higher = lighter
    saturate: 1,      // 1 = normal, 0 = no color, higher = stronger colors
    sepia: 0,         // 0..1 old brown photo look
    hue: 0,           // degrees: turns every color around the color wheel
    blur: 0,          // px
    imageZoom: 1,     // how far zoomed in the image is inside its box (1 = as it is, 1.5 = 150%). The box keeps its size

    // -- The whites --
    // "White" = the lightest parts of the image (the paper-white model, light fills).
    // whiteLevel says from how light a pixel counts as white, whiteSoftness how
    // gradual that border is, so there's no hard edge between white and the rest.
    whiteOpacity: 1,     // 0 = the whites are see-through, 1 = solid. Darker parts stay solid
    whiteColorOn: false, // true = the whites get whiteColor instead
    whiteColor: '#ffffff',
    whiteLevel: 0.85,    // 0..1: how light a pixel must be to count as white (1 = only pure white)
    whiteSoftness: 0.1,  // 0..0.5: how gradual the change from "not white" to "white" is

    // -- Two-color filter --
    // Turns the image into two colors: dark parts get colorDark, light parts colorLight.
    // With colorLight white it's a tint in one color.
    colorOn: false,
    colorDark: '#386dcf',
    colorLight: '#c6bd94',
    colorMix: 1,      // 0 = original colors, 1 = only the two colors
  },

  // Motion system (scroll / cursor / reveal effects). See docs/05-motion.md.
  motion: {
    enabled: true,
    pointerSmoothing: 0.08, // 0..1: lower = slower, floatier cursor follow
  },

  // Color palette shown as swatches in the B panel (dev only). Click a color field
  // in the panel, then a swatch. Add/remove colors freely. Each pair below is one
  // card from my reference image (src/assets/backgrounds/source/palette-reference.webp):
  // background color + its text color.
  palette: [
    '#c6bd94', '#386dcf', // beige + blue
    '#9299bf', '#ed992e', // periwinkle + orange
    '#544c39', '#2c9bbe', // brown + teal blue
    '#aaa9a5', '#868581', // light grey + grey
    '#b29baf', '#95d63d', // lilac + lime
    '#384156', '#bd691a', // navy + burnt orange
    '#baa193', '#3ed3d1', // dusty pink + turquoise
    '#97aabe', '#de6137', // light blue + red-orange
  ],

  // Backgrounds per page (key = <body data-page="...">). Pages not listed = plain white.
  // All three pages use the same background (stripesBackground, at the top of this file).
  // See docs/09-backgrounds.md. Tune live in the browser: press B (dev only), then
  // "Copy settings" and paste the result over the stripesBackground block at the top.
  backgrounds: {
    home: stripesBackground,
    software: stripesBackground,
    landscape: stripesBackground,
  },

  // Line layer: one long hand-drawn line on top of the background, on every page
  // (src/js/background/line-layer.js). Traced from my reference image with
  // scripts/trace_line.py. Its own tab in the B panel ("line"), and "Copy
  // settings" there gives this block. See docs/09-backgrounds.md.
  lineLayer: {
    enabled: true,
    orientation: 'vertical', // 'vertical' = top to bottom on every page, 'horizontal' = across all pages, sliding along when I switch
    color: '#ffecd5',
    opacity: 0.62,            // 0 = invisible, 1 = solid
    thickness: 3.5,          // px (on average)
    thicknessVariation: 0.84, // 0 = the same thickness everywhere, 1 = thicker and thinner like the drawing
    curvature: 0.85,          // 1 = as drawn, 0 = a straight line between the two ends, above 1 = even more curved
    softness: 0,           // 0 = straight pieces with corners (angular), 1 = smooth curves
    corners: 120,          // how many points the line is built from. Few = long straight pieces, many = every wiggle
    height: 2128,          // px it's stretched over, top to bottom (my frontpage height; shorter pages show the top part)
    stretchX: 1,           // 1 = as wide as in the image (spread over the 1280px page), 2 = twice as wide
    offsetX: -82,            // px to move it left (minus) or right
    // only when horizontal:
    hY: 450,               // px from the top: the middle of the line's up/down swing (450 = also visible on the short software page)
    hSpread: 0.6,          // how far it swings up and down (1 = as wide as the drawing's swing, spread over the page)
    hLength: 3840,         // px: the strip is as long as all three pages side by side (3 x 1280)
    mirror: true,         // flip left/right
    flipY: false,          // upside down
  },

  // Background areas: a rectangle on one page where the SAME background is
  // drawn with a different look (colors, opacity ...). Everything that moves
  // (the cursor effect, line lengths, blur, placement) stays shared with the
  // main background, so the area moves exactly with the rest. Only the look
  // settings below are its own. The names are the same as in stripesBackground.
  // I can change them live in the B panel (its own tab), and paste
  // "Copy settings" over the block. See docs/09-backgrounds.md.
  backgroundAreas: [
    {
      name: 'grey area',   // the name of its tab in the B panel
      page: 'landscape',   // which page it's on (a key from pages above)
      figma: '85:6',       // the grey container in Figma
      enabled: true,       // false = switched off, the normal background shows
      x: 183, y: 189, w: 911, h: 1747, // px on the 1280px page, from Figma

      // -- Blending into the main background --
      // The area is laid ON TOP of the main background: wherever it's see-through
      // (these, or its own opacity settings below), the main background shows.
      areaOpacity: 1,  // 0 = only the main background shows, 1 = only the area
      edgeFade: 136,     // px: soft edges. The area fades in over this many px from each edge (0 = hard edge)
      edgeCurve: 0.65,    // shape of that fade: 1 = even, >1 = stays faint longer, <1 = gets strong sooner
      fadeDuration: 1200, // ms: when I slide to this page it fades in, and when I leave it fades out (0 = switches at once)

      // -- Its own look --
      // The names are the same as in stripesBackground. Change them in the B panel,
      // "grey area" tab ("Same look as the main background" copies the main look in).
      // Right now: no background color of its own (backgroundOpacity 0, so the main
      // background shows through), white and orange shapes, and soft edges.
      opacityNear: 0.95,
      opacityFar: 1,
      circleStrength: 1.32,
      lineStrengthNear: 1.93,
      lineStrengthFar: 0.13,
      hardness: 0,
      backgroundColor: '#c6bd94',
      backgroundOpacity: 0,
      shapeColors: [
        { at: 0.3, color: '#ffffff' },
        { at: 0.16, color: '#ed992e' },
        { at: 1, color: '#ed992e' },
      ],
      shapeOpacity: 1,
      shapeLow: 0,
      shapeHigh: 1,
      shapeCurve: 1.3,
      hexColor: '#b29baf',
      hexOpacity: 0.12,
      hexBlend: 'multiply',
      hexSoftness: 0,
      hexLine: 0,
      hexGlow: 0.3,
      grain: 0.29,
      grainSize: 1,
    },
  ],

  // Backgrounds I made before. Not used. To switch back, copy one into
  // backgrounds.home above (or use it for another page).
  savedBackgrounds: {
    ripples: {
      type: 'ripples',
      image: 'waves-lines.png', // file in src/assets/backgrounds/

      // -- Look --
      color: '#000000',   // line color
      opacity: 0.3,       // 0..1: low black = grey lines
      lineWeight: 0,      // -0.2..0.2: + thicker lines, - thinner lines
      edgeSoftness: 0,    // 0 = crisp edges, 0.1 = soft/blurry edges
      zoom: 1,            // 1 = just covers the screen, bigger = zoomed in
      positionX: 1,       // 0 = show left part of the image, 1 = right part
      positionY: 0.5,     // 0 = top, 1 = bottom
      parallax: 0,        // image drifts up as I scroll (0 = fixed, 0.1 = slow drift)

      // -- Ripples (cursor = stone dropped in water) --
      rippleStrength: 9,    // how far lines get pushed (px)
      rippleWavelength: 48, // distance between rings (px)
      rippleSpeed: 55,      // how fast rings spread out (px per second), low = slow
      rippleWidth: 80,      // how wide the band of rings is (px), bigger = more rings at once
      rippleFade: 0.45,     // how fast a ripple dies out: low = lingers longer
      rippleSpacing: 70,    // cursor must move this far (px) before dropping a new stone
      rippleInterval: 0.3,  // ...and at least this many seconds must pass
      clickStrength: 2.5,   // a click drops a bigger stone (0 = clicks do nothing)
    },
  },

  // Image filter / style system. See docs/04-images-and-filters.md.
  // 'none' = do nothing. Other presets live in src/js/filters/presets.js.
  filters: {
    preset: 'none',
  },
};
