// --------------------------------------------------------------
// STRIPES RENDERER: draws the stripes background with WebGL.
//
// What WebGL and a "shader" are:
// WebGL lets a web page use the graphics card. A shader is a small program
// that the graphics card runs once for EVERY pixel on the screen, all at the
// same time. That's why it can redraw millions of pixels many times a second.
// The shader is written in its own language (GLSL, it looks a lot like C/Java)
// and lives in the FRAGMENT_SHADER text below. The JavaScript in this file only
// sends it the settings ("uniforms") and the images ("textures"), and says "draw".
//
// Note: the shader code sits inside a JavaScript template string (between
// backticks). So I must never write a backtick inside it, not even in a comment,
// or the whole page breaks.
//
// It works from two LAYERS made by scripts/make_shape_png.py:
//   circles  the big soft round shapes   (+ an extra-blurred copy)
//   lines    the vertical streaks        (+ a wider copy)
//
// Per screen pixel:
//   1. where in the image (sideways via "anchors" -> lines sit in the grid
//      gaps; up/down straight, optional flips)
//   2. cursor gradient: near = 1 at the cursor -> exactly 0 at the reach (even, edge-free fade)
//   3. circles: blend toward the extra-blurred copy as near rises
//      (slight blur = wider, softer shading gradient)
//   4. lines:   blend toward the wide copy (= widen) + the ORANGE lines get longer,
//      outward from the circles (light lines into the circles stay as they are) + stronger
//   5. hardness: optional extra contrast (0 = as soft as the image)
//   6. layers: background -> shapes (see-through gradient) -> hexagons -> grain
//   7. the whole picture's opacity: opacityFar -> opacityNear at the cursor
//
// No easing anywhere -> the cursor effect follows instantly.
// I shouldn't need to edit this file to tune things, everything is in src/config.js.
// --------------------------------------------------------------

export const MAX_STOPS = 6;
export const MAX_ANCHORS = 16;
const LINE_TAPS = 12; // samples above + below for lengthening (more = smoother, slower)

