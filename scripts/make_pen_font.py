"""
Makes my own handwriting font, "Augusta Pen", from the free font Comforter Brush
(Google Fonts, SIL Open Font License, which allows changing it as long as the
changed font gets its own name and keeps the license).

Comforter Brush is written with a thick, rough brush and leans to the right.
This script turns it into a thin, slightly shaky pen line that stands more
upright, with a bit more room between the letters.

What it does with every letter (a "glyph"), step by step:
  1. draws the letter big, as a black and white picture (raster)
  2. straightens it: leans it back by --unslant degrees ("shear")
  3. thins it into a pen line: first fills the small holes in the brush
     texture (--fill-holes) and smooths the rough brush edges (--smooth),
     then finds the middle line of every stroke ("skeleton"), cuts off the
     short side branches that bumps in the edge leave behind (--prune), and
     draws a thin line along it (--pen units thick). Where the brush was very
     thick, a little of that thickness is kept (--keep), so the line isn't
     completely even, like a real pen pressed a bit harder
  4. makes it a bit shaky: moves the pixels around with smooth random noise
     (--wobble units), so the lines aren't perfectly smooth
  5. traces the picture back into outlines, the way a font stores letters
  6. makes the letters --wider and adds --spacing units of room after each one
Then it saves a new font file with the new name.

Font sizes are in "units": a letter is 1000 units tall (the "em").

Run from the project folder. I make three weights, each with a thicker pen
and keeping a bit more of the brush's thickness:
    python3 scripts/make_pen_font.py src/assets/fonts-source/comforter-brush.ttf src/assets/fonts/augusta-pen-light.woff --style Light --weight 300 --pen 24 --keep 0.12
    python3 scripts/make_pen_font.py src/assets/fonts-source/comforter-brush.ttf src/assets/fonts/augusta-pen-regular.woff --style Regular --weight 400 --pen 40 --keep 0.2
    python3 scripts/make_pen_font.py src/assets/fonts-source/comforter-brush.ttf src/assets/fonts/augusta-pen-bold.woff --style Bold --weight 700 --pen 62 --keep 0.3

Needs: pip install fonttools opencv-python numpy
"""

import argparse
import math

import cv2
import numpy as np
from fontTools.pens.basePen import BasePen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

p = argparse.ArgumentParser()
p.add_argument("src", help="the font to start from (.ttf)")
p.add_argument("out", help="where to save the new font (.woff or .ttf)")
p.add_argument("--name", default="Augusta Pen", help="the new font's name")
p.add_argument("--style", default="Light", help="the weight's name: Light, Regular or Bold")
p.add_argument("--weight", type=int, default=300, help="the weight as a number: 300 light, 400 regular, 700 bold")
p.add_argument("--pen", type=float, default=24, help="pen line thickness, in units")
p.add_argument("--smooth", type=float, default=12, help="units: how much to smooth the rough brush edges first")
p.add_argument("--prune", type=float, default=45, help="units: side branches shorter than this are cut off")
p.add_argument("--fill-holes", type=float, default=40,
               help="units: holes in the brush texture smaller than this (across) are filled, so the pen line "
                    "doesn't split around them. Real holes, like inside an o, are bigger and stay open")
p.add_argument("--keep", type=float, default=0.12,
               help="0..1: how much of the brush's extra thickness to keep where it was thick")
p.add_argument("--unslant", type=float, default=8, help="degrees to lean the letters back toward upright")
p.add_argument("--wobble", type=float, default=6, help="units of shakiness")
p.add_argument("--wobble-size", type=float, default=120, help="units: how long each wobble is (bigger = slower waves)")
p.add_argument("--wider", type=float, default=1.08, help="make every letter this much wider (1 = the same)")
p.add_argument("--spacing", type=float, default=40, help="extra units of room after every letter")
p.add_argument("--res", type=float, default=0.5, help="px per unit when drawing the letters (higher = more detail, slower)")
p.add_argument("--seed", type=int, default=7, help="random seed, so the wobble is the same every time I run it")
a = p.parse_args()

