"""Add style variants of a standard collectible frame from art painted on flat magenta.

    python scripts/art/add-frame-variants.py <painted.png> <kind> <name>[,<name>...] [--grid RxC]

<kind> is a frame kind (pitch-marker, pin, bag-tag, patch). The image holds one variant, or several (--grid 2x2 says how they're laid
out: the variants are found as separate shapes, so they needn't line up with equal cells, and are read left to right, top
to bottom). Each variant is keyed with
key-magenta.py (magenta around it, and magenta inside a window, becomes transparent), scaled to fit inside the
kind's current frame (assets/_sources/art-png/collectibles/frames/<kind>.png, or an 880 px box if it has none) and centred on it, so every style takes
the same room on a card. Writes, per name:
    assets/_sources/art-png/collectibles/frames/<kind>-<name>.png   (the transparent source)
    assets/art/collectibles/frames/<kind>-<name>.webp               (what the app ships)
and prints, per name, the measured window if the frame has one for src/art/frames.json: a circle (cx, cy, r) when it is
round, otherwise a traced outline (type path: d, box, grown ~5 px so the painting tucks under the frame's rim), plus a
suggested spot for the course name inside it (label x, y, maxWidth).
Then: add the name to COLLECTIBLE_STYLES in src/domain/collection.ts and a layout entry in src/art/frames.json, and run
`npm run art:sync`.
"""
import importlib.util
import json
import os
import sys
import tempfile

import numpy as np
from PIL import Image
from scipy import ndimage

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
spec = importlib.util.spec_from_file_location('key_magenta', os.path.join(root, 'scripts', 'art', 'key-magenta.py'))
km = importlib.util.module_from_spec(spec)
spec.loader.exec_module(km)

args = [a for a in sys.argv[1:] if not a.startswith('--grid')]
grid = next((sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == '--grid'), '1x1')
if grid in args:
    args.remove(grid)
if len(args) != 3:
    sys.exit(__doc__)
src, kind, names = args[0], args[1], args[2].split(',')
rows, cols = (int(x) for x in grid.lower().split('x'))
if rows * cols < len(names):
    sys.exit(f'{len(names)} names but a {grid} grid')

frames_png = os.path.join(root, 'assets', '_sources', 'art-png', 'collectibles', 'frames')
frames_webp = os.path.join(root, 'assets', 'art', 'collectibles', 'frames')
base_file = os.path.join(frames_png, f'{kind}.png')
if os.path.exists(base_file):
    base = np.array(Image.open(base_file))[:, :, 3]
    ys, xs = np.where(base > 20)
    bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
else:
    # No classic frame for this kind (e.g. patches, all variants): the same 880 px box the old patch took on the canvas.
    bx0, bx1, by0, by1 = 71, 951, 72, 949
bw, bh = bx1 - bx0 + 1, by1 - by0 + 1

with tempfile.TemporaryDirectory() as tmp:
    keyed = os.path.join(tmp, 'keyed.png')
    km.key(src, keyed)
    sheet = np.array(Image.open(keyed).convert('RGBA'))
# Magenta pockets the keying left (small enclosed gaps, e.g. beside a flagstick): clear them too.
r_, g_, b_, a_ = (sheet[..., k].astype(int) for k in range(4))
pocket = ndimage.binary_dilation((r_ > 190) & (b_ > 190) & (g_ < 110) & (a_ > 0), iterations=2)
sheet[..., 3][pocket] = 0
# Each variant is one connected shape (a small gap in the stitching is bridged); take the biggest N, in reading order.
solid = sheet[..., 3] > 20
lab, n = ndimage.label(ndimage.binary_dilation(solid, iterations=6), structure=np.ones((3, 3)))
areas = ndimage.sum(solid, lab, index=range(1, n + 1))
big = sorted(np.argsort(areas)[::-1][:len(names)] + 1)
if len(areas) > len(names) and sorted(areas)[::-1][len(names)] > 0.1 * sorted(areas)[::-1][len(names) - 1]:
    print('warning: more shapes than names; the extra one is large', file=sys.stderr)