const VERTEX_SHADER = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAGMENT_SHADER = `
precision highp float;
#define MAX_STOPS ${MAX_STOPS}
#define MAX_ANCHORS ${MAX_ANCHORS}
#define LINE_TAPS ${LINE_TAPS}

uniform sampler2D uLayers;  // R circles, G circles extra blurred, B lines (0.5 = none)
uniform sampler2D uWide;    // lines, wider (0.5 = none)
uniform vec2  uPage;        // canvas size = whole page, CSS px
uniform float uDpr;

// placement
uniform float uAnchorPx[MAX_ANCHORS];
uniform float uAnchorUv[MAX_ANCHORS];
uniform int   uAnchorCount;
uniform vec2  uYMap;        // image y = page y * x + y
uniform float uMirror;
uniform float uFlipY;

// cursor gradient
uniform vec2  uCursor;
uniform float uCursorOn;
uniform float uRadius;      // px: where the effect has completely faded out
uniform float uFalloff;     // 1 = even fade, >1 = concentrated near the cursor, <1 = broader

// effect: [far, near]
uniform vec2  uOpacity;       // whole picture
uniform vec2  uCircleBlur;    // 0..1 blend toward extra-blurred circles
uniform vec2  uLineWidth;     // 0..1 blend toward wide lines
uniform vec2  uLineLength;    // px the orange lines extend outward from the circles
uniform float uLengthFade;    // 0 = extension stays strong to the tip, 1 = fades early
uniform vec2  uLineStrength;  // × lines
uniform float uCircleStrength;
uniform float uHardness;      // 0 = soft, 1 = hard edges

// colors
uniform float uLow, uHigh, uCurve;
uniform vec3  uColors[MAX_STOPS];
uniform float uStops[MAX_STOPS];
uniform int   uStopCount;
uniform float uShapeOpacity;
uniform vec3  uBgColor;
uniform float uBgOpacity;

// hexagons + grain
uniform float uHexSize;
uniform vec3  uHexColor;
uniform float uHexOpacity;
uniform float uHexMultiply;
uniform float uHexLine;
uniform float uHexSoftness;
uniform float uHexGlow;
uniform float uGrain;
uniform float uGrainSize;

// Background areas (backgroundAreas in config.js). uIsArea is 1 while an area is
// drawn on top of the main picture, 0 for the main picture itself.
uniform float uIsArea;
uniform vec4  uAreaRect;     // x, y, width, height in page px
uniform float uAreaOpacity;  // 0 = only the main background shows, 1 = only the area
uniform float uAreaFade;     // px: how far in from the edge the area fades in (0 = hard edge)
uniform float uAreaCurve;    // shape of that fade: 1 = even, >1 = stays faint longer, <1 = gets strong sooner

vec2 flipUv(vec2 uv) {
  if (uMirror > 0.5) uv.x = 1.0 - uv.x;
  if (uFlipY > 0.5) uv.y = 1.0 - uv.y;
  return clamp(uv, 0.0, 1.0);
}

// page x (px) -> image x (0..1), piecewise linear through the anchors
float mapX(float px) {
  float slope = (uAnchorUv[1] - uAnchorUv[0]) / max(uAnchorPx[1] - uAnchorPx[0], 0.001);
  float uv = uAnchorUv[0] + (px - uAnchorPx[0]) * slope;
  for (int i = 0; i < MAX_ANCHORS - 1; i++) {
    if (i + 1 >= uAnchorCount) break;
    float a = uAnchorPx[i];
    float b = uAnchorPx[i + 1];
    if (px >= a || i == 0) {
      slope = (uAnchorUv[i + 1] - uAnchorUv[i]) / max(b - a, 0.001);
      uv = uAnchorUv[i] + (px - a) * slope;
    }
  }
  return uv;
}

// signed line value at uv, blended between normal and wide
float lineAt(vec2 uv, float width) {
  vec2 f = flipUv(uv);
  float normal = texture2D(uLayers, f).b * 2.0 - 1.0;
  float wide = texture2D(uWide, f).r * 2.0 - 1.0;
  return mix(normal, wide, width);
}

vec3 gradientMap(float t) {
  vec3 col = uColors[0];
  for (int i = 1; i < MAX_STOPS; i++) {
    if (i >= uStopCount) break;
    float k = clamp((t - uStops[i - 1]) / max(uStops[i] - uStops[i - 1], 0.0001), 0.0, 1.0);
    col = mix(col, uColors[i], smoothstep(0.0, 1.0, k));
  }
  return col;
}

const vec2 HS = vec2(1.0, 1.7320508);
float hexDist(vec2 p) { p = abs(p); return max(dot(p, HS * 0.5), p.x); }
vec2 hexLocal(vec2 p) {
  vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / HS.xyxy) + 0.5;
  vec2 a = p - c.xy * HS;
  vec2 b = p - (c.zw + 0.5) * HS;
  return dot(a, a) < dot(b, b) ? a : b;
}

float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPage.y * uDpr - gl_FragCoord.y) / uDpr; // page px, top-left origin

  // 1. where in the image
  vec2 uv = vec2(mapX(p.x), p.y * uYMap.x + uYMap.y);

  // 2. cursor gradient
  // Even fade from the cursor all the way out to the reach, landing on exactly 0
  // with no flat center and no shoulder ("smootherstep") -> no visible circle edge.
  float x = clamp(length(p - uCursor) / max(uRadius, 1.0), 0.0, 1.0);
  // max(0, …): rounding can dip a hair below 0 at the edge, and pow() of a negative
  // number is invalid -> that drew a 1px see-through ring. Clamp it.
  float near = uCursorOn * pow(max(1.0 - x * x * x * (x * (x * 6.0 - 15.0) + 10.0), 0.0), uFalloff);

  // 3. circles
  vec3 layer = texture2D(uLayers, flipUv(uv)).rgb;
  float circles = mix(layer.r, layer.g, mix(uCircleBlur.x, uCircleBlur.y, near)) * uCircleStrength;

  // 4. lines: widen, lengthen outward from the circles, strengthen
  float width = mix(uLineWidth.x, uLineWidth.y, near);
  float len = mix(uLineLength.x, uLineLength.y, near);
  float here = lineAt(uv, width);
  float pos = max(here, 0.0);  // orange lines -> these get longer
  float neg = max(-here, 0.0); // light lines running into the circles -> never changed
  if (len >= 0.5) {
    // Which side is the circle on? Compare the (blurred) circles above vs below.
    // Lines then only extend AWAY from it: below a circle downward, above it upward.
    float probe = 60.0 * uYMap.x;
    float side = texture2D(uLayers, flipUv(uv - vec2(0.0, probe))).g
               - texture2D(uLayers, flipUv(uv + vec2(0.0, probe))).g; // + = circle above
    float fromAbove = smoothstep(-0.1, 0.1, side);  // circle above -> take the line from above
    float fromBelow = smoothstep(-0.1, 0.1, -side);

    // Soft maximum: each point takes the orange line found toward the circle,
    // up to len px away. Taper ≤ 1 -> the extension is never stronger than the
    // line it continues (only longer), with a soft rounded tip.
    float stepUv = (len / float(LINE_TAPS)) * uYMap.x;
    float expo = mix(4.0, 0.8, uLengthFade);         // fade 0 = strong to the tip, 1 = fades early
    for (int k = 1; k <= LINE_TAPS; k++) {
      float fk = float(k) / float(LINE_TAPS);
      float w = 1.0 - pow(fk, expo);
      vec2 off = vec2(0.0, float(k) * stepUv);
      float up = lineAt(uv - off, width);
      float dn = lineAt(uv + off, width);
      pos = max(pos, max(max(up, 0.0) * fromAbove, max(dn, 0.0) * fromBelow) * w);
    }
  }
  float lines = pos - neg;
  lines *= mix(uLineStrength.x, uLineStrength.y, near);

  float t = clamp(circles + lines, 0.0, 1.0);

  // 5. hardness (0 = untouched soft gradients)
  t = mix(t, smoothstep(0.5 - 0.22, 0.5 + 0.22, t), uHardness);

  // 6. layers (premultiplied alpha)
  t = pow(clamp((t - uLow) / max(uHigh - uLow, 0.0001), 0.0, 1.0), uCurve);
  vec4 col = vec4(uBgColor * uBgOpacity, uBgOpacity);
  float a = t * uShapeOpacity;
  col = vec4(gradientMap(t) * a, a) + col * (1.0 - a);

  vec2 h = hexLocal(p / max(uHexSize, 1.0));
  float r = hexDist(h);
  float aa = 1.0 / (max(uHexSize, 1.0) * uDpr) + uHexSoftness;
  float k = smoothstep(0.5 - uHexLine - aa, 0.5 - uHexLine + aa, r) * uHexOpacity;
  if (uHexMultiply > 0.5) col.rgb *= mix(vec3(1.0), uHexColor, k);
  else col = mix(col, vec4(uHexColor, 1.0), k);
  col.rgb += uHexGlow * (1.0 - r * 2.0) * 0.1 * col.a;
  col.rgb += (hash(floor(p * uDpr / max(uGrainSize, 0.5))) - 0.5) * uGrain * 0.25 * col.a;
  col.rgb = clamp(col.rgb, 0.0, col.a);

  // 7. opacity of the whole picture
  gl_FragColor = col * mix(uOpacity.x, uOpacity.y, near);

  // 8. background areas: how strongly the area covers the main picture here.
  //    d = distance to the nearest edge of the area, so the area fades in over
  //    uAreaFade px from each edge, which blends it softly into the background.
  if (uIsArea > 0.5) {
    float d = min(min(p.x - uAreaRect.x, uAreaRect.x + uAreaRect.z - p.x),
                  min(p.y - uAreaRect.y, uAreaRect.y + uAreaRect.w - p.y));
    float edge = uAreaFade > 0.5 ? pow(smoothstep(0.0, uAreaFade, d), uAreaCurve) : 1.0;
    gl_FragColor *= uAreaOpacity * edge;
  }
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

export function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function createStripesRenderer(canvas) {
  // preserveDrawingBuffer: keep the picture between draws, so I can redraw
  // only the area around the cursor instead of the whole page every time.
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
  if (!gl) return null;

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const name of ['uLayers', 'uWide', 'uPage', 'uDpr', 'uAnchorPx', 'uAnchorUv', 'uAnchorCount', 'uYMap',
    'uMirror', 'uFlipY', 'uCursor', 'uCursorOn', 'uRadius', 'uFalloff', 'uOpacity', 'uCircleBlur', 'uLineWidth',
    'uLineLength', 'uLengthFade', 'uLineStrength', 'uCircleStrength', 'uHardness', 'uLow', 'uHigh', 'uCurve', 'uColors', 'uStops',
    'uStopCount', 'uShapeOpacity', 'uBgColor', 'uBgOpacity', 'uHexSize', 'uHexColor', 'uHexOpacity',
    'uHexMultiply', 'uHexLine', 'uHexSoftness', 'uHexGlow', 'uGrain', 'uGrainSize',
    'uIsArea', 'uAreaRect', 'uAreaOpacity', 'uAreaFade', 'uAreaCurve']) {
    u[name] = gl.getUniformLocation(program, name);
  }

  const textures = [gl.createTexture(), gl.createTexture()];
  const loaded = [false, false];
  let imageSize = null;
  let dpr = 1;
  let cssW = 1;
  let cssH = 1;

  function upload(unit, img, format) {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); // it's data, not a photo
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, img);
    loaded[unit] = true;
  }

  const pair = (far, near) => [far, near];

  function setUniforms(s, cursor, layout) {
    const stops = [...s.shapeColors].sort((a, b) => a.at - b.at).slice(0, MAX_STOPS);
    const colors = new Float32Array(MAX_STOPS * 3);
    const positions = new Float32Array(MAX_STOPS);
    stops.forEach((stop, i) => { colors.set(hexToRgb(stop.color), i * 3); positions[i] = stop.at; });
    const anchorPx = new Float32Array(MAX_ANCHORS);
    const anchorUv = new Float32Array(MAX_ANCHORS);
    const anchors = layout.anchors.slice(0, MAX_ANCHORS);
    anchors.forEach(([px, uv], i) => { anchorPx[i] = px; anchorUv[i] = uv; });

    gl.uniform1i(u.uLayers, 0);
    gl.uniform1i(u.uWide, 1);
    gl.uniform2f(u.uPage, cssW, cssH);
    gl.uniform1f(u.uDpr, dpr);
    gl.uniform1fv(u.uAnchorPx, anchorPx);
    gl.uniform1fv(u.uAnchorUv, anchorUv);
    gl.uniform1i(u.uAnchorCount, anchors.length);
    gl.uniform2f(u.uYMap, layout.ay, layout.by);
    gl.uniform1f(u.uMirror, s.mirror ? 1 : 0);
    gl.uniform1f(u.uFlipY, s.flipY ? 1 : 0);

    gl.uniform2f(u.uCursor, cursor.x, cursor.y);
    gl.uniform1f(u.uCursorOn, cursor.on ? 1 : 0);
    gl.uniform1f(u.uRadius, s.cursorRadius);
    gl.uniform1f(u.uFalloff, s.cursorFalloff);
    gl.uniform2fv(u.uOpacity, pair(s.opacityFar, s.opacityNear));
    gl.uniform2fv(u.uCircleBlur, pair(s.circleBlurFar, s.circleBlurNear));
    gl.uniform2fv(u.uLineWidth, pair(s.lineWidthFar, s.lineWidthNear));
    gl.uniform2fv(u.uLineLength, pair(s.lineLengthFar, s.lineLengthNear));
    gl.uniform1f(u.uLengthFade, s.lineLengthFade);
    gl.uniform2fv(u.uLineStrength, pair(s.lineStrengthFar, s.lineStrengthNear));
    gl.uniform1f(u.uCircleStrength, s.circleStrength);
    gl.uniform1f(u.uHardness, s.hardness);

    gl.uniform1f(u.uLow, s.shapeLow);
    gl.uniform1f(u.uHigh, s.shapeHigh);
    gl.uniform1f(u.uCurve, s.shapeCurve);
    gl.uniform3fv(u.uColors, colors);
    gl.uniform1fv(u.uStops, positions);
    gl.uniform1i(u.uStopCount, stops.length);
    gl.uniform1f(u.uShapeOpacity, s.shapeOpacity);
    gl.uniform3fv(u.uBgColor, hexToRgb(s.backgroundColor));
    gl.uniform1f(u.uBgOpacity, s.backgroundOpacity);

    gl.uniform1f(u.uHexSize, s.hexSize);
    gl.uniform3fv(u.uHexColor, hexToRgb(s.hexColor));
    gl.uniform1f(u.uHexOpacity, s.hexOpacity);
    gl.uniform1f(u.uHexMultiply, s.hexBlend === 'normal' ? 0 : 1);
    gl.uniform1f(u.uHexLine, s.hexLine);
    gl.uniform1f(u.uHexSoftness, s.hexSoftness);
    gl.uniform1f(u.uHexGlow, s.hexGlow);
    gl.uniform1f(u.uGrain, s.grain);
    gl.uniform1f(u.uGrainSize, s.grainSize);
  }

  // The extra numbers for drawing a background area on top (or switching that off).
  function setAreaUniforms(area) {
    gl.uniform1f(u.uIsArea, area ? 1 : 0);
    if (!area) return;
    gl.uniform4f(u.uAreaRect, area.x, area.y, area.w, area.h);
    gl.uniform1f(u.uAreaOpacity, area.opacity ?? 1);
    gl.uniform1f(u.uAreaFade, area.fade ?? 0);
    gl.uniform1f(u.uAreaCurve, area.curve ?? 1);
  }

  // The part two rectangles have in common, or null if they don't touch.
  function overlap(a, b) {
    const x = Math.max(a.x, b.x);
    const y = Math.max(a.y, b.y);
    const w = Math.min(a.x + a.w, b.x + b.w) - x;
    const h = Math.min(a.y + a.h, b.y + b.h) - y;
    return w > 0 && h > 0 ? { x, y, w, h } : null;
  }

  // Draws the picture with settings s, but only inside rect (page px).
  // The "scissor test" is the graphics card's way of saying "only touch these
  // pixels": everything outside the rectangle is left as it was.
  // Without `area` it's the main picture: the rectangle is wiped and drawn fresh.
  // With `area` it's laid on top of what's already there ("blending"): the
  // graphics card mixes the new color with the old one by the new one's
  // opacity, so see-through parts of the area show the main picture.
  function pass(s, cursor, layout, rect, area = null) {
    const x0 = Math.max(0, Math.floor(rect.x * dpr));
    const x1 = Math.min(canvas.width, Math.ceil((rect.x + rect.w) * dpr));
    const yTop = Math.max(0, Math.floor(rect.y * dpr));
    const yBot = Math.min(canvas.height, Math.ceil((rect.y + rect.h) * dpr));
    if (x1 <= x0 || yBot <= yTop) return;
    setUniforms(s, cursor, layout);
    setAreaUniforms(area);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, canvas.height - yBot, x1 - x0, yBot - yTop); // WebGL y goes up
    if (area) {
      // ONE, ONE_MINUS_SRC_ALPHA = "new color + old color * (1 - new opacity)",
      // the normal way to put something see-through on top (colors are premultiplied)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    } else {
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
  }

  return {
    get imageSize() { return loaded[0] && loaded[1] ? imageSize : null; },

    setLayers(img) {
      upload(0, img, gl.RGB);
      imageSize = [img.naturalWidth, img.naturalHeight];
    },
    setWideLines(img) { upload(1, img, gl.LUMINANCE); },

    /** Size the canvas to the page. maxPixels keeps huge pages from getting slow. */
    resize(width, height, maxPixels = 14e6) {
      cssW = width;
      cssH = height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (cssW * cssH * dpr * dpr > maxPixels) dpr = Math.sqrt(maxPixels / (cssW * cssH));
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    /**
     * layout = { anchors: [[pagePx, imageX], ...], ay, by } (from stripes.js)
     * rect   = {x, y, w, h} in page px -> only that area is redrawn. No rect = everything.
     * areas  = background areas with their own look (backgroundAreas in config.js):
     *          [{ x, y, w, h, settings, opacity, fade, curve }], x/y/w/h in canvas px.
     *          After the normal picture, each area is drawn again ON TOP of it, only
     *          inside its rectangle, with its own settings. The cursor and the layout
     *          are the same, so the area moves exactly with the rest: only the look is
     *          different. Where the area is see-through (its opacity settings, the
     *          soft edge), the main picture shows through.
     */
    draw(s, cursor, layout, rect, areas = []) {
      if (!this.imageSize) return;
      const whole = { x: 0, y: 0, w: cssW, h: cssH };
      pass(s, cursor, layout, rect ?? whole);
      for (const area of areas) {
        // only the part of the area that's inside what's being redrawn
        const part = overlap(rect ?? whole, area);
        if (part) pass(area.settings, cursor, layout, part, area);
      }
    },
  };
}
