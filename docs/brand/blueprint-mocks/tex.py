# Texture layers for the Blueprint insert: python tex.py  (writes tex/*.webp, 600x900)
import os, numpy as np
from PIL import Image, ImageFilter, ImageDraw

W, H = 600, 900
os.makedirs('tex', exist_ok=True)
rng = np.random.default_rng(27)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def noise(cell):
    small = rng.random((H // cell + 2, W // cell + 2)).astype(np.float32)
    return np.asarray(Image.fromarray(small, 'F').resize((W, H), Image.BICUBIC)) - .5

def gray(name, a):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'L').convert('RGB').save(f'tex/{name}.webp', quality=78)

# Drafting paper: cloudy dye, tooth, and short fibres (mid grey = no change under overlay).
paper = 128 + noise(120) * 46 + noise(34) * 26 + noise(3) * 46 + noise(1) * 30
fib = Image.new('L', (W, H), 128)
d = ImageDraw.Draw(fib)
for _ in range(2600):
    x, y, t, n = rng.random() * W, rng.random() * H, rng.random() * np.pi, 4 + rng.random() * 11
    d.line([(x, y), (x + np.cos(t) * n, y + np.sin(t) * n)], fill=int(128 + (rng.random() - .35) * 130), width=1)
paper += (np.asarray(fib, np.float32) - 128) * .75
gray('paper', paper)

# The same sheet after living in a back pocket: two folds across, one down, and worn edges.
fold = paper.copy()
def crease(dist, strength):
    wob = noise(9) * 1.6
    return (np.exp(-((dist + wob - 2) / 2.2) ** 2) - np.exp(-((dist + wob + 3) / 3.5) ** 2) * .8) * strength * (1 + noise(40) * .9)
fold += crease(yy - H / 3, 85) + crease(yy - H * 2 / 3, 75) + crease(xx - W / 2, 70)
fold += ((yy > H / 3) & (yy < H * 2 / 3)) * -7 + (xx > W / 2) * 5
edge = np.minimum(np.minimum(xx, W - 1 - xx), np.minimum(yy, H - 1 - yy))
fold += np.exp(-edge / 14) * np.clip(noise(5) * 2.6 + noise(30), 0, 1) * 150
for cx, cy in [(W / 2, H / 3), (W / 2, H * 2 / 3)]:
    fold += np.exp(-np.hypot(xx - cx, yy - cy) / 9) * np.clip(noise(3) * 3, 0, 1) * 130
gray('folded', fold)

# Cut crystal: angular shards (a jittered triangle lattice), each with its own slope of light, in three tilt groups.
sx, sy = 84, 72
cols, rows = W // sx + 4, H // sy + 4
V = [[((c - 1.5) * sx + (r % 2) * sx / 2 + (rng.random() - .5) * sx * .72, (r - 1.5) * sy + (rng.random() - .5) * sy * .72) for c in range(cols)] for r in range(rows)]
tris = []
for r in range(rows - 1):
    for c in range(cols - 1):
        a0, a1, b0, b1 = V[r][c], V[r][c + 1], V[r + 1][c], V[r + 1][c + 1]
        tris += [(a0, a1, b0), (a1, b1, b0)] if r % 2 == 0 else [(a0, b1, b0), (a0, a1, b1)]
ids = Image.new('I', (W, H), 0)
d = ImageDraw.Draw(ids)
for i, t in enumerate(tris):
    d.polygon(t, fill=i)
idx = np.asarray(ids, np.int32)
pts = np.array([np.mean(t, axis=0) for t in tris], np.float32)
n = len(pts)
step = 72
ang = rng.random(n) * 2 * np.pi
slope = np.clip(((xx - pts[idx, 0]) * np.cos(ang[idx]) + (yy - pts[idx, 1]) * np.sin(ang[idx])) / step + .5, 0, 1)
lines = Image.new('L', (W * 2, H * 2), 0)
d = ImageDraw.Draw(lines)
for t in tris:
    d.line([(x * 2, y * 2) for x, y in (*t, t[0])], fill=255, width=2)
rim = np.asarray(lines.resize((W, H), Image.LANCZOS), np.float32) / 255
tone = (rng.random(n) - .5)[idx]
gray('relief', 128 + tone * 95 + (slope - .5) * 90 + rim * 75)

def hsv(h, s, v):
    out = Image.merge('HSV', [Image.fromarray((c * 255).astype(np.uint8)) for c in (h % 1, s, v)]).convert('RGB')
    return np.asarray(out, np.float32)

group = rng.integers(0, 3, n)
hue = rng.random(n)
# 0 at the middle of the card, 1 at its edges: where the frost has grown.
frost = np.clip((np.maximum(np.abs(xx - W / 2) / (W / 2), np.abs(yy - H / 2) / (H / 2)) - .52) / .42 + noise(24) * .7, 0, 1)
for g in range(3):
    mine = group[idx] == g
    colour = hsv(hue[idx] * .5 + .45 + g * .12 + slope * .16, np.full((H, W), .62, np.float32), np.ones((H, W), np.float32))
    colour = colour * (1 - rim[..., None] * .8) + 255 * rim[..., None] * .8
    alpha = np.where(mine, (.22 + slope ** 1.6 * .78), 0) + np.where(mine, rim * .5, 0)
    for name, a in ((f'crystal{g + 1}', alpha), (f'frost{g + 1}', alpha * frost)):
        rgba = np.dstack([colour, np.clip(a, 0, 1) * 255]).astype(np.uint8)
        Image.fromarray(rgba, 'RGBA').save(f'tex/{name}.webp', quality=72, alpha_quality=70)
gray('frostrelief', 128 + (tone * 95 + (slope - .5) * 90 + rim * 80) * frost)

# Shattered glass: shards cut by cracks, each catching the light its own way, with a bright crack and its shadow.
def glass(name, polys, seams, crush=None):
    ids = Image.new('I', (W, H), 0)
    d = ImageDraw.Draw(ids)
    for i, t in enumerate(polys):
        d.polygon([tuple(p) for p in t], fill=i)
    idx = np.asarray(ids, np.int32)
    n = len(polys)
    mid = np.array([np.mean(t, axis=0) for t in polys], np.float32)
    ang = rng.random(n) * 2 * np.pi
    reach = np.array([max(12, np.ptp(np.array(t)[:, 0]) + np.ptp(np.array(t)[:, 1])) * .55 for t in polys], np.float32)
    slope = np.clip(((xx - mid[idx, 0]) * np.cos(ang[idx]) + (yy - mid[idx, 1]) * np.sin(ang[idx])) / reach[idx] + .5, 0, 1)
    lines = Image.new('L', (W * 2, H * 2), 0)
    d = ImageDraw.Draw(lines)
    for t in polys:
        d.line([(x * 2, y * 2) for x, y in (*t, t[0])], fill=120, width=2)
    for pts_, width in seams:
        d.line([(x * 2, y * 2) for x, y in pts_], fill=255, width=width, joint='curve')
    crack = np.asarray(lines.resize((W, H), Image.LANCZOS), np.float32) / 255
    if crush is not None:
        r = np.hypot(xx - crush[0], yy - crush[1])
        crack = np.clip(crack + np.exp(-(r / 20) ** 2) * np.clip(noise(3) * 2.4 + .55, 0, 1) + np.exp(-(r / 52) ** 2) * np.clip(noise(2) * 3 - .2, 0, 1), 0, 1)
    shade = np.roll(crack, (3, 2), axis=(0, 1))
    tone = (rng.random(n) - .5)[idx]
    gray(f'{name}relief', 128 + tone * 110 + (slope - .5) * 80 + crack * 105 - shade * 75)
    Image.fromarray(np.dstack([np.full((H, W, 3), 255, np.uint8), np.clip(crack * 255, 0, 255).astype(np.uint8)]), 'RGBA').save(f'tex/{name}cracks.webp', quality=80, alpha_quality=85)
    group, hue = rng.integers(0, 3, n), rng.random(n)
    for g in range(3):
        mine = group[idx] == g
        colour = hsv(hue[idx] * .28 + .48 + g * .1 + slope * .14, np.full((H, W), .55, np.float32), np.ones((H, W), np.float32))
        alpha = np.where(mine, .12 + slope ** 2 * .88, 0)
        colour = colour * (1 - (slope ** 5)[..., None] * .7) + 255 * (slope ** 5)[..., None] * .7
        Image.fromarray(np.dstack([colour, alpha * 255]).astype(np.uint8), 'RGBA').save(f'tex/{name}{g + 1}.webp', quality=72, alpha_quality=70)

# A: struck by a ball. Cracks run out from the point of impact, with broken rings between them.
cx, cy = W * .2, H * .24
spokes = 19
base = np.sort((np.arange(spokes) + rng.random(spokes) * .8) / spokes * 2 * np.pi)
radii = [9, 26, 52, 92, 150, 240, 370, 560, 1150]
V = []
for k, r in enumerate(radii):
    row = []
    for i in range(spokes):
        a = base[i] + (rng.random() - .5) * .09
        rr = r * (.72 + rng.random() * .56) if k < len(radii) - 1 else r
        row.append((float(cx + np.cos(a) * rr), float(cy + np.sin(a) * rr)))
    V.append(row)
polys, seams = [[V[0][i] for i in range(spokes)]], []
for k in range(len(radii) - 1):
    for i in range(spokes):
        j = (i + 1) % spokes
        q = [V[k][i], V[k + 1][i], V[k + 1][j], V[k][j]]
        # Further out, rings are only partly broken through: join across them now and then.
        if rng.random() < .45:
            polys += [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]
        else:
            polys.append(q)
for i in range(spokes):
    seams.append(([(cx, cy)] + [V[k][i] for k in range(len(radii))], 5 if i % 3 == 0 else 3))
for k in (1, 2, 3):
    for i in range(spokes):
        if rng.random() < .6:
            seams.append(([V[k][i], V[k][(i + 1) % spokes]], 3))
glass('impact', polys, seams, crush=(cx, cy))

# B: splinters. The sheet broken again and again by straight cracks, long shards everywhere.
def area(p):
    x, y = np.array(p).T
    return abs(np.dot(x, np.roll(y, 1)) - np.dot(y, np.roll(x, 1))) / 2
def clip(p, o, nx, ny, sign):
    out = []
    for i, a in enumerate(p):
        b = p[(i + 1) % len(p)]
        da = ((a[0] - o[0]) * nx + (a[1] - o[1]) * ny) * sign
        db = ((b[0] - o[0]) * nx + (b[1] - o[1]) * ny) * sign
        if da >= 0:
            out.append(a)
        if (da >= 0) != (db >= 0):
            t = da / (da - db)
            out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    return out
polys, seams = [[(0, 0), (W, 0), (W, H), (0, H)]], []
for cut in range(120):
    i = max(range(len(polys)), key=lambda j: area(polys[j]) * (.45 + rng.random()))
    p = polys.pop(i)
    a = np.array(p)
    long = max(((u, v) for u in p for v in p), key=lambda e: (e[0][0] - e[1][0]) ** 2 + (e[0][1] - e[1][1]) ** 2)
    o = a.mean(axis=0) + (rng.random(2) - .5) * np.ptp(a, axis=0) * .4
    # Across the long side, but well off square, so the pieces come out as slivers.
    t = np.arctan2(long[1][1] - long[0][1], long[1][0] - long[0][0]) + (rng.random() - .5) * 1.7
    nx, ny = np.cos(t), np.sin(t)
    one_, two_ = clip(p, o, nx, ny, 1), clip(p, o, nx, ny, -1)
    polys += [q for q in (one_, two_) if len(q) > 2]
    on = [q for q in one_ if abs((q[0] - o[0]) * nx + (q[1] - o[1]) * ny) < .01]
    if len(on) >= 2 and cut < 14:
        seams.append((on[:2], 6 if cut < 5 else 4))
glass('splinter', polys, seams)
