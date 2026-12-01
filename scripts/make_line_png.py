"""
Turns a coloured line image into a smooth "lines only" PNG for the wave background.

What comes out is NOT a normal picture: the alpha channel is an "edge field".
  alpha > 0.5  = inside a line
  alpha < 0.5  = background
  alpha = 0.5  = exactly on the line's edge
The website cuts the edge at 0.5 at whatever size it's displayed, so lines stay
razor-sharp even when enlarged, and line thickness can be changed later
(lineWeight in src/config.js) without re-running this script.
(Opened in a normal image viewer the PNG looks soft/blurry. That's expected.)

Steps:
  1. find the lines (pixels that are redder than blue)
  2. upscale
  3. blur -> removes pixel steps and small wiggles (= smoother, rounder, straighter lines)
  4. compare every pixel with its neighbourhood average -> keeps thin, faint
     lines as well as thick ones ("adaptive threshold")
  5. save as black + alpha edge field

Run from the project folder:
    python3 scripts/make_line_png.py
    python3 scripts/make_line_png.py --smooth-y 4        # even softer / straighter
    python3 scripts/make_line_png.py --preview           # also saves a crisp preview to look at

Needs: pip install pillow numpy
"""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image

from imgtools import gaussian  # shared blur helpers (scripts/imgtools.py)

p = argparse.ArgumentParser()
p.add_argument("--src", default="src/assets/backgrounds/source/waves-source.jpg")
p.add_argument("--out", default="src/assets/backgrounds/waves-lines.png")
p.add_argument("--low", type=float, default=-70, help="R-B value that counts as pure background")
p.add_argument("--high", type=float, default=120, help="R-B value that counts as a full line")
p.add_argument("--scale", type=int, default=3, help="upscale factor (source is small)")
p.add_argument("--smooth-x", type=float, default=0.7,
               help="sideways blur in SOURCE px. Keep small or the thin lines merge")
p.add_argument("--smooth-y", type=float, default=2.6,
               help="blur ALONG the (mostly vertical) lines, in SOURCE px. "
                    "Higher = straighter, smoother, more continuous lines")
p.add_argument("--local", type=float, default=5.0,
               help="neighbourhood size (source px) for the adaptive threshold")
p.add_argument("--floor", type=float, default=0.22,
               help="minimum strength that can ever be a line (removes faint noise)")
p.add_argument("--ceiling", type=float, default=0.6,
               help="anything at least this strong is always a line (keeps big shapes solid)")
p.add_argument("--bias", type=float, default=0.02, help="+ = thinner lines, - = thicker lines")
p.add_argument("--edge", type=float, default=2.5,
               help="how many output pixels the soft edge field spans (keep it around 2 to 4)")
p.add_argument("--preview", action="store_true", help="also save <out>-preview.png (crisp, on white)")
a = p.parse_args()


src = Image.open(a.src).convert("RGB")
rgb = np.asarray(src).astype(np.float32)

# 1. line strength 0..1
diff = rgb[..., 0] - rgb[..., 2]
s = np.clip((diff - a.low) / (a.high - a.low), 0, 1).astype(np.float32)

# 2. upscale (smooth bicubic, in floating point)
w, h = src.size
S = np.asarray(Image.fromarray(s, "F").resize((w * a.scale, h * a.scale), Image.BICUBIC))
S = np.clip(S, 0, 1)

# 3. smooth away pixel steps + small wiggles
S = gaussian(S, a.smooth_x * a.scale, a.smooth_y * a.scale)

# 4. adaptive threshold: a pixel is "line" if it's stronger than its surroundings
local = gaussian(S, a.local * a.scale)
threshold = np.clip(local + a.bias, a.floor, a.ceiling)
field = S - threshold

# 5. turn into an edge field: 0.5 = edge, spread over ~`edge` output pixels
grad = np.hypot(*np.gradient(S))                      # how fast strength changes per px
gain = 1.0 / (np.maximum(grad, 1e-4) * a.edge * 2)    # normalise so the ramp width is ~constant
alpha = np.clip(0.5 + field * gain, 0, 1)

out = np.zeros((alpha.shape[0], alpha.shape[1], 2), dtype=np.uint8)  # grey + alpha (smaller file)
out[..., 1] = np.round(alpha * 255).astype(np.uint8)
Path(a.out).parent.mkdir(parents=True, exist_ok=True)
Image.fromarray(out, "LA").save(a.out, optimize=True)
print(f"saved {a.out}  ({out.shape[1]}x{out.shape[0]}px, {Path(a.out).stat().st_size // 1024} KB)")

if a.preview:
    crisp = np.clip((alpha - 0.5) * 4 + 0.5, 0, 1)  # what the website will show
    prev = (255 - crisp * 255).astype(np.uint8)
    path = str(Path(a.out).with_name(Path(a.out).stem + "-preview.png"))
    Image.fromarray(prev, "L").save(path)
    print(f"preview  {path}")
