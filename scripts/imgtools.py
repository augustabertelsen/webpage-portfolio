"""Small shared image helpers for my background scripts (numpy only, no scipy needed)."""

import numpy as np


def box_blur(img, r, axis):
    """Fast box blur (radius r px) along one axis using running sums."""
    r = int(round(r))
    if r < 1:
        return img
    pad = [(0, 0), (0, 0)]
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(img, pad, mode="edge"), axis=axis)
    hi = np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis)
    lo = np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)
    return (hi - lo) / (2 * r + 1)


def gaussian(img, sigma_x, sigma_y=None):
    """3 box blurs ≈ a gaussian blur. Separate sigma per axis (y = vertical)."""
    if sigma_y is None:
        sigma_y = sigma_x
    for sigma, axis in ((sigma_y, 0), (sigma_x, 1)):
        if sigma <= 0:
            continue
        r = np.sqrt(12 * sigma * sigma / 3 + 1) / 2  # box radius for 3 passes
        for _ in range(3):
            img = box_blur(img, r, axis)
    return img
