"""
Turns the orange stripes image into LAYERS for the stripes background.

The source mixes several things. This script pulls them apart so the website
can treat each one differently under the cursor:

  CIRCLES  the big soft round shapes (low detail)          -> only slightly affected
  LINES    the vertical streaks growing out of the circles  -> strongly affected
           (they lengthen and widen around the cursor)
  texture  the honeycomb print pattern                      -> removed here; the
           website draws it fresh, so it's always crisp

How circles and lines are separated: the lines are thin and vertical, so a
strong SIDEWAYS blur wipes them out and leaves only the circles. Lines =
original - circles (positive = orange line, negative = light line).

Outputs (in src/assets/backgrounds/):
  stripes-layers.png       R = circles
                           G = circles, extra blurred (the cursor blends toward this)
                           B = lines (0.5 = none, brighter = orange line, darker = light line)
  stripes-lines-wide.png   the lines, blurred wider (the cursor blends toward this)
  stripes-layers.lines.json  where the vertical lines are (for snapping to the grid)
All values are data, not colors: colors are set in src/config.js.

Run from the project folder:
    python3 scripts/make_shape_png.py --preview
Needs: pip install pillow numpy
"""

import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

from imgtools import gaussian  # shared blur helpers (scripts/imgtools.py)

p = argparse.ArgumentParser()
p.add_argument("--src", default="src/assets/backgrounds/source/stripes-source.webp")
p.add_argument("--outdir", default="src/assets/backgrounds")
p.add_argument("--crop", type=int, nargs=4, default=[12, 22, 438, 1126],
               metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"), help="area of the source to use (px)")
p.add_argument("--bg-green", type=float, default=250, help="green value of the empty cream background")
p.add_argument("--shape-green", type=float, default=80, help="green value of full-strength orange")
p.add_argument("--texture-blur", type=float, nargs=2, default=[1.3, 3.0], metavar=("X", "Y"),
               help="blur that removes the honeycomb texture (source px)")
p.add_argument("--split", type=float, default=12.0,
               help="sideways blur (source px) that separates circles from lines. "
                    "Higher = more of the image counts as 'lines'")
p.add_argument("--circle-soft", type=float, default=9.0,
               help="how blurred the 'extra blurred circles' are (source px) = max blur at the cursor")
p.add_argument("--line-wide", type=float, nargs=2, default=[3.0, 4.0], metavar=("X", "Y"),
               help="how much wider the 'wide lines' are (source px) = max widening at the cursor")
p.add_argument("--scale", type=int, default=2, help="smooth upscale factor")
p.add_argument("--preview", action="store_true", help="also save preview images of the layers")
a = p.parse_args()

out = Path(a.outdir)
src = Image.open(a.src).convert("RGB").crop(tuple(a.crop))
rgb = np.asarray(src).astype(np.float32)

# how orange (0..1), texture removed
t = np.clip((a.bg_green - rgb[..., 1]) / (a.bg_green - a.shape_green), 0, 1)
t = np.clip(gaussian(t, *a.texture_blur), 0, 1)


def upscale(x, lo, hi):
    if a.scale <= 1:
        return x
    h, w = x.shape
    return np.clip(np.asarray(Image.fromarray(x.astype(np.float32), "F").resize(
        (w * a.scale, h * a.scale), Image.BICUBIC)), lo, hi)


# split
circles = np.clip(gaussian(t, a.split, 1.5), 0, 1)
lines = t - circles                                   # signed
circles_soft = np.clip(gaussian(circles, a.circle_soft, a.circle_soft), 0, 1)
lines_wide = gaussian(lines, *a.line_wide)
# blurring makes lines fainter -> scale the wide copy back to the same strength
lines_wide *= np.percentile(np.abs(lines), 95) / max(np.percentile(np.abs(lines_wide), 95), 1e-6)

circles, circles_soft = upscale(circles, 0, 1), upscale(circles_soft, 0, 1)
lines, lines_wide = upscale(lines, -1, 1), upscale(lines_wide, -1, 1)

to8 = lambda x: np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)
layers = np.stack([to8(circles), to8(circles_soft), to8(0.5 + 0.5 * lines)], -1)
out.mkdir(parents=True, exist_ok=True)
p1 = out / "stripes-layers.png"
p2 = out / "stripes-lines-wide.png"
Image.fromarray(layers, "RGB").save(p1, optimize=True)
Image.fromarray(to8(0.5 + 0.5 * lines_wide), "L").save(p2, optimize=True)
print(f"saved {p1}  ({layers.shape[1]}x{layers.shape[0]}px, {p1.stat().st_size // 1024} KB)")
print(f"saved {p2}  ({p2.stat().st_size // 1024} KB)")

# where the vertical lines are (orange lines only, averaged down each column)
profile = gaussian(np.clip(lines, 0, None).mean(0)[None, :], 0.75 * a.scale, 0)[0]
w = profile.shape[0]
win = 5 * a.scale
peaks = [x for x in range(win, w - win)
         if profile[x] > 0.002 and profile[x] == profile[x - win:x + win + 1].max()]
found = [{"x": round((x + 0.5) / w, 4), "strength": round(float(profile[x]), 4)} for x in peaks]
p3 = out / "stripes-layers.lines.json"
p3.write_text(json.dumps({"_note": "vertical lines found in the image. x = 0..1 across, strength = how prominent. "
                                   "Made by scripts/make_shape_png.py", "lines": found}, indent=2))
print(f"saved {p3}  ({len(found)} vertical lines found)")

if a.preview:
    for name, img in [("circles", circles), ("circles-soft", circles_soft),
                      ("lines", 0.5 + 0.5 * lines), ("lines-wide", 0.5 + 0.5 * lines_wide)]:
        path = out / f"preview-{name}.png"
        Image.fromarray(255 - to8(img), "L").save(path)
    print(f"previews saved as {out}/preview-*.png (delete them afterwards)")
