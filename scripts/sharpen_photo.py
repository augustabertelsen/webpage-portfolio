"""
Makes a small or grainy photo look cleaner and sharper for the website.

What it does, step by step:
  1. (optional) crops the photo, for example to cut off things like a
     phone gallery's buttons or a "2/2" badge from a screenshot
  2. removes a little of the grain (gently, so skin doesn't turn waxy)
  3. makes the photo 2x bigger with a high-quality method (Lanczos)
  4. sharpens it gently (an "unsharp mask": it boosts edges a bit)
  5. saves it as a good-quality jpg

It can't add detail that isn't in the photo. It just makes what's there look
cleaner and crisper. The best result always comes from the original, full-size
photo.

My original file is never changed. The result is saved as a new file.

Run from the project folder:
    python3 scripts/sharpen_photo.py public/images/portrait.jpeg public/images/portrait-hq.jpg --crop 110 0 720 814
    python3 scripts/sharpen_photo.py my-photo.jpg public/images/my-photo-hq.jpg

Needs: pip install opencv-python numpy
"""

import argparse

import cv2

p = argparse.ArgumentParser()
p.add_argument("src", help="the photo to improve")
p.add_argument("out", help="where to save the result (a new file)")
p.add_argument("--crop", type=int, nargs=4, metavar=("LEFT", "TOP", "RIGHT", "BOTTOM"),
               help="only keep this part of the photo (in pixels)")
p.add_argument("--grain", type=float, default=2,
               help="how much grain to remove. 0 = none, 2 = gentle, 5+ = skin starts looking waxy")
p.add_argument("--scale", type=float, default=2, help="how much bigger to make it")
p.add_argument("--sharpen", type=float, default=0.6, help="how much to sharpen. 0 = not at all, 1 = a lot")
p.add_argument("--quality", type=int, default=92, help="jpg quality, 0 to 100")
a = p.parse_args()

img = cv2.imread(a.src)  # OpenCV loads the photo as a grid of pixel values
if img is None:
    raise SystemExit(f"could not open {a.src}")

# 1. crop
if a.crop:
    left, top, right, bottom = a.crop
    img = img[top:bottom, left:right]

# 2. remove a little grain. "Non-local means" compares small patches of the photo
#    and averages similar ones, so it removes noise but keeps edges.
if a.grain > 0:
    img = cv2.fastNlMeansDenoisingColored(img, None, h=a.grain, hColor=a.grain,
                                          templateWindowSize=7, searchWindowSize=21)

# 3. make it bigger
if a.scale != 1:
    img = cv2.resize(img, None, fx=a.scale, fy=a.scale, interpolation=cv2.INTER_LANCZOS4)

# 4. unsharp mask: result = photo + amount x (photo - blurred photo).
#    The difference between the photo and a blurred copy is exactly the edges,
#    so adding a bit more of it makes the edges crisper.
if a.sharpen > 0:
    blurred = cv2.GaussianBlur(img, (0, 0), 1.5)
    img = cv2.addWeighted(img, 1 + a.sharpen, blurred, -a.sharpen, 0)

# 5. save
cv2.imwrite(a.out, img, [cv2.IMWRITE_JPEG_QUALITY, a.quality, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
print(f"saved {a.out} ({img.shape[1]} x {img.shape[0]} px)")
