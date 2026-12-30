// node docs/brand/blueprint-mocks/build.mjs : the Course Blueprint insert, drawn from real hole maps and scorecards.
// Writes lab.html with numbered options.
import fs from 'node:fs';
import { frame } from '../../../tools/art-upload/assets/holemap.js';

const here = new URL('./', import.meta.url);
const png = (f) => 'data:image/png;base64,' + fs.readFileSync(new URL(f, here)).toString('base64');
const root = new URL('../../../', import.meta.url);
const json = (f) => JSON.parse(fs.readFileSync(new URL(f, root), 'utf8'));
const env = fs.readFileSync(new URL('.env', root), 'utf8');
const base = /EXPO_PUBLIC_SUPABASE_URL=(\S+)/.exec(env)[1].replace(/["']/g, '') + '/storage/v1/object/public/hole-maps/';
const paths = json('src/data/hole-maps/maps.json');
const seed = json('src/data/seed/courses.ct.json');
const courses = Array.isArray(seed) ? seed : seed.courses;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const short = (n) => n.replace(/\s+(Golf (Course|Club|Links)|Country Club|Golf & Country Club)$/i, '');

const W = 1000, H = 1500;
const WHITE = '#f4f8ff';
const PAPER = { blue: ['#0f3d8c', '#08245c'], navy: ['#12294a', '#0a1830'], white: ['#f3efe4', '#e6e0d0'] };

/** The course laid into a box, turned whichever way makes it biggest. */
function layout(map, box) {
  const local = frame(map.holes[0].line[0]);
  const all = map.holes.flatMap((h) => [h.line, h.green ?? [], ...h.fairways].flat()).map(local);
  let best;
  for (let deg = -90; deg < 90; deg += 2) {
    const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
    const r = all.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    const xs = r.map((p) => p[0]), ys = r.map((p) => p[1]);
    const b = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const k = Math.min(box.w / (b[1] - b[0]), box.h / (b[3] - b[2]));
    // Keep north roughly up unless turning gains real size.
    const score = k * (1 - Math.abs(deg) / 900);
    if (!best || score > best.score) best = { score, k, c, s, b, deg };
  }
  const { k, c, s, b, deg } = best;
  const ox = box.x + (box.w - (b[1] - b[0]) * k) / 2, oy = box.y + (box.h - (b[3] - b[2]) * k) / 2;
  return { deg, k, v: (p) => { const [x, y] = local(p); return [ox + (x * c - y * s - b[0]) * k, oy + (b[3] - (x * s + y * c)) * k]; } };
}

const pt = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
const path = (pts, close) => 'M' + pts.map(pt).join('L') + (close ? 'Z' : '');
const segDist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };

/** A little clump of trees, drawn as scalloped crowns. */
function clump(x, y, r, seedN) {
  let d = '';
  for (let i = 0; i < 4; i++) {
    const a = seedN * 2.4 + i * 1.7, cx = x + Math.cos(a) * r * 0.8 * (i ? 1 : 0), cy = y + Math.sin(a) * r * 0.8 * (i ? 1 : 0), rr = r * (i ? 0.62 : 0.85);
    const n = 8;
    for (let j = 0; j <= n; j++) {
      const t = (j / n) * Math.PI * 2;
      const q = `${(cx + Math.cos(t) * rr).toFixed(1)} ${(cy + Math.sin(t) * rr).toFixed(1)}`;
      d += j ? `A${(rr * 0.42).toFixed(1)} ${(rr * 0.42).toFixed(1)} 0 0 1 ${q}` : `M${q}`;
    }
  }
  return d;
}

/** The plan itself: corridors outlined together, hatched fairways, greens, sand, water, trees and hole numbers. */
function plan(map, box, ink, paper, id, { trees = true, numbers = true } = {}) {
  const { v, deg, k } = layout(map, box);
  const lines = map.holes.map((h) => h.line.map(v));
  const wide = Math.max(26, Math.min(46, 62 * k));
  let out = `<defs><pattern id="${id}h" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="${ink}" stroke-width="1.8" opacity=".65"/></pattern>
    <pattern id="${id}w" width="26" height="12" patternUnits="userSpaceOnUse"><path d="M0 7Q6.500 2 13 7T26 7" fill="none" stroke="${ink}" stroke-width="1.4" opacity=".7"/></pattern></defs>`;
  if (trees) {
    let n = 0; const placed = [];
    const clear = (p) => Math.min(...lines.flatMap((l) => l.slice(1).map((b, i) => segDist(p, l[i], b))));
    for (const l of lines) for (let i = 1; i < l.length; i++) {
      const [a, b] = [l[i - 1], l[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
      for (let t = 18; t < len; t += 30) for (const side of [1, -1]) {
        n++;
        if ((n * 7919) % 5 < 2) continue;
        const off = wide / 2 + 15, p = [a[0] + ((b[0] - a[0]) * t) / len + nx * off * side, a[1] + ((b[1] - a[1]) * t) / len + ny * off * side];
        if (clear(p) < wide / 2 + 12 || placed.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 19)) continue;
        if (p[0] < box.x - 8 || p[0] > box.x + box.w + 8 || p[1] < box.y - 8 || p[1] > box.y + box.h + 8) continue;
        placed.push(p);
        out += `<path d="${clump(p[0], p[1], 10, n)}" fill="${paper}" stroke="${ink}" stroke-width="1.3"/>`;
      }
    }
  }
  const corridor = (w, colour) => lines.map((l) => `<path d="${path(l)}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  out += corridor(wide + 5, ink) + corridor(wide, paper);
  for (const h of map.holes) {
    for (const r of h.water) out += `<path d="${path(r.map(v), true)}" fill="${paper}"/><path d="${path(r.map(v), true)}" fill="url(#${id}w)" stroke="${ink}" stroke-width="2"/>`;
    for (const r of h.fairways) out += `<path d="${path(r.map(v), true)}" fill="url(#${id}h)" stroke="${ink}" stroke-width="1.8" stroke-linejoin="round"/>`;
    for (const r of h.tees) out += `<path d="${path(r.map(v), true)}" fill="${ink}" opacity=".85"/>`;
    if (h.green) out += `<path d="${path(h.green.map(v), true)}" fill="${paper}" stroke="${ink}" stroke-width="2.4"/>`;
    for (const r of h.bunkers) out += `<path d="${path(r.map(v), true)}" fill="${ink}" opacity=".9"/>`;
    const [gx, gy] = v(h.greenCenter);
    out += `<circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="2.8" fill="${ink}"/>`;
    out += `<path d="${path(h.line.map(v))}" fill="none" stroke="${ink}" stroke-width="1.3" stroke-dasharray="3 6"/>`;
  }
  if (numbers) {
    // By the tee, nudged apart where two would sit on each other.
    const at = lines.map((l) => [...l[0]]);
    for (let pass = 0; pass < 60; pass++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
      const dx = at[j][0] - at[i][0], dy = at[j][1] - at[i][1], d = Math.hypot(dx, dy) || 1, need = 41;
      if (d < need) { const m = (need - d) / 2 / d; at[i][0] -= dx * m; at[i][1] -= dy * m; at[j][0] += dx * m; at[j][1] += dy * m; }
    }
    out += map.holes.map((h, i) => `<circle cx="${at[i][0].toFixed(1)}" cy="${at[i][1].toFixed(1)}" r="19" fill="${paper}" stroke="${ink}" stroke-width="3"/><text x="${at[i][0].toFixed(1)}" y="${(at[i][1] + 7).toFixed(1)}" font-family="Playfair" font-weight="700" font-size="20" fill="${ink}" text-anchor="middle">${h.number}</text>`).join('');
  }
  let spot, room = 0;
  for (let y = box.y + 95; y <= box.y + box.h - 85; y += 10) for (let x = box.x + 90; x <= box.x + box.w - 90; x += 10) {
    if (Math.hypot(x - 905, y - 232) < 150) continue;
    const d = Math.min(...lines.flatMap((l) => l.slice(1).map((b, i) => segDist([x, y], l[i], b))));
    if (d > room) { room = d; spot = [x, y]; }
  }
  return { out, deg, k, spot, room };
}

const mark = 'data:image/png;base64,' + fs.readFileSync(new URL('tools/art-upload/assets/mark-cream.png', root)).toString('base64');
const text = (x, y, size, s, o = {}) => `<text x="${x}" y="${y}" font-family="${o.font ?? 'Eng'}" font-size="${size}" fill="${o.fill ?? WHITE}" text-anchor="${o.anchor ?? 'start'}" letter-spacing="${o.spacing ?? 0}"${o.italic ? ' font-style="italic"' : ''}${o.max && s.length * size * (o.ratio ?? 0.5) > o.max ? ` textLength="${o.max}" lengthAdjust="spacingAndGlyphs"` : ''}>${esc(s)}</text>`;
const rule = (x1, y1, x2, y2, w = 2.5, ink = WHITE) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="${ink}" stroke-width="${w}"/>`;
const sheet = (id, [top, bottom], ink) => `<defs><radialGradient id="${id}bg" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></radialGradient>
  <pattern id="${id}g" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="${ink}" stroke-width=".7" opacity=".16"/></pattern>
  <pattern id="${id}G" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="${ink}" stroke-width="1.2" opacity=".2"/></pattern></defs>
  <rect width="${W}" height="${H}" rx="44" fill="url(#${id}bg)"/><rect width="${W}" height="${H}" rx="44" fill="url(#${id}g)"/><rect width="${W}" height="${H}" rx="44" fill="url(#${id}G)"/>
  <rect x="22" y="22" width="956" height="1456" rx="30" fill="none" stroke="${ink}" stroke-width="3.5"/><rect x="34" y="34" width="932" height="1432" rx="20" fill="none" stroke="${ink}" stroke-width="1.5"/>`;
const skyline = (y, ink, paper) => {
  let s = `<path d="M40 ${y + 92}C220 ${y + 40} 330 ${y + 96} 500 ${y + 70}S800 ${y + 40} 960 ${y + 84}" fill="none" stroke="${ink}" stroke-width="2.5"/>`;
  [70, 112, 150, 268, 310, 355, 410, 505, 560, 640, 700, 850, 895, 930].forEach((x, i) => {
    const big = i < 3 || i > 10, r = big ? 30 : 19, cy = y + (big ? 24 : 48) + ((i * 13) % 11);
    s += rule(x, cy, x, y + 82, 2.5, ink) + `<path d="${clump(x, cy, r, i + 3)}" fill="${paper}" stroke="${ink}" stroke-width="1.5"/>`;
  });
  return s + rule(765, y + 8, 765, y + 78, 3, ink) + `<path d="M765 ${y + 8}l30 9-30 9z" fill="${ink}"/><ellipse cx="220" cy="${y + 108}" rx="60" ry="9" fill="none" stroke="${ink}" stroke-width="2"/><ellipse cx="640" cy="${y + 104}" rx="50" ry="8" fill="none" stroke="${ink}" stroke-width="2"/>`;
};
const north = (x, y, deg, ink) => `<g transform="translate(${x} ${y})"><circle r="30" fill="none" stroke="${ink}" stroke-width="2"/><g transform="rotate(${-deg})"><path d="M0 -26L8 8L0 2L-8 8Z" fill="${ink}"/><text y="24" font-family="Eng" font-size="17" fill="${ink}" text-anchor="middle">N</text></g></g>`;

// The 1/1 in drafting lettering: paths, so it needs no font.
const stroke = (d, w, ink) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

// 1: the sketch, faithfully: banner, plan, name and overview, treeline.
function one(c, map, f, id, paperName = 'blue', note = null) {
  const paper = PAPER[paperName], ink = paperName === 'white' ? '#143f8a' : WHITE, t = (x, y, s, v, o = {}) => text(x, y, s, v, { fill: ink, ...o });
  const p = plan(map, { x: 92, y: 215, w: 816, h: 760 }, ink, paper[0], id);
  return sheet(id, paper, ink) + `<image href="${mark}" x="62" y="52" width="150" height="100" preserveAspectRatio="xMidYMid meet"${paperName === 'white' ? ' style="filter:brightness(0) saturate(100%) invert(19%) sepia(63%) saturate(1800%) hue-rotate(201deg)"' : ''}/>`
    + rule(248, 34, 200, 168, 3, ink) + rule(34, 168, 966, 168, 3, ink) + t(595, 118, 66, 'COURSE BLUEPRINTS', { anchor: 'middle', italic: true, spacing: 6, max: 680, ratio: 0.62 }) + rule(268, 142, 940, 142, 3, ink)
    + p.out + north(905, 232, p.deg, ink)
    + rule(34, 1010, 966, 1010, 3, ink) + t(70, 1080, 56, short(c.name), { font: 'Playfair', italic: true, max: 470 }) + t(70, 1142, 42, 'Golf Course', { font: 'Playfair', italic: true })
    + rule(575, 1032, 575, 1170, 3, ink) + t(605, 1055, 25, 'COURSE OVERVIEW', { spacing: 5, max: 335, ratio: 0.75 }) + rule(605, 1072, 940, 1072, 2, ink)
    + t(605, note === 'block' ? 1102 : 1115, 27, `HOLES: ${f.holes}     PAR: ${f.par}`, { spacing: 2 }) + t(605, note === 'block' ? 1132 : 1156, 27, `LENGTH: ${f.yards} YDS (${f.tee})`, { spacing: 1, max: 335, ratio: 0.66 })
    + (note === 'block' ? t(605, 1180, 27, 'EDITION:', { spacing: 2 }) + rule(752, 1182, 880, 1182, 2, ink) + `<g transform="translate(815 1165) rotate(-6) scale(.56)">${oneOfOne(10)}</g>` : '')
    + (note ? `<g transform="translate(500 1278) scale(.38)">${stroke('M-58 -22L-40 -40V40M14 -48L-16 48M34 -22L52 -40V40', 12, ink)}</g>` : '')
    + rule(34, 1196, 966, 1196, 3, ink) + t(500, 1240, 25, [`${c.city}, ${c.state}`, f.year ? `EST. ${f.year}` : '', f.architect ?? ''].filter(Boolean).join('  ·  ').toUpperCase(), { anchor: 'middle', spacing: 3, max: 880, ratio: 0.66 })
    // The engraving at the foot of the post-round scorecard, drawn in the card's ink.
    + `<image href="${png(`engraving-${paperName === 'white' ? 'blue' : 'white'}.png`)}" x="46" y="1252" width="908" height="210" preserveAspectRatio="xMidYMax meet"/>`;
}
// The finishes: what lies over the drawing, and how each layer answers a tilt.
const webp = (n) => 'data:image/webp;base64,' + fs.readFileSync(new URL(`tex/${n}.webp`, here)).toString('base64');
const TEX = Object.fromEntries(['paper', 'relief', 'crystal1', 'crystal2', 'crystal3', ...['impact'].flatMap((n) => [`${n}relief`, `${n}cracks`, `${n}1`, `${n}2`, `${n}3`])].map((n) => [n, webp(n)]));
// Toned down: everything sits in the stock (soft light over the same blue), and only comes up as the light crosses it.
const etched = (name, what, key, relief, cracks) => ({ name, what, paper: 'blue', one: true, glint: .6,
  layers: [['paper', 'overlay', .9], [relief, 'soft-light', .85], ...(cracks ? [[cracks, 'soft-light', .6]] : [])], facets: [key, 'soft-light', .08, .9], holo: ['soft-light', .5], crack: [.25, .65] });
const strike = (name, note, what) => ({ ...etched(name, what, 'crystal', 'relief', 'impactcracks'), paper: note });
const LOOKS = [
  strike('1/1', 'one', 'A small 1/1 under the year line, printed with the drawing, beneath the prism.'),
  { name: 'Base', what: 'The base card, for comparison.', paper: 'blue', layers: [['paper', 'overlay', 1]] },
];

const picks = ['shennecossett', 'keney-park', 'simsbury-farms'];
const cards = {};
for (const [ci, cid] of picks.entries()) {
  const c = courses.find((x) => x.id === cid);
  const map = await (await fetch(base + paths[cid])).json();
  const tee = [...c.tees].filter((t) => t.yardages?.length).sort((a, b) => b.totalYards - a.totalYards)[0];
  const f = { holes: c.holes.length, par: c.holes.reduce((a, h) => a + h.par, 0), yards: tee ? tee.totalYards.toLocaleString('en-US') : '—', tee: tee?.name.toUpperCase() ?? '', year: c.yearOpened, architect: c.architect };
  for (const p of ['blue', 'one']) cards[`${ci}-${p}`] = `<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">${one(c, map, f, `b${ci}${p}`, 'blue', p === 'blue' ? null : p)}</svg>`;
}
const font = (name, file, style = 'normal', weight = 400) => `@font-face{font-family:${name};font-style:${style};font-weight:${weight};src:url(data:font/ttf;base64,${fs.readFileSync(new URL('tools/art-upload/assets/fonts/' + file, root)).toString('base64')})}`;
const names = picks.map((id) => short(courses.find((c) => c.id === id).name));

const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Course Blueprint insert</title>
<style>
${font('Playfair', 'PlayfairDisplay_400Regular_Italic.ttf', 'italic')}${font('Playfair', 'PlayfairDisplay_700Bold.ttf', 'normal', 700)}${font('Eng', 'Inter_700Bold.ttf')}
:root{color-scheme:dark}body{margin:0;background:#101714;color:#f4ead2;font:15px/1.45 system-ui,sans-serif;text-align:center;padding:18px 14px 40px}
h1{font:700 23px Georgia,serif;margin:0 0 10px}.row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:0 auto 10px;max-width:520px}
button{font:600 13.500px system-ui,sans-serif;min-height:44px;padding:0 13px;border-radius:10px;border:1.500px solid #f4ead255;background:none;color:inherit}
button[aria-pressed=true]{background:#f4ead2;color:#101714}
p{margin:0 auto;color:#c4d3c6;max-width:34em;min-height:3em}
#stage{perspective:1100px;max-width:380px;margin:14px auto;touch-action:none;cursor:grab}
#card{position:relative;aspect-ratio:2/3;border-radius:4.400%/2.933%;overflow:hidden;isolation:isolate;box-shadow:0 18px 30px #000b;transform-style:flat}
#card>*{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
small{color:#8fa396;display:block;margin-top:8px}
</style>
<h1>Course Blueprint finishes</h1><div class="row" id="looks"></div><div class="row" id="courses"></div><p id="what"></p>
<div id="stage"><div id="card"></div></div><small>Drag across the card to tilt it.</small>
${Object.entries(cards).map(([k, v]) => `<template id="t${k}">${v}</template>`).join('')}
<script>
const L=${JSON.stringify(LOOKS)},N=${JSON.stringify(names)},T=${JSON.stringify(TEX)};
const $=(i)=>document.getElementById(i),card=$('card');let look=0,course=0,x=0,y=0,tx=0,ty=0,held=false,facets=[],holo,glare,crack,glints=[];
const el=(css,tag='div')=>{const e=document.createElement(tag);Object.assign(e.style,css);card.appendChild(e);return e};
function show(){const l=L[look];card.replaceChildren($('t'+course+'-'+l.paper).content.cloneNode(true));facets=[];glints=[];holo=null;
crack=null;for(const [n,b,o] of l.layers){const i=el({mixBlendMode:b,opacity:o},'img');i.src=T[n];if(n.endsWith('cracks'))crack=i}
if(l.facets){const [n,b]=l.facets;for(let g=1;g<4;g++){const i=el({mixBlendMode:b},'img');i.src=T[n+g];facets.push(i)}}
if(l.holo){holo=el({mixBlendMode:l.holo[0],opacity:l.holo[1],backgroundImage:'linear-gradient(115deg,#ff6ad5,#ffd76a,#7dffb2,#62d8ff,#a98bff,#ff6ad5,#ffd76a,#7dffb2,#62d8ff)',backgroundSize:'300% 300%'})}
glare=el({mixBlendMode:'soft-light'});
if(l.one){const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 1000 1500');card.appendChild(s);
let h='';for(let i=0;i<22;i++){let gx=(i*397+113)%940+30,gy=(i*661+71)%1440+30;if(l.facets[0]==='frost'&&gx>180&&gx<820&&gy>260&&gy<1240)gx=gx<500?gx%150+40:960-gx%150;const r=10+(i*7)%16;
h+='<path transform="translate('+gx+' '+gy+')" d="M0 '+-r+'L'+r*.16+' '+-r*.16+'L'+r+' 0L'+r*.16+' '+r*.16+'L0 '+r+'L'+-r*.16+' '+r*.16+'L'+-r+' 0L'+-r*.16+' '+-r*.16+'Z" fill="#fff"/>'}
s.innerHTML='<g>'+h+'</g>';
glints=[...s.firstChild.children]}
$('what').textContent=l.what;[...$('looks').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===look));[...$('courses').children].forEach((b,i)=>b.setAttribute('aria-pressed',i===course));paint()}
function paint(){const l=L[look];card.style.transform='rotateY('+x*13+'deg) rotateX('+-y*10+'deg)';
if(l.facets){const [,,lo,hi]=l.facets;facets.forEach((f,i)=>{const a=(x*1.15+y*.7)*3.4+i*2.094;f.style.opacity=lo+(hi-lo)*Math.pow((Math.cos(a)+1)/2,2)})}
if(crack)crack.style.opacity=l.crack[0]+(l.crack[1]-l.crack[0])*Math.pow(Math.abs(Math.sin(x*3.1+y*2.3)),2);
if(holo)holo.style.backgroundPosition=(50+x*48)+'% '+(50+y*48)+'%';
glare.style.background='radial-gradient(circle at '+(50-x*60)+'% '+(42-y*55)+'%,rgba(255,255,255,'+(l.one?.85:.4)+'),rgba(255,255,255,0) 55%)';
glints.forEach((g,i)=>g.style.opacity=(l.glint||1)*Math.pow(Math.max(0,Math.cos((x*7+y*5)+i*1.7)),8))}
function move(e){const r=$('stage').getBoundingClientRect();tx=Math.max(-1,Math.min(1,(e.clientX-r.left)/r.width*2-1));ty=Math.max(-1,Math.min(1,(e.clientY-r.top)/r.height*2-1))}
$('stage').addEventListener('pointerdown',e=>{held=true;move(e)});$('stage').addEventListener('pointermove',e=>{if(held||e.pointerType==='mouse'){held=true;move(e)}});
for(const n of ['pointerup','pointercancel','pointerleave'])$('stage').addEventListener(n,()=>held=false);
L.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v.name;b.onclick=()=>{look=i;show()};$('looks').appendChild(b)});
N.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>{course=i;show()};$('courses').appendChild(b)});
let still=false;window.__set=(a,b,c,d)=>{still=true;look=a;course=b;x=c;y=d;show()};
show();
(function tick(t){if(!still){if(!held){tx=Math.sin((t||0)/1400)*.65;ty=Math.sin((t||0)/2100)*.4}x+=(tx-x)*.12;y+=(ty-y)*.12;paint()}requestAnimationFrame(tick)})();
</script>`;
fs.writeFileSync(new URL('lab.html', here), html);
console.log('lab.html', (html.length / 1024).toFixed(0), 'KB');