font = TTFont(a.src)
glyph_set = font.getGlyphSet()
upm = font["head"].unitsPerEm
res = a.res
rng = np.random.default_rng(a.seed)

# The whole font shares one smooth noise field for the wobble, so neighbouring
# letters wobble in a similar, natural way.
NOISE_PX = 2048
def smooth_noise(size_units):
    blur = max(3, int(size_units * res) | 1)
    n = rng.standard_normal((NOISE_PX, NOISE_PX)).astype(np.float32)
    n = cv2.GaussianBlur(n, (0, 0), blur / 3)
    return n / (n.std() + 1e-6)
noise_x = smooth_noise(a.wobble_size)
noise_y = smooth_noise(a.wobble_size)


class PolygonPen(BasePen):
    """Collects a letter's outline as a list of polygons (curves split into
    short straight pieces), so it can be drawn as a picture."""
    def __init__(self, glyph_set):
        super().__init__(glyph_set)
        self.polys, self.cur = [], []
    def _moveTo(self, pt):
        self.cur = [pt]
    def _lineTo(self, pt):
        self.cur.append(pt)
    def _curveToOne(self, p1, p2, p3):
        p0 = self.cur[-1]
        for i in range(1, 9):
            t = i / 8
            mt = 1 - t
            self.cur.append((mt**3 * p0[0] + 3 * mt * mt * t * p1[0] + 3 * mt * t * t * p2[0] + t**3 * p3[0],
                             mt**3 * p0[1] + 3 * mt * mt * t * p1[1] + 3 * mt * t * t * p2[1] + t**3 * p3[1]))
    def _qCurveToOne(self, p1, p2):
        p0 = self.cur[-1]
        for i in range(1, 7):
            t = i / 6
            mt = 1 - t
            self.cur.append((mt * mt * p0[0] + 2 * mt * t * p1[0] + t * t * p2[0],
                             mt * mt * p0[1] + 2 * mt * t * p1[1] + t * t * p2[1]))
    def _closePath(self):
        if len(self.cur) > 2:
            self.polys.append(self.cur)
        self.cur = []
    _endPath = _closePath


def thin(mask):
    """Zhang-Suen thinning: peels pixels off the edges of every stroke, a layer
    at a time, until only a 1 px wide middle line is left (the "skeleton")."""
    img = (mask > 0).astype(np.uint8)
    while True:
        changed = False
        for step in (0, 1):
            P = np.pad(img, 1)
            n = [P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:], P[2:, 2:], P[2:, 1:-1], P[2:, :-2], P[1:-1, :-2], P[:-2, :-2]]
            B = sum(n)
            A = sum(((n[i] == 0) & (n[(i + 1) % 8] == 1)).astype(np.uint8) for i in range(8))
            if step == 0:
                c = (n[0] * n[2] * n[4] == 0) & (n[2] * n[4] * n[6] == 0)
            else:
                c = (n[0] * n[2] * n[6] == 0) & (n[0] * n[4] * n[6] == 0)
            remove = (img == 1) & (B >= 2) & (B <= 6) & (A == 1) & c
            if remove.any():
                img[remove] = 0
                changed = True
        if not changed:
            return img


NEIGHBOURS = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]

def count_neighbours(img):
    P = np.pad(img, 1)
    H, W = img.shape
    return sum(P[1 + dy:1 + dy + H, 1 + dx:1 + dx + W] for dy, dx in NEIGHBOURS)

def prune(skel, length):
    """Cuts off short side branches ("spurs") of a skeleton.
    1. peel off line ends `length` times: every short branch disappears
       (but the real strokes also get `length` px shorter at their ends)
    2. grow the remaining ends back along the original skeleton for the same
       number of steps, so the real strokes get their length back. The short
       branches don't come back, because they started at a crossing, not at an end."""
    img = skel.copy()
    for _ in range(length):
        ends = (img == 1) & (count_neighbours(img) <= 1)
        if not ends.any():
            break
        img[ends] = 0
    grow = ((img == 1) & (count_neighbours(img) == 1)).astype(np.uint8)
    kernel = np.ones((3, 3), np.uint8)
    for _ in range(length):
        grow = cv2.dilate(grow, kernel) & skel & (1 - img)
        if not grow.any():
            break
        img = img | grow
    return img


