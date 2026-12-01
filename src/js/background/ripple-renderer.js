// --------------------------------------------------------------
// RIPPLE RENDERER: draws the line image on a <canvas> with WebGL and
// distorts it with water ripples (rings spreading from where the cursor was).
//
// Two jobs happen in FRAGMENT_SHADER, for every pixel on screen:
//   1. RIPPLES: push the pixel outward/inward from each ripple's center by a
//      sine wave that travels outward and fades over time.
//   2. SHARP LINES: the PNG stores a soft "edge field" (0.5 = line edge).
//      Cutting it at 0.5 with a 1-screen-pixel anti-aliased edge gives crisp,
//      smooth lines at any size. lineWeight shifts the cut -> thicker/thinner.
//
// I shouldn't need to edit this file to tune things, all knobs are in src/config.js.
// --------------------------------------------------------------

export const MAX_RIPPLES = 24; // how many ripples can exist at once

const VERTEX_SHADER = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const fragmentShader = (hasDerivatives) => `
${hasDerivatives ? '#extension GL_OES_standard_derivatives : enable' : ''}
precision highp float;

#define MAX_RIPPLES ${MAX_RIPPLES}
const float TAU = 6.28318530718;

uniform sampler2D uTex;
uniform vec2  uView;        // viewport size, CSS px
uniform float uDpr;
uniform vec2  uImg;         // image size, px
uniform float uZoom;
uniform vec2  uPos;         // 0..1 image position (like CSS background-position)
uniform float uOffsetY;     // parallax shift, px
uniform vec3  uColor;
uniform float uOpacity;
uniform float uLineWeight;  // + thicker, - thinner
uniform float uEdgeSoftness;

uniform float uTime;                    // seconds
uniform vec4  uRipples[MAX_RIPPLES];    // x, y (px), start time (s), strength (0 = empty slot)
uniform float uStrength;                // max push in px
uniform float uWavelength;              // px between rings
uniform float uSpeed;                   // px per second the rings expand
uniform float uWidth;                   // px: how wide the band of rings is
uniform float uFade;                    // how fast a ripple dies out (per second)

void main() {
  // pixel position in CSS px, origin top-left
  vec2 p = vec2(gl_FragCoord.x, uView.y * uDpr - gl_FragCoord.y) / uDpr;

  // -- 1. ripples --
  vec2 push = vec2(0.0);
  for (int i = 0; i < MAX_RIPPLES; i++) {
    vec4 r = uRipples[i];
    if (r.w <= 0.0) continue;
    float age = uTime - r.z;
    if (age < 0.0) continue;

    vec2 d = p - r.xy;
    float dist = length(d);
    float x = dist - age * uSpeed;                  // distance from the travelling wave front
    float band = exp(-(x * x) / (uWidth * uWidth)); // rings only near the front
    float fade = exp(-age * uFade);                 // dies out over time
    float wave = sin(x / uWavelength * TAU) * band * fade * r.w;
    push += (d / max(dist, 0.001)) * wave;
  }
  p -= push * uStrength;
  p.y += uOffsetY;

  // -- image placement: "cover" the screen, then zoom + position --
  float scale = max(uView.x / uImg.x, uView.y / uImg.y) * uZoom;
  vec2 size = uImg * scale;
  vec2 uv = (p - (uView - size) * uPos) / size;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) { gl_FragColor = vec4(0.0); return; }

  // -- 2. crisp edge from the edge field --
  float v = texture2D(uTex, uv).a + uLineWeight;
  ${hasDerivatives
    ? 'float aa = fwidth(v) * 0.75 + uEdgeSoftness;'
    : 'float aa = 0.04 + uEdgeSoftness;'}
  float a = smoothstep(0.5 - aa, 0.5 + aa, v) * uOpacity;

  gl_FragColor = vec4(uColor * a, a); // premultiplied alpha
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

/** Returns null if WebGL isn't available (caller falls back to a static image). */
export function createRippleRenderer(canvas) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const hasDerivatives = !!gl.getExtension('OES_standard_derivatives');

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentShader(hasDerivatives)));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  // one rectangle covering the whole canvas
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(program, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const u = {};
  for (const name of ['uTex', 'uView', 'uDpr', 'uImg', 'uZoom', 'uPos', 'uOffsetY', 'uColor', 'uOpacity',
    'uLineWeight', 'uEdgeSoftness', 'uTime', 'uRipples', 'uStrength', 'uWavelength', 'uSpeed', 'uWidth', 'uFade']) {
    u[name] = gl.getUniformLocation(program, name);
  }

  const texture = gl.createTexture();
  let imageSize = null;
  let dpr = 1;

  return {
    setImage(img) {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); // keep the edge field values exact
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      imageSize = [img.naturalWidth, img.naturalHeight];
    },

    resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);
    },

    /**
     * s       = settings from config.js
     * time    = seconds
     * ripples = Float32Array(MAX_RIPPLES * 4): x, y, startTime, strength
     * offsetY = parallax px
     */
    draw(s, time, ripples, offsetY) {
      if (!imageSize) return;
      gl.uniform1i(u.uTex, 0);
      gl.uniform2f(u.uView, canvas.clientWidth, canvas.clientHeight);
      gl.uniform1f(u.uDpr, dpr);
      gl.uniform2f(u.uImg, imageSize[0], imageSize[1]);
      gl.uniform1f(u.uZoom, s.zoom);
      gl.uniform2f(u.uPos, s.positionX, s.positionY);
      gl.uniform1f(u.uOffsetY, offsetY);
      gl.uniform3fv(u.uColor, hexToRgb(s.color));
      gl.uniform1f(u.uOpacity, s.opacity);
      gl.uniform1f(u.uLineWeight, s.lineWeight);
      gl.uniform1f(u.uEdgeSoftness, s.edgeSoftness);
      gl.uniform1f(u.uTime, time);
      gl.uniform4fv(u.uRipples, ripples);
      gl.uniform1f(u.uStrength, s.rippleStrength);
      gl.uniform1f(u.uWavelength, Math.max(1, s.rippleWavelength));
      gl.uniform1f(u.uSpeed, s.rippleSpeed);
      gl.uniform1f(u.uWidth, Math.max(1, s.rippleWidth));
      gl.uniform1f(u.uFade, s.rippleFade);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
  };
}
