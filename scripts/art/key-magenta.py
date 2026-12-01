"""Turn a frame painted on flat magenta into a transparent PNG and measure its window.

    python scripts/art/key-magenta.py <painted.png> <out.png|out.webp>

Image tools can't export transparency, so frames are generated on solid magenta (#FF00FF), with the art window
painted magenta too (assets/_prompts/README.md). This keys the magenta out:
  * magenta touching the image edge is the background -> transparent
  * magenta enclosed by the frame is the window       -> transparent (the app draws the course art under it)
Edges are feathered and de-fringed (the pink halo an image tool leaves around the artwork is removed).

An .webp output (what the app ships: about 7x smaller than PNG, lossless transparency) is written at quality 92.

Prints one JSON line: the size, the window's bounding box (x, y, w, h), its area, and the count of windows found.
Used for the course trading cards (docs/plan/trading-cards.md); the numbers go in src/art/cards.json.
"""
import json
import sys

import numpy as np
from PIL import Image
from scipy import ndimage


def key(src: str, dst: str) -> dict:
    im = Image.open(src).convert("RGB")
    a = np.asarray(im).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    # Magenta-ish: high red and blue, low green, with room for the noise an image tool adds.
    mag = (r > 165) & (b > 165) & (g < 120) & (np.abs(r - b) < 100)

    labels, n = ndimage.label(mag, structure=np.ones((3, 3)))
    edge = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    sizes = ndimage.sum(mag, labels, index=range(1, n + 1))
    background = np.isin(labels, list(edge))
    # Windows: enclosed magenta regions big enough to be one (not specks of pink paint).
    window_ids = [i + 1 for i, s in enumerate(sizes) if (i + 1) not in edge and s > 4000]
    window = np.isin(labels, window_ids)

    removed = background | window
    # Eat the fringe: grow the removed area a little, then feather its edge.
    grown = ndimage.binary_dilation(removed, iterations=2)
    alpha = 1.0 - ndimage.gaussian_filter(grown.astype(np.float32), 0.9)
    alpha = np.clip(alpha * 1.15 - 0.075, 0, 1)
    alpha[removed] = 0

    # De-spill: near the cut, take the magenta tint out of the colour.
    near = ndimage.binary_dilation(removed, iterations=5) & ~removed
    spill = np.clip(np.minimum(r, b) - g, 0, None) * near
    out = a.copy()
    out[..., 0] = np.clip(r - spill * 0.9, 0, 255)
    out[..., 2] = np.clip(b - spill * 0.9, 0, 255)

    # Art that runs right to the image edge has no magenta beyond it to key out, so a pink fringe can sit on the outermost
    # pixels: drop pinkish pixels within 4 px of the border.
    border = np.zeros(alpha.shape, bool)
    border[:4, :] = border[-4:, :] = border[:, :4] = border[:, -4:] = True
    alpha[border & ((np.minimum(r, b) - g) > 25)] = 0

    rgba = np.dstack([out.astype(np.uint8), (alpha * 255).astype(np.uint8)])
    out_im = Image.fromarray(rgba, "RGBA")
    if dst.lower().endswith(".webp"):
        out_im.save(dst, "WEBP", quality=92, method=6, alpha_quality=100)
    else:
        out_im.save(dst, optimize=True)

    ys, xs = np.nonzero(window)
    info = {"size": [im.width, im.height], "windows": len(window_ids), "windowArea": int(window.sum())}
    if len(xs):
        info["window"] = {"x": int(xs.min()), "y": int(ys.min()), "w": int(xs.max() - xs.min() + 1), "h": int(ys.max() - ys.min() + 1)}
    return info


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    print(json.dumps(key(sys.argv[1], sys.argv[2])))