def process(name):
    """Returns the new outline (list of contours in font units) and the
    letter's left/right edges, or None for empty letters like the space."""
    pen = PolygonPen(glyph_set)
    glyph_set[name].draw(pen)
    if not pen.polys:
        return None
    pts = np.concatenate([np.array(poly) for poly in pen.polys])
    margin = 120  # room around the letter for the shear, the pen and the wobble
    x0, y0 = pts.min(axis=0) - margin
    x1, y1 = pts.max(axis=0) + margin
    W = int(math.ceil((x1 - x0) * res))
    H = int(math.ceil((y1 - y0) * res))

    def to_px(poly):  # font units (y up) -> picture px (y down)
        return np.array([[(x - x0) * res, (y1 - y) * res] for x, y in poly], np.float32)

    # 1. draw it. Each contour adds +1 or -1 depending on which way it goes round,
    #    so overlapping brush strokes fill correctly ("nonzero" rule, like the font)
    winding = np.zeros((H, W), np.int16)
    for poly in pen.polys:
        one = np.zeros((H, W), np.uint8)
        cv2.fillPoly(one, [np.round(to_px(poly) * 16).astype(np.int32)], 1, lineType=cv2.LINE_8, shift=4)
        area = sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1]
                   for i in range(len(poly)))
        winding += one.astype(np.int16) * (1 if area < 0 else -1)
    mask = (winding != 0).astype(np.uint8) * 255

    # 2. straighten: shift every row sideways in proportion to its height
    shear = math.tan(math.radians(a.unslant))
    base_row = (y1 - 0) * res  # the baseline (y = 0) stays where it is
    M = np.float32([[1, shear, -shear * base_row], [0, 1, 0]])
    mask = cv2.warpAffine(mask, M, (W, H), flags=cv2.INTER_LINEAR)
    mask = (mask > 127).astype(np.uint8)

    # 3. pen line: the middle line of every stroke, drawn thicker again, plus a
    #    bit of the original where the brush was thick
    if mask.any():
        dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)  # px from the stroke's edge
        # fill small holes: white areas that don't touch the edge of the picture
        # and are smaller than fill_holes x fill_holes units
        if a.fill_holes > 0:
            count, labels, stats, _ = cv2.connectedComponentsWithStats((1 - mask).astype(np.uint8), connectivity=4)
            limit = (a.fill_holes * res) ** 2
            for k in range(1, count):
                x, y, w, h, area = stats[k]
                touches_edge = x == 0 or y == 0 or x + w >= mask.shape[1] or y + h >= mask.shape[0]
                if not touches_edge and area < limit:
                    mask[labels == k] = 1
        # smooth the rough brush edge (blur, then black/white again), so its
        # bumps don't turn into little side branches
        if a.smooth > 0:
            soft = cv2.GaussianBlur(mask.astype(np.float32), (0, 0), a.smooth * res / 2)
            mask = (soft > 0.5).astype(np.uint8)
        skeleton = thin(mask)
        if a.prune > 0:
            skeleton = prune(skeleton, int(round(a.prune * res)))
        pen_r = max(1, int(round(a.pen * res / 2)))
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * pen_r + 1, 2 * pen_r + 1))
        line = cv2.dilate(skeleton, kernel)
        # keep the original where it's thicker than the pen line by enough
        extra = dist > (pen_r + (dist.max() - pen_r) * (1 - a.keep)) if a.keep > 0 else np.zeros_like(mask, bool)
        mask = ((line > 0) | extra).astype(np.uint8)

    # 4. shake: move every pixel a little, following the smooth noise field
    if a.wobble > 0:
        ox = int(rng.integers(0, NOISE_PX - W)) if W < NOISE_PX else 0
        oy = int(rng.integers(0, NOISE_PX - H)) if H < NOISE_PX else 0
        amp = a.wobble * res
        gx, gy = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
        map_x = gx + noise_x[oy:oy + H, ox:ox + W] * amp
        map_y = gy + noise_y[oy:oy + H, ox:ox + W] * amp
        mask = cv2.remap(mask * 255, map_x, map_y, cv2.INTER_LINEAR)
        mask = (mask > 127).astype(np.uint8)

    # 5. trace the outlines (outer edges and holes) back into font units
    mask = cv2.GaussianBlur(mask * 255, (3, 3), 0)  # soften the pixel steps first
    contours, hierarchy = cv2.findContours((mask > 127).astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
    out = []
    for i, c in enumerate(contours):
        if len(c) < 6:
            continue
        c = cv2.approxPolyDP(c, 0.7, True)  # fewer points, same shape (0.7 px tolerance)
        if len(c) < 3:
            continue
        pts_u = [((px / res) + x0, y1 - (py / res)) for px, py in c[:, 0, :]]
        is_hole = hierarchy[0][i][3] != -1
        area = sum(pts_u[k][0] * pts_u[(k + 1) % len(pts_u)][1] - pts_u[(k + 1) % len(pts_u)][0] * pts_u[k][1]
                   for k in range(len(pts_u)))
        # TrueType: outer edges go clockwise (negative area), holes counter-clockwise
        if (not is_hole and area > 0) or (is_hole and area < 0):
            pts_u.reverse()
        out.append(pts_u)
    return out


order = font.getGlyphOrder()
glyf = font["glyf"]
hmtx = font["hmtx"]
new_glyphs = {}
for i, name in enumerate(order):
    contours = process(name)
    tpen = TTGlyphPen(None)
    if contours:
        for poly in contours:
            # 6. wider: stretch sideways around the letter's left side
            tpen.moveTo((round(poly[0][0] * a.wider), round(poly[0][1])))
            for x, y in poly[1:]:
                tpen.lineTo((round(x * a.wider), round(y)))
            tpen.closePath()
    new_glyphs[name] = tpen.glyph()
    if i % 40 == 0:
        print(f"  {i}/{len(order)} letters done")

for name, g in new_glyphs.items():
    glyf[name] = g
    g.recalcBounds(glyf)
    adv, _ = hmtx[name]
    lsb = g.xMin if hasattr(g, "xMin") and g.numberOfContours else 0
    hmtx[name] = (int(round(adv * a.wider + a.spacing)) if adv else 0, lsb)

# The old hinting (instructions for sharp pixels at small sizes) belongs to the
# old outlines, so it goes.
for tag in ("fpgm", "prep", "cvt ", "hdmx", "VDMX", "LTSH"):
    if tag in font:
        del font[tag]

# New name (the license asks for this), and a note where it comes from.
# Each weight (light, regular, bold) is its own file with the same family name.
# On the site they're tied together with @font-face (typography.css).
family = a.name
ps = family.replace(" ", "") + "-" + a.style
for rec in font["name"].names:
    if rec.nameID in (1, 16):
        rec.string = family
    elif rec.nameID in (2, 17):
        rec.string = a.style
    elif rec.nameID == 4:
        rec.string = f"{family} {a.style}"
    elif rec.nameID == 6:
        rec.string = ps
    elif rec.nameID == 3:
        rec.string = f"{ps};made from Comforter Brush"
font["OS/2"].usWeightClass = a.weight
font["name"].setName(
    "Made from Comforter Brush (Copyright 2015 The Comforter Brush Project Authors), "
    "with thinner, more upright pen strokes. SIL Open Font License 1.1.", 10, 3, 1, 0x409)

if a.out.endswith(".woff"):
    font.flavor = "woff"
font.save(a.out)
print(f"saved {a.out}")
