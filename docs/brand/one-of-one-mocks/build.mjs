// Builds lab.html: numbered 1/1 options for the Ducks All Day and Signage Series inserts, painted over the app's own art.
// node docs/brand/one-of-one-mocks/build.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import * as duck from '../../../src/components/cards/duck-paths.ts';
import { signName, signSpan } from '../../../src/domain/sign-lettering.ts';

const root = fileURLToPath(new URL('../../../assets/art/inserts/', import.meta.url));
const uri = (name) => {
  const png = name.endsWith('mark');
  return `data:image/${png ? 'png' : 'webp'};base64,${readFileSync(`${root}${name}.${png ? 'png' : 'webp'}`).toString('base64')}`;
};
const names = [
  ...['scene', 'fg', 'shadow', 'franconia', 'hat-green', 'hat-black', 'umb-green', 'umb-black'].map((n) => `ducks/${n}`),
  ...['leather', 'plate-green', 'plate-black', 'plate-blue', 'plate-brown', 'back', ...['green', 'black', 'blue', 'brown'].flatMap((c) => [`corner-t-${c}`, `corner-b-${c}`]), 'mark', 'screw'].map((n) => `signage/${n}`),
];
const data = {
  art: Object.fromEntries(names.map((n) => [n, uri(n)])),
  edge: duck.DUCK_OUT + duck.DUCK_IN,
  outline: duck.DUCK_OUT,
  street: signName('Billings Rd').ink,
  head: [...signSpan('Signage', 420, 86, 55, 338), ...signSpan('Series', 420, 156, 32, 160)],
  one: signSpan('1/1', 160, 74, 58, 130),
};

