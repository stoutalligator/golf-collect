# Writes the app's Black Label pack pictures to assets/art/packs, from the mock's drawing (build.py) plus a metal
# edge (so the dark pack doesn't vanish on a dark page) and the tree stamped on the tear strip.
#   python docs/brand/pack-mocks/export.py && npm run art:sync
import base64
import sys

sys.dont_write_bytecode = True
import build as b  # noqa: E402

b.OUT = 9  # 900 x 1350: sharp on the pack being opened
OUT_DIR = b.ROOT / 'assets/art/packs'


def finish(s, palette):
    """The logo and the edge, stamped in the pack's metal."""
    b.raise_metal(s, b.tree(50, 11.6, 17.5), .35, palette, .8)
    rim = (b.PACK - b.inset(b.PACK, .8)).clip(0, 1)
    s.put(b.metal(rim, .5, palette), rim)


def main():
    stamp = lambda pal: b.ramp(b.np.clip(.52 + .3 * b.np.sin((b.X * .6 + b.Y) * .085) + .14 * b.np.sin((b.X - b.Y * .4) * .21), 0, 1), pal)
    for skin, ground, palette, strength in [('poster', ('#030605', '#15211c'), b.GOLD, .85), ('winter', ('#040c18', '#15375a'), b.ICE, .75)]:
        s = b.Sheet(b.p2_ground(*ground))
        b.p2_lines(s, stamp(palette), strength)
        s.save(f'{skin}-base')
        s = b.Sheet()
        b.p2_frame(s, palette)
        finish(s, palette)
        s.save(f'{skin}-over', q=86)
    s = b.p2_award()
    finish(s, b.GOLD)
    s.save('award', q=84)
    b.light('light', 0)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, uri in b.ART.items():
        data = base64.b64decode(uri.split(',', 1)[1])
        (OUT_DIR / f'{name}.webp').write_bytes(data)
        print(name, len(data) // 1024, 'KB')


if __name__ == '__main__':
    main()
