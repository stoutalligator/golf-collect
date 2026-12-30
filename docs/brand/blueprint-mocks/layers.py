# The Blueprint insert's art layers, into the app: python docs/brand/blueprint-mocks/layers.py, then npm run art:sync.
# Textures come from tex.py (as approved in the mock); each region's scorecard engraving becomes white linework.
import os, runpy, shutil, glob
from PIL import Image, ImageChops

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.abspath(os.path.join(here, '..', '..', '..'))
out = os.path.join(root, 'assets', 'art', 'inserts', 'blueprint')
os.makedirs(out, exist_ok=True)
os.chdir(here)
runpy.run_path('tex.py')
for mine, theirs in [('paper', 'paper'), ('relief', 'relief'), ('crystal1', 'crystal1'), ('crystal2', 'crystal2'), ('crystal3', 'crystal3'), ('cracks', 'impactcracks')]:
    shutil.copy(f'tex/{theirs}.webp', os.path.join(out, f'{mine}.webp'))
for path in glob.glob(os.path.join(root, 'assets', 'art', 'regions', '*', 'scorecard-engraving.webp')):
    region = os.path.basename(os.path.dirname(path))
    r, g, b, a = Image.open(path).convert('RGBA').split()
    line = Image.merge('RGB', (r, g, b)).convert('L').point(lambda v: max(0, min(255, int((235 - v) * 255 / 130))))
    alpha = ImageChops.multiply(a, line)
    alpha = alpha.crop(alpha.point(lambda v: 255 if v > 40 else 0).getbbox())
    ink = Image.new('RGBA', alpha.size, (244, 248, 255, 0))
    ink.putalpha(alpha)
    ink.save(os.path.join(out, f'engraving-{region}.webp'), quality=82, alpha_quality=88)