const page = `<title>Greens Keeper 1/1 card lab</title>
<meta name="claude:search" content="Mock-up sheet of numbered one-of-one golf trading card designs. Shows three Ducks All Day die-cut duck cards and three Signage Series street sign cards in gold, solid gold and black-and-gold.">
<style>
  body { margin: 0; background: #101210; color: #f3ead6; font: 15px/1.45 system-ui, sans-serif; padding: 28px 24px 40px; }
  h1 { font: 600 26px Georgia, serif; margin: 0 0 4px; }
  h2 { font: 600 19px Georgia, serif; margin: 30px 0 12px; color: #e3bd6c; }
  p { margin: 0; color: #a9b3a8; }
  .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 22px; max-width: 1240px; }
  figure { margin: 0; }
  canvas { width: 100%; height: auto; display: block; }
  figcaption { margin-top: 8px; }
  figcaption b { color: #f3ead6; }
</style>
<h1>1/1 card options</h1>
<p>Sample course: Franconia, Billings Rd. Flat mocks: tilt, foil and pack animation come later.</p>
<h2>Picked: D2 and S1</h2>
<p>S1 takes each course's own sign colour; D2 is the same gold everywhere.</p>
<div class="row" id="picked" style="margin-top:12px"></div>
<h2>Ducks All Day</h2>
<div class="row" id="ducks"></div>
<h2>Signage Series</h2>
<div class="row" id="signs"></div>
<script>
const D = ${JSON.stringify(data)};
const img = {};
const load = Promise.all(Object.entries(D.art).map(([k, src]) => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => ok(img[k] = i); i.onerror = no; i.src = src;
})));
const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

const GOLD = [[0, '#241600'], [0.3, '#6e4a08'], [0.55, '#b98a14'], [0.75, '#efbe35'], [0.9, '#ffdf74'], [1, '#fff8d0']];
const ONYX = [[0, '#000000'], [0.5, '#0d0e10'], [0.8, '#1d1f23'], [0.93, '#34373d'], [1, '#71757d']];
const ramp = (stops) => {
  const c = canvas(256, 1).getContext('2d');
  const g = c.createLinearGradient(0, 0, 256, 0);
  stops.forEach(([at, col]) => g.addColorStop(at, col));
  c.fillStyle = g; c.fillRect(0, 0, 256, 1);
  return c.getImageData(0, 0, 256, 1).data;
};
const gold = ramp(GOLD), onyx = ramp(ONYX);

/** Repaints pixels by brightness. \`pick\` chooses them; \`clip\` is a Path2D limiting where. */
function tone(c, lut, pick = () => true, clip) {
  const x = c.getContext('2d');
  const { width: w, height: h } = c;
  const px = x.getImageData(0, 0, w, h);
  let mask;
  if (clip) {
    const m = canvas(w, h).getContext('2d');
    m.fill(clip, 'evenodd');
    mask = m.getImageData(0, 0, w, h).data;
  }
  const d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3] || (mask && !mask[i + 3])) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const max = Math.max(r, g, b), sat = max ? (max - Math.min(r, g, b)) / max : 0;
    if (!pick(r, g, b, sat, max)) continue;
    const l = Math.round(0.299 * r + 0.587 * g + 0.114 * b) * 4;
    d[i] = lut[l]; d[i + 1] = lut[l + 1]; d[i + 2] = lut[l + 2];
  }
  x.putImageData(px, 0, 0);
  return c;
}
const neutral = (r, g, b, sat, max) => sat < 0.22 && max > 70;
const layer = (w, h, draw) => { const c = canvas(w, h); draw(c.getContext('2d')); return c; };
const poly = (pts) => new Path2D('M' + pts.map((p) => p.join(' ')).join('L') + 'Z');
const sheen = (x, x0, y0, x1, y1) => {
  const g = x.createLinearGradient(x0, y0, x1, y1);
  [[0, '#fff3b0'], [0.35, '#e2ad29'], [0.55, '#fff0a6'], [0.8, '#c8921a'], [1, '#ffe27a']].forEach(([at, c]) => g.addColorStop(at, c));
  return g;
};
function ink(x, list, fill, dx = 0, dy = 0) {
  for (const g of list) {
    x.save(); x.translate(dx, dy);
    const [a, b, c, d, e, f] = g.transform ? matrix(g.transform) : [1, 0, 0, 1, 0, 0];
    x.transform(a, b, c, d, e, f);
    if (g.s) { x.strokeStyle = fill; x.lineWidth = 12; x.lineCap = 'butt'; x.stroke(new Path2D(g.s)); }
    if (g.f) { x.fillStyle = fill; x.fill(new Path2D(g.f)); }
    x.restore();
  }
}
const matrix = (t) => { const m = new DOMMatrix(t.replace(/(translate|scale|matrix|skewX)\\(([^)]*)\\)/g, (_, f, a) => {
  const n = a.trim().split(/[ ,]+/).map(Number);
  if (f === 'translate') return 'translate(' + n[0] + 'px,' + (n[1] || 0) + 'px) ';
  if (f === 'scale') return 'scale(' + n[0] + ',' + (n[1] ?? n[0]) + ') ';
  if (f === 'skewX') return 'skewX(' + n[0] + 'deg) ';
  return 'matrix(' + n.join(',') + ') ';
})); return [m.a, m.b, m.c, m.d, m.e, m.f]; };

/** The "1/1" plate. */
function plate(x, cx, cy, w, h) {
  const hex = poly([[cx - w / 2, cy], [cx - w / 2 + 28, cy - h / 2], [cx + w / 2 - 28, cy - h / 2], [cx + w / 2, cy], [cx + w / 2 - 28, cy + h / 2], [cx - w / 2 + 28, cy + h / 2]]);
  x.save();
  x.shadowColor = '#000000aa'; x.shadowBlur = 10; x.shadowOffsetY = 5;
  x.fillStyle = sheen(x, cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2); x.fill(hex);
  x.restore();
  x.strokeStyle = '#5a3c06'; x.lineWidth = 4; x.stroke(hex);
  x.save(); x.translate(cx, cy); x.scale(h / 84, h / 84); ink(x, D.one, '#0f2a1b', -160, -74); x.restore();
}

const W = 1184, H = 1257;
function ducks(o) {
  const out = canvas(W + 40, H + 40), x = out.getContext('2d');
  x.translate(20, 20);
  x.drawImage(img['ducks/shadow'], -90, -44, W * 1.152, H * 1.1432);
  const art = layer(W, H, (c) => {
    c.filter = o.scene; c.drawImage(img['ducks/scene'], 0, 0, W, H); c.filter = 'none';
  });
  x.drawImage(art, 0, 0);
  const fg = layer(W, H, (c) => c.drawImage(img['ducks/fg'], 0, 0, W, H));
  const umb = layer(W, H, (c) => c.drawImage(img['ducks/' + o.umb], 620, 60, 544, 248));
  const hat = layer(W, H, (c) => c.drawImage(img['ducks/' + o.hat], 460, 198, 200, 140));
  const name = layer(W, H, (c) => c.drawImage(img['ducks/franconia'], 729, 144, 309, 120));
  const edge = new Path2D(D.edge);
  const board = poly([[165, 1085], [225, 1005], [990, 1005], [1050, 1085], [990, 1165], [225, 1165]]);
  if (o.solid) {
    tone(fg, gold, (r, g, b, sat, max) => max > 45 && !(g > r * 1.15 && max < 140));
    tone(umb, gold); tone(hat, gold);
  } else {
    if (o.black) {
      // The float, cap and umbrella go black; the duck stays yellow.
      const keep = canvas(W, H).getContext('2d');
      keep.drawImage(fg, 0, 0);
      tone(fg, onyx, neutral);
      keep.globalCompositeOperation = 'destination-in'; keep.fill(board);
      fg.getContext('2d').drawImage(keep.canvas, 0, 0);
      tone(name, gold, (r, g, b) => b > r);
      tone(name, onyx, neutral);
    }
    tone(fg, gold, (r, g, b, sat) => sat < 0.45, edge);
    tone(fg, gold, (r, g, b, sat) => sat < 0.3 && r > 90, board);
    tone(fg, gold, (r, g, b, sat, max) => sat < 0.35 && max > 60, poly([[880, 285], [945, 285], [945, 640], [1000, 660], [1000, 725], [830, 725], [830, 660], [880, 640]]));
    if (o.black) {
      const c = fg.getContext('2d');
      c.globalCompositeOperation = 'source-atop';
      c.strokeStyle = sheen(c, 0, 900, W, 1000); c.lineWidth = 9;
      for (const y of [962, 992]) { c.beginPath(); c.moveTo(60, y - 30); c.quadraticCurveTo(592, y + 62, 1124, y - 30); c.stroke(); }
      c.globalCompositeOperation = 'source-over';
    }
  }
  if (o.black || o.solid) tone(name, o.solid ? onyx : gold, o.solid ? (r, g, b) => b > r : (r, g, b) => b > r);
  else tone(name, ramp([[0, '#06301c'], [0.6, '#0a5e33'], [1, '#ffffff']]), (r, g, b) => b > r);
  for (const l of [fg, umb, name, hat]) x.drawImage(l, 0, 0);
  x.strokeStyle = '#4a3104'; x.lineWidth = 3; x.stroke(new Path2D(D.outline));
  plate(x, 592, 1183, 250, 82);
  return out;
}

const SW = 1755, SH = 1170, MY = (SH - 896) / 2;
function sign(o) {
  const out = canvas(SW, SH), x = out.getContext('2d');
  x.beginPath(); x.roundRect(0, 0, SW, SH, 62); x.clip();
  x.drawImage(img['signage/leather'], 0, -3, SW, 1176);
  for (const [n, y] of [['t', 0], ['b', SH - 430]]) {
    for (const flip of [false, true]) {
      const c = layer(640, 430, (k) => k.drawImage(img['signage/corner-' + n + '-' + o.corner], 0, 0, 640, 430));
      if (o.solid) tone(c, ramp([[0, '#140d00'], [0.15, '#a87b10'], [0.3, '#e0b238'], [1, '#fff3c0']]));
      x.save(); x.translate(flip ? SW : 0, y); x.scale(flip ? -1 : 1, 1); x.drawImage(c, 0, 0); x.restore();
    }
  }
  const mark = layer(279, 176, (c) => {
    c.drawImage(img['signage/mark'], 0, 0, 279, 176);
    c.globalCompositeOperation = 'source-in'; c.fillStyle = o.solid ? '#241600' : sheen(c, 0, 0, 279, 176); c.fillRect(0, 0, 279, 176);
  });
  x.drawImage(mark, 68, 46);
  const headFill = o.solid ? '#241600' : sheen(x, 1200, 30, 1700, 200);
  x.save(); x.translate(SW - 640, 0); ink(x, D.head, headFill); x.fillStyle = headFill; x.fillRect(251, 152.5, 77, 7); x.fillRect(512, 152.5, 77, 7); x.restore();
  const face = layer(SW, SH, (c) => c.drawImage(img['signage/' + o.plate], 14, MY + 137, 1728, 626));
  tone(face, gold, o.solid ? () => true : neutral);
  x.drawImage(face, 0, 0);
  x.save(); x.translate(0, MY);
  ink(x, D.street, '#000000aa', 3, 8);
  if (o.solid) ink(x, D.street, '#fff2b4', 2, 3);
  ink(x, D.street, o.solid ? '#2a1b00' : sheen(x, 200, 280, 1500, 640));
  x.restore();
  const screw = tone(layer(85, 85, (c) => c.drawImage(img['signage/screw'], 0, 0, 85, 85)), gold);
  for (const y of [250, 655]) x.drawImage(screw, 882 - 42.5, MY + y - 39.5);
  x.strokeStyle = sheen(x, 0, 0, SW, SH); x.lineWidth = 14; x.beginPath(); x.roundRect(7, 7, SW - 14, SH - 14, 56); x.stroke();
  plate(x, 1530, 1062, 300, 108);
  return out;
}

const SHOW = {
  picked: ['green', 'blue', 'brown', 'black'].map((c) => ['S1 · ' + c, 'Gold on the ' + c + ' sign.', () => sign({ corner: c, plate: 'plate-' + c })]),
  ducks: [
    ['D1 · Gold trim', 'Closest to your image: gold die-cut edge, nameplate and pole, green umbrella.', () => ducks({ scene: 'sepia(0.35) saturate(1.3)', umb: 'umb-green', hat: 'hat-green' })],
    ['D2 · Solid gold', 'The whole duck as a gold trophy. Easiest to spot in a collection.', () => ducks({ solid: true, scene: 'brightness(0.45) sepia(0.8)', umb: 'umb-green', hat: 'hat-green' })],
    ['D3 · Black and gold', 'Black float, cap and umbrella with gold trim; the duck stays yellow.', () => ducks({ black: true, scene: 'brightness(0.55) sepia(0.6)', umb: 'umb-black', hat: 'hat-black' })],
  ],
  signs: [
    ['S1 · Gold on green', 'Closest to your image: gold letters and frame on green.', () => sign({ corner: 'green', plate: 'plate-green' })],
    ['S2 · Solid gold', 'A solid gold plate with dark stamped letters.', () => sign({ solid: true, corner: 'green', plate: 'back' })],
    ['S3 · Black and gold', 'Gold letters and frame on black.', () => sign({ corner: 'black', plate: 'plate-black' })],
  ],
};
load.then(() => {
  for (const [id, list] of Object.entries(SHOW)) {
    for (const [title, text, make] of list) {
      const f = document.createElement('figure');
      f.append(make());
      f.insertAdjacentHTML('beforeend', '<figcaption><b>' + title + '</b><br><p>' + text + '</p></figcaption>');
      document.getElementById(id).append(f);
    }
  }
  document.body.dataset.ready = '1';
}).catch((e) => document.body.insertAdjacentText('beforeend', 'Could not draw the cards: ' + e.message));
</script>
`;
writeFileSync(new URL('lab.html', import.meta.url), '<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' + page);
console.log('lab.html', Math.round(page.length / 1024), 'KB');
