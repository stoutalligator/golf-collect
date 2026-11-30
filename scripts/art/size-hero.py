"""Size a course hero for upload: python scripts/art/size-hero.py <source> <full.jpg> <thumb.jpg>

Centre-crops to 3:2 and writes the full image (1290x860, the app's hero size) and a thumbnail (600x400) for cards
and lists, as progressive JPEGs. Saving fresh files drops all metadata (EXIF, GPS). Prints "<width> <height>".
Used by scripts/art/upload-hero.mjs.
"""
import sys

from PIL import Image, ImageOps

FULL = (1290, 860)
THUMB = (600, 400)


def main(src: str, full: str, thumb: str) -> None:
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    hero = ImageOps.fit(im, FULL, Image.LANCZOS)
    hero.save(full, "JPEG", quality=85, optimize=True, progressive=True)
    ImageOps.fit(im, THUMB, Image.LANCZOS).save(thumb, "JPEG", quality=80, optimize=True, progressive=True)
    print(hero.width, hero.height)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
