"""
Makes small, fast web versions of my images.

My original image files are big (some are over 15 MB and 5000 px wide), but on
the page each image is shown in a box of about 600 to 1200 px. A file much
bigger than its box only makes the page slow to load. So this script makes a
copy of each image that's just big enough to look sharp:

  - about twice the size of its box on the page, so it's sharp on screens with
    "retina" pixels too (those use 2 pixels for every 1 px in my CSS)
  - saved as .webp: a newer image format every browser supports. It's much
    smaller than PNG, and keeps see-through backgrounds (like my isometrics)

My originals are never changed. They're in src/assets/images-original/, and
the web versions go in public/images/ (that's what the site uses).

To add or change an image:
  1. put the original in src/assets/images-original/
  2. add a line to IMAGES below: the file name, and how wide or tall the web
     version should be (in px)
  3. run:  python3 scripts/make_web_images.py
  4. write the new .webp name in src/content/images.json

Needs: pip install pillow
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent  # the project folder
SRC = ROOT / "src" / "assets" / "images-original"
OUT = ROOT / "public" / "images"

# file name -> the size the web version should have:
#   ("width", 1400)  = 1400 px wide, height to match
#   ("height", 1300) = 1300 px tall, width to match
# Rule of thumb: twice the box size on the page. For a box that "covers" (fills
# and crops), the side that gets cropped can be bigger.
IMAGES = {
    # big plan, box 602 x 627 (fills the box, so it's sized by its height)
    "helhedsplan_traad.png": ("height", 1300),
    # wide image, box 1225 x 308 (fills the box, sized by its width)
    "concept.png": ("width", 2450),
    # plan detail (not on the page right now)
    "snit_traad.png": ("width", 1300),
    # the three isometrics, box 607 x 520 (shown whole)
    "iso1_eksisterende_traad.png": ("width", 1300),
    "iso2_50aar_traad.png": ("width", 1300),
    "iso3_100aar_traad.png": ("width", 1300),
}

QUALITY = 88  # 0 to 100. Higher = sharper lines, bigger file. 85 to 90 is good for drawings

OUT.mkdir(parents=True, exist_ok=True)
for name, (side, px) in IMAGES.items():
    src = SRC / name
    if not src.exists():
        print(f"  missing: {src} (skipped)")
        continue
    im = Image.open(src)
    w, h = im.size
    scale = px / (w if side == "width" else h)
    if scale < 1:  # only ever make images smaller, never blow them up
        im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    # keep see-through backgrounds, otherwise plain colors
    im = im.convert("RGBA" if "A" in im.mode else "RGB")
    out = OUT / (Path(name).stem + ".webp")
    im.save(out, "WEBP", quality=QUALITY, method=6)  # method 6 = slowest, smallest file
    print(f"  {name}: {w}x{h}, {src.stat().st_size / 1e6:.1f} MB  ->  {out.name}: "
          f"{im.size[0]}x{im.size[1]}, {out.stat().st_size / 1e6:.2f} MB")