centres = {k: ndimage.center_of_mass(solid & (lab == k)) for k in big}
by_row = sorted(big, key=lambda k: centres[k][0])
ordered = [k for rr in range(rows) for k in sorted(by_row[rr * cols:(rr + 1) * cols], key=lambda k: centres[k][1])]
result = {}
for name, k in zip(names, ordered):
    own = np.dstack([sheet[..., :3], np.where(lab == k, sheet[..., 3], 0).astype(np.uint8)])
    im = Image.fromarray(own, 'RGBA')
    a = np.array(im)[:, :, 3]
    yy, xx = np.where(a > 20)
    crop = im.crop((xx.min(), yy.min(), xx.max() + 1, yy.max() + 1))
    s = min(bw / crop.width, bh / crop.height)
    crop = crop.resize((round(crop.width * s), round(crop.height * s)), Image.LANCZOS)
    canvas = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
    canvas.paste(crop, (round((bx0 + bx1) / 2 - crop.width / 2), round((by0 + by1) / 2 - crop.height / 2)), crop)
    canvas.save(os.path.join(frames_png, f'{kind}-{name}.png'), optimize=True)
    canvas.save(os.path.join(frames_webp, f'{kind}-{name}.webp'), 'WEBP', quality=92, method=6, alpha_quality=100)

    al = np.array(canvas)[:, :, 3]
    wlab, wn = ndimage.label(al < 8)
    edge = set(np.unique(np.concatenate([wlab[0], wlab[-1], wlab[:, 0], wlab[:, -1]]))) - {0}
    inside = {q: int((wlab == q).sum()) for q in range(1, wn + 1) if q not in edge and (wlab == q).sum() > 200}
    info = {'scale': round(float(s), 3), 'windows': len(inside)}
    if inside:
        # Every enclosed gap counts (a small pocket beside a flagstick is part of the window, so the painting shows there too).
        w = np.isin(wlab, list(inside))
        wy, wx = np.where(w)
        bw_, bh_ = wx.max() - wx.min() + 1, wy.max() - wy.min() + 1
        r_eq = float((w.sum() / np.pi) ** 0.5)
        if abs(bw_ - bh_) <= 0.04 * max(bw_, bh_) and w.sum() > 0.9 * np.pi * (max(bw_, bh_) / 2) ** 2:
            info['window'] = {'type': 'circle', 'cx': round((wx.min() + wx.max()) / 2, 1), 'cy': round((wy.min() + wy.max()) / 2, 1), 'r': round(r_eq, 1)}
        else:
            g = ndimage.binary_dilation(w, iterations=5)
            gy, gx = np.where(g)
            left, right, runs = [], [], 0
            for y in range(int(gy.min()), int(gy.max()) + 1, 4):
                row = np.where(g[y])[0]
                if not len(row):
                    continue
                runs = max(runs, int(((np.diff(row) > 1).sum()) + 1))
                left.append((int(row.min()), y))
                right.append((int(row.max()), y))
            pts = left + right[::-1]
            info['window'] = {'type': 'path', 'd': ' '.join(f"{'M' if i == 0 else 'L'}{x} {y}" for i, (x, y) in enumerate(pts)) + ' Z',
                              'box': [int(gx.min()), int(gy.min()), int(gx.max()) + 1, int(gy.max()) + 1], 'maxRunsPerRow': runs}
        # A spot for the course name: ~62% of the way down the window, as wide as the narrowest run across a three-line
        # block (+-70 px) there, so the name stays inside the window even when trees or corners narrow it.
        top_, bot_ = int(wy.min()), int(wy.max())
        ly = int(min(max(top_ + 0.62 * (bot_ - top_), top_ + 80), bot_ - 80))
        def longest_run(y):
            row = np.where(w[y])[0]
            if not len(row):
                return 0, 0, 0
            cuts = np.where(np.diff(row) > 1)[0]
            runs = [(row[a], row[b]) for a, b in zip(np.r_[0, cuts + 1], np.r_[cuts, len(row) - 1])]
            x0_, x1_ = max(runs, key=lambda r: r[1] - r[0])
            return x0_, x1_, x1_ - x0_
        widths = [longest_run(y)[2] for y in range(ly - 70, ly + 71, 5)]
        x0_, x1_, _ = longest_run(ly)
        info['label'] = {'x': int((x0_ + x1_) / 2), 'y': ly, 'maxWidth': int(min(widths) * 0.9)}
    result[name] = info
print(json.dumps(result, indent=1))
