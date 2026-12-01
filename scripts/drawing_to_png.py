"""
Turns a drawing on a white background (like my isometric drawings) into a PNG
with a see-through background, ready to put on the site.

What it does, step by step:
  1. crops out the part I want (this is also how I cut off caption text, or
     cut one drawing out of an image that has several)
  2. (optional) makes it bigger with a high-quality method, so drawings that
     were small in the original come out at the same scale as the others
  3. finds the white BACKGROUND: only the white that is connected to the edge
     of the image. White that is enclosed by lines inside the drawing (building
     faces, the top of the site model) stays white, so nothing inside the
     drawing becomes see-through.
  4. makes the background transparent. The pixels right at the edge of the
     drawing get a soft, partly see-through edge, so there's no white halo
     when the drawing sits on a colored background.
  5. trims away the empty space around the drawing and saves a PNG

My original file is never changed.

Run from the project folder, for example:
    python3 scripts/drawing_to_png.py drawing.webp public/images/my-drawing.png --crop 0 0 990 575 --scale 2

For sketchy line drawings on off-white paper, a lower --white (the paper isn't
pure white) and --close (to bridge small gaps in the outline) help, for example:
    python3 scripts/drawing_to_png.py public/images/iso1_eksisterende_traad.png out.png --white 228 --close 6 --scale 0.65

Needs: pip install opencv-python numpy pillow
"""

import argparse

import cv2
import numpy as np
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument("src", help="the drawing (png, jpg or webp)")
p.add_argument("out", help="where to save the PNG")
p.add_argument("--crop", type=int, nargs=4, metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"),
               help="only keep this part of the image (in px)")
p.add_argument("--scale", type=float, default=1, help="how much bigger to make it (1 = same size)")
p.add_argument("--white", type=int, default=240,
               help="how light a pixel must be to count as background white (0 to 255)")
p.add_argument("--edge", type=int, default=2,
               help="how many px wide the soft edge along the drawing is")
p.add_argument("--pad", type=int, default=16, help="empty px to leave around the drawing")
p.add_argument("--close", type=int, default=0,
               help="bridge gaps in the outline up to about 2x this many px wide (0 = off). "
                    "For sketchy drawings where the outline isn't fully closed")
a = p.parse_args()

img = np.asarray(Image.open(a.src).convert("RGB"))

# 1. crop
if a.crop:
    left, top, right, bottom = a.crop
    img = img[top:bottom, left:right]

# 2. make it bigger
if a.scale != 1:
    img = cv2.resize(img, None, fx=a.scale, fy=a.scale, interpolation=cv2.INTER_LANCZOS4)

# 3. find the background: white areas that touch the edge of the image.
#    connectedComponents gives every separate white area its own number (a "label").
#    Connectivity 4 means pixels only connect straight up/down/left/right, so the
#    white can't sneak diagonally through a thin line into the drawing.
white = (img.min(axis=2) >= a.white).astype(np.uint8)

# --close: if the outline has small gaps, the background would "leak" through them
# into the drawing (for example into a white surface of the model). So the lines
# are first made thicker (dilate = grow every dark area by `close` px in all
# directions), which fills the gaps, and the background is found with those
# thicker lines as walls.
barrier_white = white
if a.close > 0:
    k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * a.close + 1, 2 * a.close + 1))
    thick_lines = cv2.dilate(1 - white, k)
    barrier_white = white & (1 - thick_lines)

count, labels = cv2.connectedComponents(barrier_white, connectivity=4)
border_labels = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]])))
border_labels.discard(0)  # label 0 is "not white"
background = np.isin(labels, list(border_labels))

if a.close > 0:
    # The thicker lines also covered a thin band of real background along the
    # outside of the drawing. Grow the background back by the same amount, but
    # only over white pixels, so the drawing gets its real outline again. This
    # only reaches `close` px, so it can't flood back in through a gap.
    background = cv2.dilate(background.astype(np.uint8), k).astype(bool) & white.astype(bool)

# 4. transparency
#    The background gets alpha 0 (fully see-through). Everything else stays solid,
#    except a thin band of pixels right next to the background: those get a soft
#    edge. "Color to alpha": a pixel that is part white becomes partly see-through,
#    and its color is corrected so it looks exactly the same on white as before.
rgb = img.astype(np.float32)
alpha = np.ones(background.shape, np.float32)
alpha[background] = 0

kernel = np.ones((2 * a.edge + 1, 2 * a.edge + 1), np.uint8)
near_background = cv2.dilate(background.astype(np.uint8), kernel).astype(bool) & ~background
edge_alpha = (255 - rgb.min(axis=2)) / 255  # how far from white the pixel is
alpha[near_background] = np.clip(edge_alpha[near_background], 0, 1)

safe = np.maximum(alpha, 1e-3)[..., None]
color = np.where(near_background[..., None], (rgb - 255 * (1 - alpha[..., None])) / safe, rgb)
color = np.clip(color, 0, 255)

out = np.dstack([color, alpha * 255]).round().astype(np.uint8)

# 5. trim the empty space around the drawing
ys, xs = np.where(out[..., 3] > 0)
y0, y1 = max(ys.min() - a.pad, 0), min(ys.max() + a.pad + 1, out.shape[0])
x0, x1 = max(xs.min() - a.pad, 0), min(xs.max() + a.pad + 1, out.shape[1])
out = out[y0:y1, x0:x1]

Image.fromarray(out, "RGBA").save(a.out, optimize=True)
print(f"saved {a.out} ({out.shape[1]} x {out.shape[0]} px)")
