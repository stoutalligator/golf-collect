"""Turn a light effect painted on pure black into a transparent overlay (real alpha).

    python scripts/art/key-black.py <on-black.png> <out.png|out.webp>

Light on black is already "premultiplied": the brightest channel of each pixel is how much light there is. So alpha =
that brightest channel, and the colour is the pixel divided by alpha. Laid over a card with plain transparency this
brightens the picture where the effect is and leaves the rest alone. Used for the trading card overlays
(docs/plan/trading-cards.md); .webp is written at quality 90 with lossless alpha.
"""
import sys

import numpy as np
from PIL import Image

if len(sys.argv) != 3:
    sys.exit(__doc__)
a = np.asarray(Image.open(sys.argv[1]).convert("RGB")).astype(np.float32) / 255.0
alpha = a.max(axis=2)
safe = np.maximum(alpha, 1e-4)[..., None]
rgb = np.clip(a / safe, 0, 1)
rgba = np.dstack([(rgb * 255).astype(np.uint8), (alpha * 255).astype(np.uint8)])
im = Image.fromarray(rgba, "RGBA")
if sys.argv[2].lower().endswith(".webp"):
    im.save(sys.argv[2], "WEBP", quality=90, method=6, alpha_quality=100)
else:
    im.save(sys.argv[2], optimize=True)
print(im.size, "mean alpha", round(float(alpha.mean()), 3))
