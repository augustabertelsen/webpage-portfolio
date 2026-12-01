"""
Traces a single drawn line in an image (like the wavy line in my reference
image) and saves it as a list of points, for the line layer of my background.

What it does, step by step:
  1. finds the dark pixels, and keeps only the biggest connected dark shape.
     That's the line. Text, icons and other small marks are separate shapes,
     so they're left out automatically.
  2. measures, for every pixel of the line, how far it is from the line's edge
     ("distance transform"). In the middle of the line that's half its thickness.
  3. walks along the line from its top end to its bottom end. At each step it
     looks around in a small circle, finds where the line continues forward,
     and moves to the middle of that spot. This works even where the line goes
     sideways or loops back up, which a simple "one point per row" method can't.
  4. smooths the path a little and spreads the points evenly along it
  5. saves the points as JSON: x and y from 0 to 1 (part of the image's width
     and height), and w = the line's thickness at that point (part of the width)

Run from the project folder:
    python3 scripts/trace_line.py src/assets/backgrounds/source/line-reference.webp src/assets/backgrounds/line-path.json

Needs: pip install opencv-python numpy pillow
"""

import argparse
import json
import math

import cv2
import numpy as np
from PIL import Image

p = argparse.ArgumentParser()
p.add_argument("src", help="the image with the line")
p.add_argument("out", help="where to save the JSON")
p.add_argument("--dark", type=int, default=110, help="how dark a pixel must be to count as line (0 to 255)")
p.add_argument("--step", type=float, default=14,
               help="px per step when walking along the line. Must be bigger than the line is thick")
p.add_argument("--points", type=int, default=240, help="how many points to save")
a = p.parse_args()

gray = np.asarray(Image.open(a.src).convert("L"))
H, W = gray.shape

# 1. the biggest dark shape = the line
dark = (gray < a.dark).astype(np.uint8)
count, labels, stats, _ = cv2.connectedComponentsWithStats(dark, connectivity=8)
biggest = 1 + int(np.argmax(stats[1:, cv2.CC_STAT_AREA]))
line = (labels == biggest).astype(np.uint8)
# close tiny gaps inside the stroke, so the walk doesn't get stuck
line = cv2.morphologyEx(line, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))

# 2. distance to the edge of the line, for every line pixel
dist = cv2.distanceTransform(line, cv2.DIST_L2, 5)

def on_line(x, y):
    xi, yi = int(round(x)), int(round(y))
    return 0 <= xi < W and 0 <= yi < H and line[yi, xi] > 0

# 3. walk. Start in the middle of the line's topmost row.
ys, xs = np.nonzero(line)
top = ys.min()
x, y = float(xs[ys == top].mean()), float(top)
direction = (0.0, 1.0)  # start by heading down
path = [(x, y)]
radius = a.step

for _ in range(20000):
    # look at a ring of points around the current one, every 3 degrees
    hits = []
    for deg in range(0, 360, 3):
        ang = math.radians(deg)
        px, py = x + radius * math.cos(ang), y + radius * math.sin(ang)
        hits.append((deg, on_line(px, py), px, py))
    # group neighbouring "on the line" angles into arcs (each arc = one way the line goes)
    arcs, cur = [], []
    for deg, hit, px, py in hits:
        if hit:
            cur.append((px, py))
        elif cur:
            arcs.append(cur)
            cur = []
    if cur:
        if arcs and hits[0][1]:  # the ring wraps around: join the last arc to the first
            arcs[0] = cur + arcs[0]
        else:
            arcs.append(cur)
    if not arcs:
        break
    # the arc that points most "forward" is where the line continues
    best, best_dot = None, -2
    for arc in arcs:
        cx = sum(p[0] for p in arc) / len(arc)
        cy = sum(p[1] for p in arc) / len(arc)
        dx, dy = cx - x, cy - y
        n = math.hypot(dx, dy) or 1
        dot = (dx * direction[0] + dy * direction[1]) / n
        if dot > best_dot:
            best, best_dot = (cx, cy, dx / n, dy / n), dot
    if best_dot < 0.2:  # nothing ahead: the end of the line
        break
    nx, ny, ddx, ddy = best
    # turn smoothly (mix the old direction with the new one), so small bumps don't throw it off
    direction = (0.5 * direction[0] + 0.5 * ddx, 0.5 * direction[1] + 0.5 * ddy)
    n = math.hypot(*direction) or 1
    direction = (direction[0] / n, direction[1] / n)
    x, y = nx, ny
    path.append((x, y))
    if y >= H - 2 or x <= 1 or x >= W - 2:
        break

path = np.array(path)

# 4. smooth (average each point with its neighbours) and spread evenly along the path
k = 5
pad = np.pad(path, ((k, k), (0, 0)), mode="edge")
smooth = np.array([pad[i:i + 2 * k + 1].mean(axis=0) for i in range(len(path))])
seg = np.hypot(*np.diff(smooth, axis=0).T)
along = np.concatenate([[0], np.cumsum(seg)])
targets = np.linspace(0, along[-1], a.points)
px = np.interp(targets, along, smooth[:, 0])
py = np.interp(targets, along, smooth[:, 1])

# thickness: the biggest distance-to-edge near each point, times 2
def thickness(x, y):
    xi, yi = int(round(x)), int(round(y))
    win = dist[max(yi - 4, 0):yi + 5, max(xi - 4, 0):xi + 5]
    return 2 * float(win.max()) if win.size else 0.0

ws = np.array([thickness(x, y) for x, y in zip(px, py)])
ws = np.convolve(np.pad(ws, 3, mode="edge"), np.ones(7) / 7, mode="valid")  # smooth the thickness too
# at the very ends the line leaves the image and gets cut thin, so every point
# gets at least half the usual thickness
ws = np.maximum(ws, 0.5 * np.median(ws))

# 5. save
points = [{"x": round(x / W, 5), "y": round(y / H, 5), "w": round(w / W, 5)} for x, y, w in zip(px, py, ws)]
with open(a.out, "w") as f:
    json.dump({"source": a.src, "width": W, "height": H, "points": points}, f)
print(f"saved {a.out}: {len(points)} points, line from y {py.min():.0f} to {py.max():.0f} of {H}, "
      f"thickness {ws.min():.1f} to {ws.max():.1f} px")
