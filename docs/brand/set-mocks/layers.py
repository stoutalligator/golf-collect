# The light-catching layers of the set award cards, made from their art: foil and shadow for the die-cut duck, and
# what the sign's reflective sheeting sends back. python docs/brand/set-mocks/layers.py && npm run art:sync
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_erosion, gaussian_filter

ART = Path(__file__).parents[3] / 'assets/art/awards'


def load(name):
    return np.asarray(Image.open(ART / f'{name}.webp').convert('RGBA'), np.float32) / 255


def save(name, rgb, alpha, q=80):
    px = np.dstack([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)])
    Image.fromarray((px * 255 + .5).astype(np.uint8), 'RGBA').save(ART / f'{name}.webp', quality=q, method=6)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- the duck: two sets of rainbow rays, and a shadow
duck = load('2027-ducks')
h, w = duck.shape[:2]
y, x = np.mgrid[0:h, 0:w].astype(np.float32)
alpha = duck[..., 3]
angle = np.arctan2(y - h * .48, x - w * .5) / (2 * np.pi)
dist = np.hypot(x - w * .5, y - h * .48) / w
specks = gaussian_filter((np.random.default_rng(4).random((h, w)) > .9965).astype(np.float32), .9) * 6
for name, shift in [('foil-a', 0.0), ('foil-b', .5)]:
    colour = .5 + .5 * np.cos(2 * np.pi * ((angle * 5 + dist * .9 + shift)[..., None] + np.array([0, .33, .67])))
    rays = smooth(.25, .9, .5 + .5 * np.cos(2 * np.pi * (angle * 18 + shift)))
    # Strongest round the outside, so the duck's face stays clear.
    reach = .3 + .7 * smooth(.14, .42, dist)
    save(f'2027-ducks-{name}', colour + specks[..., None], alpha * np.clip((.25 + .75 * rays) * reach + specks, 0, 1))
pad = 40
shadow = gaussian_filter(np.pad(alpha, pad), 14)
save('2027-ducks-shadow', np.zeros(shadow.shape + (3,)), np.roll(shadow, (12, 6), (0, 1)) * .8)

# ---------------------------------------------------------------- the sign: the streaks, and the white and lettering
sign = load('2027-signage')
h, w = sign.shape[:2]
r, g, b = sign[..., 0], sign[..., 1], sign[..., 2]
plate = Image.new('L', (w, h), 0)
ImageDraw.Draw(plate).rounded_rectangle((48, 282, w - 48, 738), radius=70, fill=255)
plate = np.asarray(plate, np.float32) / 255
gold = smooth(.35, .9, r) * smooth(.15, .6, r - b) * plate
save('2027-signage-glint-a', np.dstack([r * 1.15, g * 1.15, b]), gold)
white = smooth(.6, .95, np.minimum(np.minimum(r, g), b))
lettering = smooth(.75, 1, r) * smooth(.55, .8, g) * plate
save('2027-signage-glint-b', sign[..., :3] * 1.2, np.maximum(white, lettering * .8))
