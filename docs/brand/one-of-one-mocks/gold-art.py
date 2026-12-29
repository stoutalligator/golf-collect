# Makes the 1/1 insert layers (D2 solid gold duck, S1 gold sign) from the regular art.
# python docs/brand/one-of-one-mocks/gold-art.py && npm run art:sync
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(__file__).resolve().parents[3] / 'assets' / 'art' / 'inserts'
GOLD = [(0, '241600'), (0.3, '6e4a08'), (0.55, 'b98a14'), (0.75, 'efbe35'), (0.9, 'ffdf74'), (1, 'fff8d0')]


def ramp(stops):
    at = [s[0] for s in stops]
    rgb = np.array([[int(s[1][i:i + 2], 16) for i in (0, 2, 4)] for s in stops], float)
    x = np.linspace(0, 1, 256)
    return np.stack([np.interp(x, at, rgb[:, c]) for c in range(3)], axis=1)


def load(name):
    for ext in ('webp', 'png'):
        p = ART / f'{name}.{ext}'
        if p.exists():
            return np.array(Image.open(p).convert('RGBA'), float)
    raise FileNotFoundError(name)


def save(a, name):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(ART / f'{name}.webp', quality=88, method=6)


def tone(a, lut, pick=None):
    """Repaints pixels by brightness, where `pick` says."""
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = a[..., :3].max(-1)
    sat = np.where(mx > 0, (mx - a[..., :3].min(-1)) / np.maximum(mx, 1), 0)
    chosen = np.ones(mx.shape, bool) if pick is None else pick(r, g, b, sat, mx)
    out = a.copy()
    lum = np.clip(0.299 * r + 0.587 * g + 0.114 * b, 0, 255).astype(int)
    out[..., :3][chosen] = lut[lum][chosen]
    return out


gold = ramp(GOLD)
neutral = lambda r, g, b, sat, mx: (sat < 0.22) & (mx > 70)

# The duck: all gold but the dark green stripes, letters and sunglasses.
save(tone(load('ducks/fg'), gold, lambda r, g, b, sat, mx: (mx > 45) & ~((g > r * 1.15) & (mx < 140))), 'ducks/gold-fg')
save(tone(load('ducks/umb-green'), gold), 'ducks/gold-umb')
save(tone(load('ducks/hat-green'), gold), 'ducks/gold-hat')
save(tone(load('ducks/franconia'), ramp([(0, '000000'), (0.8, '1d1f23'), (1, '71757d')]), lambda r, g, b, sat, mx: b > r), 'ducks/gold-franconia')
# Behind it, the course in evening sepia.
scene = load('ducks/scene')
sepia = np.array([[0.393, 0.769, 0.189], [0.349, 0.686, 0.168], [0.272, 0.534, 0.131]])
lit = scene[..., :3] * 0.45
scene[..., :3] = lit * 0.2 + (lit @ sepia.T) * 0.8
save(scene, 'ducks/gold-scene')
# The back stays dark enough for its cream lettering: a gold edge round a deep bronze field.
back = load('ducks/back')
field = (back[..., 1] > back[..., 0] * 1.1)
dark = tone(back, ramp([(0, '140d00'), (0.3, '4a3306'), (1, '8a6512')]))
edge = tone(back, gold)
edge[..., :3][field] = dark[..., :3][field]
save(edge, 'ducks/gold-back')

# The sign keeps its course's colour; only the white trim and hardware turn gold.
for colour in ('green', 'blue', 'brown', 'black'):
    save(tone(load(f'signage/plate-{colour}'), gold, neutral), f'signage/gold-plate-{colour}')
save(tone(load('signage/screw'), gold), 'signage/gold-screw')
mark = load('signage/mark')
h, w = mark.shape[:2]
across = (np.linspace(0, 1, w)[None, :] + np.linspace(0, 1, h)[:, None]) / 2
sheen = ramp([(0, 'fff3b0'), (0.35, 'e2ad29'), (0.55, 'fff0a6'), (0.8, 'c8921a'), (1, 'ffe27a')])
mark[..., :3] = sheen[(across * 255).astype(int)]
save(mark, 'signage/gold-mark')
print('gold layers written')
