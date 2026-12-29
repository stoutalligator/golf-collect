# Builds lab.html: three pack wrapper designs, each as a 2027, set award and Winter Classic pack.
#   python docs/brand/pack-mocks/build.py        (needs Pillow, numpy, scipy)
# Two halves: `wrappers()` renders the bitmaps that would be bundled with the app (foil, metal, wrinkle light), and
# `pack()` stacks them in SVG with everything the app would draw itself (painting, lettering, tear, sheen).
import base64
import io
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter, zoom
from scipy.spatial import cKDTree

HERE = Path(__file__).parent
ROOT = HERE.parents[2]
MARK = ROOT / 'assets/art/inserts/signage/mark.png'
SERIF = str(ROOT / 'node_modules/@expo-google-fonts/playfair-display/900Black/PlayfairDisplay_900Black.ttf')

# ---------------------------------------------------------------- the grid: 100 x 150 units, U pixels to a unit
U, OUT = 12, 6
W, H = 100 * U, 150 * U
Y, X = np.mgrid[0:H, 0:W].astype(np.float32) / U
TEAR = 30


def blur(a, sigma, mode='reflect'):
    """A Gaussian blur; wide ones are done on a smaller copy."""
    sigma = np.broadcast_to(np.asarray(sigma, float), 2)
    k = 8 if sigma.min() > 30 else 4 if sigma.min() > 10 else 1
    if k == 1:
        return gaussian_filter(a, sigma, mode=mode)
    small = a.reshape(H // k, k, W // k, k).mean((1, 3))
    return zoom(gaussian_filter(small, sigma / k, mode=mode), k, order=3, mode="nearest", grid_mode=True)


def rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255


def lerp(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def ramp(t, stops):
    """Colours along `stops` [(at, hex)] for an array of positions."""
    at = [s[0] for s in stops]
    cs = np.array([rgb(s[1]) for s in stops])
    return np.stack([np.interp(t, at, cs[:, i]) for i in range(3)], -1).astype(np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shape(*polys):
    im = Image.new('L', (W, H))
    d = ImageDraw.Draw(im)
    for p in polys:
        d.polygon([(x * U, y * U) for x, y in p], fill=255)
    return np.asarray(im, np.float32) / 255


def circle(cx, cy, r):
    return np.clip((r - np.hypot(X - cx, Y - cy)) * U + .5, 0, 1)


def lettering(t, cx, base, size):
    im = Image.new('L', (W, H))
    ImageDraw.Draw(im).text((cx * U, base * U), t, font=ImageFont.truetype(SERIF, int(size * U)), fill=255, anchor='ms')
    return np.asarray(im, np.float32) / 255


def tree(cx, top, w):
    a = Image.open(MARK).convert('RGBA').getchannel('A')
    a = a.resize((int(w * U), int(w * U * a.height / a.width)), Image.LANCZOS)
    im = Image.new('L', (W, H))
    im.paste(a, (int((cx - w / 2) * U), int(top * U)))
    return np.asarray(im, np.float32) / 255


# ---------------------------------------------------------------- layers
class Sheet:
    """A picture being built up, with straight alpha."""
    def __init__(self, c=None):
        self.c = np.zeros((H, W, 3), np.float32) if c is None else c.astype(np.float32)
        self.a = np.zeros((H, W), np.float32) if c is None else np.ones((H, W), np.float32)

    def put(self, c, m):
        if isinstance(c, str):
            c = rgb(c)
        a = m + self.a * (1 - m)
        self.c = np.where(a[..., None] > 1e-4, (c * m[..., None] + self.c * (self.a * (1 - m))[..., None]) / np.maximum(a, 1e-4)[..., None], 0)
        self.a = a
        return self

    def shadow(self, m, dy=.9, soft=1.0, strength=.7, dx=.35):
        s = np.roll(m, (int(dy * U), int(dx * U)), (0, 1))
        return self.put('#000000', np.clip(blur(s, soft * U) * strength, 0, 1) * (1 - m))

    def save(self, name, cut=True, q=82):
        a = self.a * PACK if cut else self.a
        px = np.dstack([np.clip(self.c, 0, 1), np.clip(a, 0, 1)])
        im = Image.fromarray((px * 255 + .5).astype(np.uint8), 'RGBA').resize((100 * OUT, 150 * OUT), Image.LANCZOS)
        ART[name] = uri(im, q)


def uri(im, q=82):
    buf = io.BytesIO()
    im.save(buf, 'WEBP', quality=q, method=6)
    return 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()


ART = {}
rnd = np.random.default_rng(27)


def outline():
    """Pinked ends, a tear notch, and sides drawn in where the foil puffs out."""
    n, top, bottom = 50, [], []
    for i in range(n + 1):
        x = i * 100 / n
        top.append((x, .3 if i % 2 else 1.7))
        bottom.append((100 - x, 149.7 if i % 2 else 148.3))
    side = []
    for y in np.arange(10, 141, .5):
        pull = 1.5 * np.clip(np.sin(np.pi * (y - 10) / 130), 0, 1) ** .45
        notch = max(0, 1.5 - abs(y - TEAR) * 1.5)
        side.append((pull + notch, y))
    return shape(top + [(100 - x, y) for x, y in side] + bottom + side[::-1])


PACK = outline()

# ---------------------------------------------------------------- metal
SILVER = [(0, '#1b2224'), (.2, '#59656a'), (.4, '#a9b4b8'), (.58, '#e4eaeb'), (.7, '#ffffff'), (.8, '#c3cdd0'), (.9, '#f4f8f8'), (1, '#ffffff')]
GOLD = [(0, '#2e1a03'), (.2, '#7a4f12'), (.4, '#bd8a2e'), (.58, '#ecc766'), (.7, '#fff3c4'), (.8, '#e0b552'), (.9, '#ffeeb0'), (1, '#fffdf0')]
ICE = [(0, '#0b2036'), (.2, '#3c6890'), (.4, '#8db4d3'), (.58, '#d3e7f5'), (.7, '#ffffff'), (.8, '#a9cce6'), (.9, '#eef8ff'), (1, '#ffffff')]


def spectrum(t):
    return (.5 + .5 * np.cos(2 * np.pi * (t[..., None] + np.array([0, .33, .67], np.float32)))).astype(np.float32)


def holo(t, bright=.5, sat=.62):
    """Foil rainbow: silver that leans into colour, rather than neon."""
    c = .2 + .72 * spectrum(t)
    grey = c.mean(-1, keepdims=True)
    return np.clip(grey + (c - grey) * sat + (np.asarray(bright)[..., None] - .5) * 1.15, 0, 1)


def metal(mask, width, palette, polish=1.0, rainbow=0.0):
    """Rounded metal: height from the distance to the edge, then a studio reflected in it."""
    d = edt(mask > .5).astype(np.float32) / U
    t = np.clip(d / width, 0, 1)
    h = blur(np.sin(t * np.pi / 2) * width * .8, 1.6)
    gy, gx = np.gradient(h, 1 / U)
    lit = (gx * .55 + gy * .83) / np.sqrt(1 + gx * gx + gy * gy)
    s = X * .021 + Y * .034
    streak = .75 * np.sin(s * 4.1) + .15 * np.sin(s * 9.3 + 1.1)
    e = np.clip(.52 + lit * .52 + streak * .2 * polish, 0, 1)
    c = ramp(e, palette)
    if rainbow:
        c = lerp(c, c * (.35 + .95 * spectrum(X * .013 + Y * .011 + lit * .25)), np.full((H, W), rainbow, np.float32))
    return c


def raise_metal(sheet, mask, width, palette, shadow=.75, **k):
    sheet.shadow(mask, strength=shadow)
    sheet.put(metal(mask, width, palette, **k), mask)
    line = np.clip(1 - np.abs(edt(mask > .5) - 1.5) / 1.5, 0, 1).astype(np.float32) * mask
    return sheet.put('#000000', line * .4)


def engrave(sheet, mask, fill='#101614', light=.7):
    """Lettering cut into metal: dark floor, shadow under the top edge, a lit lower lip."""
    sheet.put('#ffffff', np.clip(np.roll(mask, (int(.28 * U), int(.18 * U)), (0, 1)) - mask, 0, 1) * light)
    sheet.put(fill, mask)
    lip = np.clip(mask - np.roll(mask, (int(.5 * U), int(.35 * U)), (0, 1)), 0, 1)
    return sheet.put('#000000', blur(lip, 2) * mask * .8)


def inset(mask, d):
    return np.clip(edt(mask > .5) / U - d, 0, 1 / U).astype(np.float32) * U


# ---------------------------------------------------------------- textures
def cells(n, stretch=1.0, seed=1, tilt=0.0):
    """Broken-glass cells: a random value for each, the distance to the nearest edge, and a slope across it."""
    r = np.random.default_rng(seed)
    pts = np.c_[r.uniform(-8, 108, n), r.uniform(-8, 158, n) * stretch]
    q = np.c_[(X + Y * tilt).ravel(), (Y * stretch).ravel()]
    d, i = cKDTree(pts).query(q, k=2)
    a, b = pts[i[:, 0]], pts[i[:, 1]]
    edge = np.abs((d[:, 1] ** 2 - d[:, 0] ** 2) / (2 * np.maximum(np.hypot(*(a - b).T), 1e-3)))
    v, ang = r.random(n)[i[:, 0]], r.uniform(0, 6.28, n)[i[:, 0]]
    slope = ((q - a) * np.c_[np.cos(ang), np.sin(ang)]).sum(1)
    return [z.reshape(H, W).astype(np.float32) for z in (v, edge, slope)]


def noise(sx, sy, seed):
    n = blur(np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32), (sy * U, sx * U), mode='wrap')
    return n / n.std()


def contour_lines(n=1.0, width=.3, seed=11, every=5):
    f = noise(13, 13, seed) * 3.1 * n + Y * .03
    gy, gx = np.gradient(f, 1 / U)
    g = np.maximum(np.hypot(gx, gy), .02)
    near = lambda q, w: np.clip((w / 2 - np.abs((f / q + .5) % 1 - .5) * q / g) * U * .7 + .5, 0, 1)
    return np.maximum(near(1, width) * .7, near(every, width * 2.1)), f


def rays(cx, cy, n, seed=4):
    """Sunburst facets: a random brightness for each ray, and how far round it is."""
    a = (np.arctan2(Y - cy, X - cx) / (2 * np.pi)) % 1
    k = np.floor(a * n).astype(int) % n
    v = np.random.default_rng(seed).random(n).astype(np.float32)
    return v[k], a, np.hypot(X - cx, Y - cy), (a * n) % 1


def brushed(seed=3):
    return blur(np.random.default_rng(seed).standard_normal((H, W)).astype(np.float32), (.7, 60)) * 9


def vignette(k=.45):
    return 1 - k * smooth(38, 95, np.hypot((X - 50) * 1.15, (Y - 72) * .85))


# ---------------------------------------------------------------- the light on the wrapper (shared by every pack)
def light(name, gloss):
    """Crimps, puff and creases, as white and black with alpha: laid over any print, no blend mode needed."""
    r = np.random.default_rng(5)
    side = np.minimum(X, 100 - X)
    ends = np.minimum(Y - 11, 139 - Y)
    body = smooth(0, 3, ends)
    h = 4.2 * (1 - np.exp(-np.clip(side, 0, None) / 4.5)) * (1 - np.exp(-np.clip(ends, 0, None) / 5))
    h += body * (.16 * noise(5, 11, 8) + .07 * noise(2.2, 4, 9))
    for i in range(58):
        up = i % 2
        x0, lean, length = r.uniform(3, 97), r.uniform(-.28, .28), r.uniform(5, 20) * r.uniform(.6, 1.2)
        lean += (x0 - 50) * .003
        rows = slice(10 * U, 36 * U) if up else slice(114 * U, 140 * U)
        y, x = Y[rows], X[rows]
        t = (y - 10.5 if up else 139.5 - y) / length
        u = (x - x0 - lean * t * length) / (r.uniform(.45, 1.15) * (1 + np.clip(t, 0, 1)))
        h[rows] += r.choice([-1, 1]) * r.uniform(.2, .55) * np.exp(-np.sqrt(u * u + .08)) * np.clip(1 - t, 0, 1) ** 1.6 * (t > 0) * smooth(0, .12, t)
    for x0, y0, x1, y1, amp in [(1, 44, 13, 31, .35), (99, 58, 90, 40, -.3), (1, 112, 11, 128, .35), (99, 104, 88, 126, .35), (0, 84, 8, 79, -.25), (100, 80, 93, 86, .25)]:
        dx, dy = x1 - x0, y1 - y0
        L = np.hypot(dx, dy)
        t = ((X - x0) * dx + (Y - y0) * dy) / L / L
        u = ((X - x0) * dy - (Y - y0) * dx) / L
        h += amp * np.exp(-np.abs(u) / 1.1) * smooth(-.1, .2, t) * (1 - smooth(.55, 1.1, t))
    crimp = np.maximum(smooth(2.4, 2.9, Y) * (1 - smooth(9.6, 10.1, Y)), smooth(139.9, 140.4, Y) * (1 - smooth(147.1, 147.6, Y)))
    h = h * (1 - crimp) + crimp * .34 * np.sin(X * 2 * np.pi / 1.9)
    h = blur(h, 2.5)
    gy, gx = np.gradient(h, 1 / U)
    n = np.sqrt(1 + gx * gx + gy * gy)
    face = lambda lx, ly, lz: np.clip((-gx * lx - gy * ly + lz) / n, 0, 1)
    v = (face(-.5, -.62, .6) - .6) * .85
    v += gloss * .85 * face(-.42, -.3, .857) ** 60 * (np.hypot(gx, gy) > 0) * smooth(.04, .3, np.hypot(gx, gy))
    v += gloss * .3 * face(.62, .12, .775) ** 40
    if not gloss:
        v *= .8
    v -= .5 * np.exp(-np.abs(Y - 10.4) / .35) * .5 + .5 * np.exp(-np.abs(Y - 139.6) / .35) * .5
    # The perforation: short pressed dashes along the tear.
    dash = (np.abs(Y - TEAR) < .16) * ((X % 2.4) < 1.5)
    v = np.where(dash, -.5, v) + ((np.abs(Y - TEAR - .32) < .14) * ((X % 2.4) < 1.5)) * .35
    s = Sheet()
    s.c = np.repeat((v > 0).astype(np.float32)[..., None], 3, -1)
    v *= 1.3 if gloss else 1.1
    s.a = np.clip(np.where(v > 0, v * .95, -v * 1.05), 0, .8)
    s.save(name, q=80)


# ---------------------------------------------------------------- P1: Chrome cut
P1_OUTER = [(9, 33), (91, 33), (95, 37), (95, 132), (90, 137), (10, 137), (5, 132), (5, 37)]
P1_WINDOW = [(15, 39.5), (59, 39.5), (68, 51), (85, 51), (89, 55), (89, 112), (11, 112), (11, 43.5)]
P1_YEAR = [(62.5, 34.6), (90.4, 34.6), (93.4, 37.6), (93.4, 48.6), (70.8, 48.6)]
P1_PLATE = [(11, 103), (89, 103), (96.6, 111), (89, 121), (11, 121), (3.4, 111)]


def p1_frame(s, palette, enamel, line, year='2027', rainbow=0.0, closed=False):
    outer, window = shape(P1_OUTER), shape(P1_WINDOW)
    ring = np.clip(outer - window, 0, 1)
    if not closed:
        # The painting sits below the frame, so the frame shades it.
        deep = blur(1 - window, 1.5 * U) * window
        s.put('#000000', np.clip(deep * 1.1, 0, .75))
    s.shadow(outer, 1.2, 1.4, .8)
    s.put(ramp(np.clip((Y - 33) / 104 + brushed() * .02, 0, 1), [(0, enamel[0]), (.5, enamel[1]), (1, enamel[0])]), ring)
    din, dout = edt(outer > .5) / U, edt(window < .5) / U
    rail = outer * (din < 2.3)
    lip = ring * (dout < 1.5)
    s.put(line, ring * np.clip(1 - np.abs(din - 3.2) * 6, 0, 1).astype(np.float32) * .9)
    raise_metal(s, rail.astype(np.float32), 1.1, palette, rainbow=rainbow)
    raise_metal(s, lip.astype(np.float32), .75, palette, .55, rainbow=rainbow)
    tab, plate = shape(P1_YEAR), shape(P1_PLATE)
    raise_metal(s, tab, .9, palette, rainbow=rainbow)
    engrave(s, lettering(year, 80.2, 44.9, 9.2))
    raise_metal(s, plate, 1.2, palette, .95, rainbow=rainbow)
    face = inset(plate, 1.7)
    s.put('#0a0f0d', inset(plate, 1.35) * .55)
    s.put(np.clip(ramp((X - 5) / 90 * .7 + (Y - 103) / 60, [(0, '#ffffff'), (.35, '#e6e9e6'), (.55, '#fbfcfa'), (.8, '#ccd2cf'), (1, '#eef0ee')]) + brushed(6)[..., None] * .035, 0, 1), face)


def p1_foil(dark, mid, hot, seam):
    v, edge, slope = cells(46, .62, 21, .35)
    t = .2 + .5 * v + slope * .018
    c = ramp(np.clip(t, 0, 1), [(0, dark), (.55, mid), (1, hot)])
    c = lerp(c, rgb(seam), np.clip(1 - edge / .16, 0, 1) * .55)
    return np.clip(c * vignette(.35)[..., None], 0, 1)


def ice_foil(seed, shift=0.0, n=230, dim=1.0):
    v, edge, slope = cells(n, .8, seed, .2)
    c = holo(X * .0095 + Y * .0075 + v * .34 + shift, .22 + .5 * v + slope * .05)
    c = c * (.72 + .28 * smooth(0, .5, edge))[..., None]
    c = np.clip(c + (np.clip(1 - np.abs(edge - .14) / .12, 0, 1) * .45)[..., None], 0, 1)
    return c * dim


def p1():
    Sheet(p1_foil('#04170e', '#0f4a2f', '#2f8a5c', '#7fd6a4')).save('p1-base')
    s = Sheet()
    p1_frame(s, SILVER, ('#0d3a24', '#04130c'), '#3fae72')
    s.save('p1-over', q=86)
    Sheet(p1_foil('#071a2e', '#1f5583', '#7fb7de', '#d8f0ff')).save('p1w-base')
    s = Sheet()
    p1_frame(s, ICE, ('#123a5c', '#061524'), '#8fd0ff', '2026')
    s.save('p1w-over', q=86)
    # Award: cracked ice all over, and the window shuttered.
    s = Sheet(np.clip(ice_foil(9) * vignette(.4)[..., None], 0, 1))
    window = shape(P1_WINDOW)
    v, a, r, f = rays(50, 76, 72)
    s.put(np.clip(ramp(.15 + .5 * v + .2 * f, [(0, '#020c07'), (.5, '#0a2e1d'), (1, '#1c5a3b')]) * (1.25 - .014 * r)[..., None], 0, 1), window)
    s.put(holo(a * 3 + r * .012, .6), window * np.clip(1 - np.abs(f - .5) / .05, 0, 1) * .4 * smooth(8, 30, r))
    s.put('#000000', np.clip(blur(1 - window, 1.4 * U) * window * 1.1, 0, .75))
    # A dark tab behind the logo, which would be lost on the ice.
    tab = shape([(27, 11.2), (73, 11.2), (77, 15.2), (77, 28.8), (23, 28.8), (23, 15.2)])
    s.shadow(tab, .5, .8, .6)
    s.put(ramp((Y - 11) / 18, [(0, '#0f4530'), (1, '#04130c')]), tab)
    s.put(holo(X * .013 + Y * .02, .7, .9), np.clip(tab - inset(tab, .55), 0, 1))
    raise_metal(s, tree(50, 57, 56), .5, SILVER, .9, rainbow=.75)
    p1_frame(s, SILVER, ('#0d3a24', '#04130c'), '#3fae72', rainbow=.6, closed=True)
    s.save('p1-award', q=84)


# ---------------------------------------------------------------- P2: Black label
ARCH = (50, 71, 33, 101.5)  # centre, radius, foot


def arch(grow=0.0):
    cx, cy, r, foot = ARCH
    r, foot = r + grow, foot + grow
    a = np.linspace(np.pi, 2 * np.pi, 160)
    return shape([(cx + r * np.cos(t), cy + r * np.sin(t)) for t in a] + [(cx + r, foot), (cx - r, foot)])


def p2_frame(s, palette, closed=False):
    window = arch()
    if not closed:
        s.put('#000000', np.clip(blur(1 - window, 1.3 * U) * window * 1.1, 0, .7))
    raise_metal(s, np.clip(arch(2.5) - window, 0, 1), 1.25, palette, .9)
    raise_metal(s, np.clip(arch(4.5) - arch(3.9), 0, 1), .3, palette, .5)
    # Hairlines and a diamond between the course and the set.
    gem = shape([(50, 126.6), (51.9, 128.5), (50, 130.4), (48.1, 128.5)])
    rule = ((np.abs(Y - 128.5) < .17) & (np.abs(X - 50) > 4) & (np.abs(X - 50) < 27)).astype(np.float32)
    raise_metal(s, gem, .9, palette, .5)
    s.put(metal(rule, .2, palette), rule * (1 - smooth(15, 27, np.abs(X - 50))))


def p2_ground(dark, mid):
    c = ramp(np.clip(1 - np.hypot((X - 50) * 1.1, (Y - 66) * .8) / 78, 0, 1), [(0, dark), (1, mid)])
    grain = np.random.default_rng(2).standard_normal((H, W)).astype(np.float32)
    return np.clip(c * (1 + .05 * blur(grain, 1.2)[..., None] * 3), 0, 1)


def p2_lines(s, colour, strength=.85):
    lines, _ = contour_lines()
    quiet = 1 - .93 * smooth(107, 113, Y) * (1 - smooth(136, 141, Y))
    quiet *= 1 - .9 * smooth(11, 15, Y) * (1 - smooth(27, 30, Y)) * (1 - smooth(27, 36, np.abs(X - 50)))
    # A pressed edge under each line, then the stamped foil.
    s.put('#000000', np.roll(lines, (3, 2), (0, 1)) * quiet * .6)
    s.put(colour, lines * quiet * strength)


def p2():
    stamp = lambda pal: ramp(np.clip(.52 + .3 * np.sin((X * .6 + Y) * .085) + .14 * np.sin((X - Y * .4) * .21), 0, 1), pal)
    s = Sheet(p2_ground('#030605', '#15211c'))
    p2_lines(s, stamp(GOLD))
    s.save('p2-base')
    s = Sheet()
    p2_frame(s, GOLD)
    s.save('p2-over', q=86)
    s = Sheet(p2_ground('#040c18', '#15375a'))
    p2_lines(s, stamp(ICE), .75)
    s.save('p2w-base')
    s = Sheet()
    p2_frame(s, ICE)
    s.save('p2w-over', q=86)
    p2_award().save('p2-award', q=84)


def p2_award():
    """Award: the same stamp in rainbow foil, and a holographic dawn behind the tree."""
    s = Sheet(p2_ground('#030407', '#141a26'))
    p2_lines(s, holo(X * .012 + Y * .009, .66 + .2 * np.sin((X + Y) * .12), 1.05), 1)
    v, a, r, f = rays(50, 95, 84, 8)
    sky = holo(a * 4.4 + r * .006, .26 + .42 * v + .12 * f, .85) * (1.12 - .012 * r)[..., None]
    s.put(np.clip(sky, 0, 1), arch())
    s.put('#fffbe8', arch() * np.exp(-(r / 13) ** 2) * .85)
    s.put('#000000', np.clip(blur(1 - arch(), 1.3 * U) * arch() * 1.1, 0, .7))
    s.put('#05080a', tree(50, 58.5, 60) * arch())
    s.put('#05080a', shape([(10, 95.5), (30, 94.6), (50, 94.9), (72, 94.8), (90, 95.8), (90, 106), (10, 106)]) * arch())
    p2_frame(s, GOLD, True)
    return s


# ---------------------------------------------------------------- P3: Fairway sweep
def sweep_y(x):
    return 103.5 + 6.5 * np.cos(np.pi * (x / 100) * 1.15 + .1)


def p3_foot(s, dark, mid, line):
    below = np.clip((Y - sweep_y(X)) * U, 0, 1)
    v = (Y - sweep_y(X)) / 45
    mow = .5 + .5 * np.sign(np.sin((X + (Y - 100) * .9) * .42))
    s.put(np.clip(ramp(np.clip(v, 0, 1), [(0, mid), (1, dark)]) * (.93 + .12 * mow)[..., None], 0, 1), below)
    for k, w, o in [(5.2, .22, .8), (6.6, .12, .5)]:
        s.put(line, np.clip((w - np.abs(Y - sweep_y(X) - k)) * U + .5, 0, 1) * o)


def p3_metal(s, palette, enamel, ink, year='2027', rainbow=0.0, closed=False):
    if not closed:
        s.put('#000000', np.clip(np.exp(-(Y - 32) / 3) * (Y > 32), 0, 1) * .45)
    band = ((Y > 30.7) & (Y < 32.9)).astype(np.float32)
    raise_metal(s, band, 1.0, palette, .7, rainbow=rainbow)
    d = Y - sweep_y(X)
    raise_metal(s, ((d > 0) & (d < 3.2)).astype(np.float32), 1.5, palette, .8, rainbow=rainbow)
    cx, cy = 81, 101
    raise_metal(s, circle(cx, cy, 12.4), 1.5, palette, 1, rainbow=rainbow)
    s.put('#000000', circle(cx, cy, 10.5) * .8)
    s.put(ramp(np.clip(np.hypot(X - cx + 3, Y - cy + 4) / 14, 0, 1), [(0, enamel[0]), (1, enamel[1])]), circle(cx, cy, 10.2))
    s.put(ink, np.clip((.14 - np.abs(np.hypot(X - cx, Y - cy) - 9.2)) * U + .5, 0, 1) * .8)
    raise_metal(s, lettering(year, cx, cy + 2.4, 6.7), .4, palette, .8, rainbow=rainbow * .5)


def p3_ends(palette, tint=None):
    g = np.clip(.62 + .2 * np.sin((X * .8 + Y * .9) * .075 + .6) + brushed(7) * .06, 0, 1)
    return ramp(g, [(0, '#5b666a'), (.4, '#a3aeb1'), (.62, '#d5dcdc'), (.85, '#f6f8f7'), (1, '#ffffff')] if tint is None else tint)


def p3():
    s = Sheet(p3_ends(SILVER))
    s.save('p3-base')
    s = Sheet()
    p3_foot(s, '#04160e', '#11492f', '#7fd6a4')
    p3_metal(s, SILVER, ('#1a6a45', '#052114'), '#bff0d2')
    s.save('p3-over', q=86)
    s = Sheet(p3_ends(ICE, [(0, '#5f87a8'), (.4, '#a3c4dc'), (.62, '#cfe4f2'), (.85, '#f3faff'), (1, '#ffffff')]))
    s.save('p3w-base')
    s = Sheet()
    p3_foot(s, '#051426', '#1c5484', '#bfe4ff')
    p3_metal(s, ICE, ('#2a73ad', '#07203a'), '#dff3ff', '2026')
    s.save('p3w-over', q=86)
    # Award: the painting gives way to a sunburst refractor.
    s = Sheet(p3_ends(SILVER))
    v, a, r, f = rays(50, 90, 96, 12)
    burst = holo(a * 5 + r * .011, .38 + .4 * v + .12 * f)
    ring = .93 + .07 * np.sin(r * 1.9)
    s.put(np.clip(burst * ring[..., None], 0, 1), smooth(31, 31.2, Y))
    s.put('#ffffff', np.exp(-(r / 17) ** 2) * .6 * (Y > 31))
    s.put('#04160e', np.clip(np.exp(-(Y - 32) / 3) * (Y > 32), 0, 1) * .4)
    t = tree(46, 45, 76)
    s.put('#ffffff', np.roll(t, (4, 3), (0, 1)) * .6)
    s.put(ramp((Y - 45) / 48, [(0, '#0f4a30'), (1, '#03130b')]), t)
    p3_foot(s, '#04160e', '#11492f', '#7fd6a4')
    p3_metal(s, SILVER, ('#1a6a45', '#052114'), '#bff0d2', rainbow=.6, closed=True)
    s.save('p3-award', q=84)


def wrappers():
    light('gloss', 1)
    light('matte', 0)
    p1(), p2(), p3()
    # The app's own files: the painting and the tree.
    hero = Image.open(ROOT / 'assets/art/regions/new-england/hero.webp').convert('RGB')
    ART['hero'] = uri(hero.resize((900, 600), Image.LANCZOS), 82)
    ART['mark'] = 'data:image/png;base64,' + base64.b64encode(MARK.read_bytes()).decode()


# ================================================================ what the app draws
def path(p):
    return 'M' + 'L'.join(f'{x:.2f} {y:.2f}' for x, y in p) + 'Z'


ARCH_D = f'M{50 - 33} 101.5V71A33 33 0 0 1 {50 + 33} 71V101.5Z'
SWEEP_D = 'M0 31H100' + ''.join(f'L{x} {sweep_y(x) + 1:.2f}' for x in range(100, -1, -5)) + 'Z'
_t = np.random.default_rng(3)
JAG = [(x, TEAR + float(_t.uniform(-.55, .55)) + .5 * np.sin(x * .13)) for x in np.arange(0, 100.1, 1.6)] + [(100, TEAR)]
JAG_D = 'L'.join(f'{x:.1f} {y:.2f}' for x, y in JAG)
STRIP_CLIP = f'M0 -2H100V{TEAR}L' + 'L'.join(f'{x:.1f} {y:.2f}' for x, y in JAG[::-1]) + 'Z'
BODY_CLIP = f'M{JAG_D}V152H0Z'

STYLE = {
    1: dict(window=path(P1_WINDOW), art=(5, 37, 90, 78), light='gloss', logo='#f2f6f4', shade='#021009', fill=None, name=('#17201c', None), y=(115.6, 126.9, 132.4), room=74, size=11.5, sub='#e8efeb'),
    2: dict(window=ARCH_D, art=(16, 37, 68, 66), light='matte', logo='gold', shade='#000', name=('gold', '#000'), y=(118, 124.6, 135.6), room=84, size=12, sub='#efe3c6'),
    3: dict(window=SWEEP_D, art=(0, 30, 100, 82), light='gloss', logo='#0f3a28', shade='#fff', name=('#ffffff', '#000'), y=(125, 131, 136.8), room=84, size=13, sub='#cfe6d8'),
}
GRADS = {
    'gold': ['#fff6cf', '#e9c465', '#b57f22', '#f3d683', '#fff1bd'],
    'ice': ['#ffffff', '#cfe6f6', '#7fb0d4', '#e2f2fc', '#ffffff'],
    'holo': ['#ffb3d1', '#ffe9a6', '#b4ffd0', '#a4e2ff', '#d3bbff', '#ffb3d1'],
}
ems = lambda t: sum(.3 if c in "ilIj.,' " else .86 if c in 'mwMW' else .71 if c.isupper() else .54 for c in t)
seq = 0


def line(t, y, size, fill, room, shade=None, serif=False, spacing=0.0, x=50, anchor='middle'):
    width = ems(t) * size if serif else (len(t) * (.68 * size + spacing))
    k = min(1, room / width)
    size, spacing = size * k, spacing * k
    if anchor == 'middle':
        x += spacing / 2
    font = "'Playfair Display',Georgia,serif" if serif else "Inter,system-ui,sans-serif"
    one = lambda c, dy, o=1: (f'<text x="{x:.2f}" y="{y + dy:.2f}" text-anchor="{anchor}" font-family="{font}" font-size="{size:.2f}" font-weight="700"'
                              f' letter-spacing="{spacing:.2f}" fill="{c}" opacity="{o}">{t}</text>')
    return (one(shade, .35, .75) if shade else '') + one(fill, 0)


def pack(style, kind, width, small=False, state='', course='Keney Park', city='Hartford, CT', award='Ducks All Day'):
    """kind: base | winter | award. `small` is the drawing for lists: only what can be read at that size."""
    global seq
    seq += 1
    n, st = f'k{seq}', STYLE[style]
    skin = f'p{style}' + ('w' if kind == 'winter' else '')
    paint = lambda c: f'url(#{n}g)' if c in ('gold', 'ice', 'holo') else c
    foil = 'holo' if kind == 'award' and style == 2 else 'ice' if kind == 'winter' else 'gold'
    img = lambda key, box='x="0" y="0" width="100" height="150"', extra='': f'<image data-k="{key}" {box} {extra}/>'
    defs = (f'<linearGradient id="{n}g" x1="0" y1="0" x2="1" y2=".5">' + ''.join(f'<stop offset="{i / (len(GRADS[foil]) - 1):.2f}" stop-color="{c}"/>' for i, c in enumerate(GRADS[foil])) + '</linearGradient>'
            f'<clipPath id="{n}w"><path d="{st["window"]}"/></clipPath><clipPath id="{n}s"><path d="{STRIP_CLIP}"/></clipPath><clipPath id="{n}b"><path d="{BODY_CLIP}"/></clipPath>')
    if kind == 'award':
        g = img(f'p{style}-award') + f'<g clip-path="url(#pk)"><g clip-path="url(#{ {1: "ice", 2: n + "w", 3: n + "w"}[style] })"><rect class="prism" x="-150" y="-10" width="300" height="170" fill="url(#prism)"/></g></g>'
    else:
        x, y, w, h = st['art']
        sides = f'<g clip-path="url(#{n}o)">' if style == 3 else '<g>'
        cold = f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="#5f93c9" opacity=".72" clip-path="url(#{n}w)" style="mix-blend-mode:color"/>' if kind == 'winter' else ''
        g = (img(f'{skin}-base') + sides + img('hero', f'x="{x}" y="{y}" width="{w}" height="{h}"', f'preserveAspectRatio="xMidYMid slice" clip-path="url(#{n}w)"')
             + cold + '</g>' + img(f'{skin}-over'))
        if style == 3:
            defs += f'<clipPath id="{n}o"><path d="{SIDES}"/></clipPath>'

    # The strip: the tree over the app's name, or the tree alone when it's small.
    logo = {'winter': {1: '#ffffff', 2: 'ice', 3: '#123a5c'}, 'award': {1: '#ffffff', 2: 'holo', 3: '#0f3a28'}}.get(kind, {}).get(style, st['logo'])
    shade = '#ffffff' if logo.startswith('#0') or logo.startswith('#1') else '#000000'
    tw, ty = (25, 12.2) if small else (17.5, 11.6)
    tree_at = f'x="{50 - tw / 2}" y="{ty}" width="{tw}" height="{tw * 227 / 360:.2f}"'
    defs += f'<mask id="{n}m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="40">{img("mark", tree_at)}</mask>'
    g += f'<g transform="translate(.15 .35)" opacity=".6"><rect width="100" height="30" fill="{shade}" mask="url(#{n}m)"/></g><rect width="100" height="30" fill="{paint(logo)}" mask="url(#{n}m)"/>'
    if not small:
        g += line('GREENS KEEPER', 27.1, 4.1, paint(logo), 80, shade, True, .75)

    title, sub, setname = (award, 'SET AWARD', '2027 SEASON') if kind == 'award' else (course, city.upper(), 'WINTER CLASSIC 2026' if kind == 'winter' else '2027 BASE SET')
    ink, dark = st['name']
    ink = {'winter': {1: '#0d2740', 2: 'ice'}, 'award': {2: 'holo'}}.get(kind, {}).get(style, ink)
    tint = '#e3f1fb' if kind == 'winter' else '#ffffff' if kind == 'award' else st['sub']
    y1, y2, y3 = st['y']
    at = dict(x=8, anchor='start') if style == 3 else {}
    if small:
        # Lists: a bigger name and nothing else to squint at.
        g += line(title, {1: 116, 2: 121, 3: 128.5}[style], st['size'] * 1.3, paint(ink), {1: 78, 2: 90, 3: 85}[style], dark, True, **at)
    else:
        g += line(title, y1, st['size'], paint(ink), st['room'], dark, True, **at)
        g += line(sub, y2, 3.5 if kind != 'award' else 3.9, tint, 78, '#000', spacing=.75, **at)
        g += line(setname, y3, 3.9 if kind != 'award' else 3.3, paint('holo') if kind == 'award' and style == 2 else tint, 78, '#000', spacing=.95, **at)
    g += img(st['light'])
    shine = f'<g clip-path="url(#pk)"><rect class="sheen" x="-70" y="-10" width="60" height="170" fill="url(#sheen)"/></g>'
    if not small:
        g += shine
    h = width * 1.5
    if small:
        return f'<svg class="pack" width="{width}" height="{h:.0f}" viewBox="0 0 100 150"><defs>{defs}</defs>{g}</svg>'
    rim = f'<path d="M{JAG_D}" fill="none" stroke="#fff" stroke-width=".7" class="rim"/>'
    back = 'M1.6 30' + ''.join(f'L{x:.1f} {y - 2.6 + .5 * np.sin(x * .5):.2f}' for x, y in JAG[1:-1]) + 'L98.4 30V34H1.6Z'
    inside = f'<g class="inside"><ellipse cx="50" cy="29" rx="54" ry="26" fill="url(#glow)"/><path d="{back}" fill="url(#liner)"/><path d="M2 30.6Q50 27.4 98 30.6V33H2Z" fill="#050706" opacity=".85"/></g>'
    return (f'<svg class="pack big {state}" width="{width}" height="{h:.0f}" viewBox="0 0 100 150"><defs>{defs}<g id="{n}">{g}</g></defs>{inside}'
            f'<g clip-path="url(#{n}b)"><use href="#{n}"/></g>{rim}<g class="strip"><g clip-path="url(#{n}s)"><use href="#{n}"/></g>{rim}</g></svg>')


_side = [(1.5 * np.clip(np.sin(np.pi * (y - 10) / 130), 0, 1) ** .45, y) for y in range(10, 141, 5)]
SIDES = path([(i * 2, .3 if i % 2 else 1.7) for i in range(51)] + [(100 - x, y) for x, y in _side]
             + [(100 - i * 2, 149.7 if i % 2 else 148.3) for i in range(51)] + _side[::-1])

SHARED = f'''<svg width="0" height="0" style="position:absolute"><defs>
<clipPath id="pk"><path d="{SIDES}"/></clipPath>
<clipPath id="ice"><path clip-rule="evenodd" d="{SIDES}{path(P1_OUTER)}"/></clipPath>
<linearGradient id="sheen" x1="0" y1="0" x2="1" y2=".25"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="prism" x1="0" y1="0" x2="1" y2=".4" spreadMethod="repeat">{''.join(f'<stop offset="{i / 12:.3f}" stop-color="{["#ff5fa8", "#ffd75e", "#5effa8", "#4fc3ff", "#a07bff", "#ff5fa8"][i % 6]}" stop-opacity="{.4 if i % 2 else .1}"/>' for i in range(13))}</linearGradient>
<linearGradient id="liner" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d777a"/><stop offset=".3" stop-color="#dfe5e5"/><stop offset=".5" stop-color="#8d989b"/><stop offset=".75" stop-color="#f0f4f4"/><stop offset="1" stop-color="#6d777a"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#fff3c9" stop-opacity=".75"/><stop offset=".45" stop-color="#ffdf8a" stop-opacity=".25"/><stop offset="1" stop-color="#ffdf8a" stop-opacity="0"/></radialGradient>
</defs></svg>'''

OPTIONS = {
    1: ('Chrome Cut', 'The 2027 card frame, sealed. Forest foil facets, a bevelled chrome window with the year cut into the corner, and the course on an angled plate.',
        'Award: cracked-ice foil all over, with the window shuttered behind the tree.'),
    2: ('Black Label', 'Matte black, stamped edge to edge with gold contour lines. The course sits in an arched gold window, like the front of a clubhouse.',
        'Award: the same stamp in rainbow foil, with a holographic dawn in the arch.'),
    3: ('Fairway Sweep', 'The painting runs edge to edge and wraps round the pack. A chrome fairway line sweeps under it, with a year seal, between brushed silver ends.',
        'Award: a sunburst refractor in place of the painting.'),
}


def option(i):
    name, about, award = OPTIONS[i]
    fig = lambda p, cap: f'<figure>{p}<figcaption>{cap}</figcaption></figure>'
    big = (fig(pack(i, 'base', 264), '2027 Base Set') + fig(pack(i, 'award', 264), 'Set award')
           + fig(pack(i, 'base', 200, state='torn'), 'Tearing open') + fig(pack(i, 'winter', 200), 'Winter Classic 2026'))
    small = lambda cls: f'<div class="shelf {cls}">' + ''.join(('<i></i>' if w == 72 and k == 'base' else '') +
        pack(i, k, w, w < 100, course=c, city=t, award=a) for w in (110, 72, 56) for k, c, t, a in
        [('base', 'Keney Park', 'Hartford, CT', ''), ('award', '', '', 'Signage Series' if w == 72 else 'Ducks All Day'), ('winter', 'Shennecossett', 'Groton, CT', '')]) + '</div>'
    return (f'<section><header><b class="num">P{i}</b><div><h2>{name}</h2><p>{about}</p><p>{award}</p></div></header>'
            f'<div class="row">{big}</div><div class="shelves">{small("day")}{small("night")}</div></section>')


def page():
    script = ('const A=' + json.dumps(ART) + ',U={};for(const k in A){const[h,b]=A[k].split(","),s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);'
              'U[k]=URL.createObjectURL(new Blob([u],{type:h.slice(5,-7)}))}'
              # Decode each picture once before any pack uses it, so the packs appear whole.
              'const W=Object.values(U).map(u=>{const i=new Image();i.src=u;return i.decode().then(()=>i,()=>i)});Promise.all(W).then(k=>{window.keep=k;document.querySelectorAll("image[data-k]").forEach(e=>e.setAttribute("href",U[e.dataset.k]))});'
              'document.querySelectorAll(".big").forEach(e=>{e.onclick=()=>e.classList.toggle("torn")});')
    return f'''<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Greens Keeper pack wrappers</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Playfair+Display:wght@700&display=swap">
<style>
  body {{ margin:0; background:#0f1412; color:#ece6da; font:15px/1.5 Inter,system-ui,sans-serif; padding:36px clamp(16px,4vw,48px) 64px; }}
  main {{ max-width:1080px; margin:auto; }}
  h1,h2 {{ font-family:"Playfair Display",Georgia,serif; margin:0; }} h1 {{ font-size:30px; }} h2 {{ font-size:23px; }}
  p {{ margin:4px 0 0; color:#a3a89c; max-width:68ch; }}
  section {{ margin-top:52px; }} header {{ display:flex; gap:16px; margin-bottom:26px; }}
  .num {{ font:700 23px/34px Inter,sans-serif; color:#cdb073; }}
  .row {{ display:flex; flex-wrap:wrap; gap:34px 36px; align-items:flex-end; }}
  figure {{ margin:0; }} figcaption {{ margin-top:14px; text-align:center; font-size:13px; color:#a3a89c; }}
  .pack {{ display:block; overflow:visible; filter:drop-shadow(0 10px 14px #0009); }} .big {{ cursor:pointer; }}
  .shelves {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr)); gap:16px; margin-top:30px; }}
  .shelf {{ display:flex; flex-wrap:wrap; gap:14px; align-items:flex-end; padding:20px; border-radius:18px; }}
  .shelf i {{ flex-basis:100%; }}
  .shelf .pack {{ filter:drop-shadow(0 3px 5px #0005); }}
  .day {{ background:#fff; }} .night {{ background:#1b241f; }}
  .strip {{ transition:transform .6s cubic-bezier(.2,.7,.2,1); transform-origin:100px 30px; }} .torn .strip {{ transform:translate(3px,-9px) rotate(9deg); }}
  .inside,.rim {{ opacity:0; transition:opacity .25s; }} .torn .inside {{ opacity:1; }} .torn .rim {{ opacity:.85; }}
  .sheen {{ animation:sheen 6s ease-in-out infinite; }} @keyframes sheen {{ 0%,35% {{ transform:none; }} 80%,100% {{ transform:translateX(190px); }} }}
  .prism {{ mix-blend-mode:soft-light; }} .big .prism {{ animation:prism 9s ease-in-out infinite alternate; }} @keyframes prism {{ to {{ transform:translateX(100px); }} }}
  @media (prefers-reduced-motion:reduce) {{ .sheen,.prism {{ animation:none; }} }}
</style>
{SHARED}
<main><h1>Pack wrappers</h1><p>Tap any large pack to tear it. Small sizes are 110, 72 and 56 points wide, on the light and dark app backgrounds.</p>
{''.join(option(i) for i in (1, 2, 3))}</main>
<script>{script}</script></html>'''


if __name__ == '__main__':
    wrappers()
    out = page()
    (HERE / 'lab.html').write_text(out, encoding='utf-8')
    print('lab.html', len(out) // 1024, 'KB;', ', '.join(f'{k} {len(v) * 3 // 4096}K' for k, v in ART.items()))
