// node build-preview.mjs : feeds the in-app ball marker trial (src/app/markers-preview.tsx) from the v2 mock, so the
// phone draws exactly what the lab draws. Writes the drawing code (marker-kit.js) and 30 courses with each hole's art
// already worked out (marker-art.json), then prints how big the art would be. Temporary, like the screen.
import fs from 'node:fs';
import zlib from 'node:zlib';
const root = new URL('../../../', import.meta.url);
const read = (f) => fs.readFileSync(new URL(f, root), 'utf8').replace(/\r\n/g, '\n');
const json = (f) => JSON.parse(read(f));
const mock = 'docs/brand/collectible-mocks/';
const base = read(mock + 'shared.js').split('/* coin:')[0];
const shared = read(mock + 'shared-v2.js');
const tpl = read(mock + 'template-v2.html');
const part = tpl.slice(tpl.indexOf('const ids='), tpl.indexOf('/* ── pitch marker'));
const call = 'M(x)?hole2(x,sig2(x),{cx:60,cy:60,r:37,tilt:.42}):';
// The struck coin's course map is colored by the tier, so it is stored with placeholders.
const routed = /M\(x\)\?course2\(x,60,60,58,58,(\{[^}]*\}),\{dot:3\.8\}\)\.svg/;
if (!part.includes(call) || !routed.test(part)) throw new Error('marker code moved');
const kit = `${base}${shared}\n${part.replace(call, 'x.art?x.art:').replace('M(x)?.22:.34', 'x.art?.22:.34').replace(routed, 'x.route?x.route.replace(/@(\\w+)@/g,(_,n)=>($1)[n])')}`;

const tools = new Function(`${base}${shared}\nreturn {sig2,hole2,green2,course2,greenPick,par5,hardest,holeNo,reset:(n)=>{uid=n}};`)();

// The source lists some shapes twice, wound opposite ways, which would cancel out when joined in one path.
const round = (v) => (Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v);
const area = (s) => s.reduce((a, p, i) => { const q = s[(i + 1) % s.length]; return a + (p[0] - s[0][0]) * (q[1] - s[0][1]) - (q[0] - s[0][0]) * (p[1] - s[0][1]); }, 0);
const rings = (list) => [...new Map(round(list).map((s) => (area(s) < 0 ? [...s].reverse() : s)).map((s) => [s.map(String).sort()[0] + s.length + Math.round(area(s) * 1e9), s])).values()];
const clean = (map) => ({ holes: map.holes.map((h) => ({ number: h.number, line: round(h.line), green: h.green && round(h.green), greenCenter: round(h.greenCenter), tees: round(h.tees), fairways: rings(h.fairways), bunkers: rings(h.bunkers), water: rings(h.water) })) });

const env = Object.fromEntries(read('.env').split('\n').filter((l) => l.startsWith('EXPO_PUBLIC_SUPABASE_URL=')).map((l) => l.split('=')));
const maps = json('src/data/hole-maps/maps.json');
const list = (j) => (Array.isArray(j) ? j : (j.courses ?? Object.values(j)));
const states = {};
const state = (s) => (states[s] ??= list(json(`data/courses/${s}.json`)).sort((a, b) => (a.id < b.id ? -1 : 1)));
const ct = state('ct').filter((c) => c.holes.length === 18);
const named = [['ct', 'shennecossett'], ['ct', 'keney-park'], ['ct', 'gillette-ridge'], ['ct', 'wintonbury-hills'], ['ct', 'tpc-river-highlands'], ['ca', 'torrey-pines-north-course'], ['sc', 'kiawah-island-club-river-course'], ['or', 'bandon-trails']]
  .map(([s, id]) => state(s).find((c) => c.id === id)).filter(Boolean);
const chosen = [...new Map([...named, ...ct.filter((c) => maps[c.id]).slice(0, 17), ...ct.filter((c) => !maps[c.id]).slice(0, 30)].map((c) => [c.id, c])).values()].slice(0, 30);

const sizes = { marker: [], all: [] };
const out = [];
for (const [i, c] of chosen.entries()) {
  const x = {
    id: c.id, slot: state(c.state.toLowerCase()).findIndex((s) => s.id === c.id),
    course: { name: c.name, city: c.city, state: c.state, holes: c.holes.map((h) => ({ par: h.par, handicap: h.handicap })) },
  };
  if (maps[c.id]) {
    const res = await fetch(`${env.EXPO_PUBLIC_SUPABASE_URL}/storage/v1/object/public/hole-maps/${maps[c.id]}`);
    if (!res.ok) throw new Error(`${c.id}: HTTP ${res.status}`);
    const m = { ...x, map: clean(await res.json()) };
    tools.reset(100000 + i * 100);
    x.art = tools.hole2(m, tools.sig2(m), { cx: 60, cy: 60, r: 37, tilt: 0.42 });
    x.route = tools.course2(m, 60, 60, 58, 58, Object.fromEntries(['edge', 'rough', 'fair', 'line', 'green', 'water'].map((n) => [n, `@${n}@`])), { dot: 3.8 }).svg;
    // What the other five types would add to the same file, to size it.
    const p = { c: '#1F5A45', deep: '#112f24', tint: '#4d7b6a', pale: '#93ada2' };
    const ink = { edge: '#000', rough: '#000', fair: '#000', line: '#000', green: '#000', water: '#000' };
    const rest = tools.green2(m, tools.greenPick(m), p, { cx: 60, cy: 96, r: 32 }) + tools.hole2(m, tools.holeNo(m, tools.par5(m)), { cx: 60, cy: 80, w: 76, h: 70 })
      + tools.green2(m, tools.holeNo(m, tools.hardest(m)), p, { cx: 60, cy: 60, r: 32 }) + tools.course2(m, 60, 75, 70, 70, ink).svg;
    sizes.marker.push(zlib.gzipSync(x.art + x.route).length);
    sizes.all.push(zlib.gzipSync(x.art + x.route + rest).length);
  }
  out.push(x);
}
out.sort((a, b) => a.course.name.localeCompare(b.course.name));
fs.writeFileSync(new URL('src/data/preview/marker-art.json', root), JSON.stringify(out));
fs.writeFileSync(new URL('src/components/preview/marker-kit.js', root), `/* eslint-disable */
// Written by docs/brand/collectible-mocks/build-preview.mjs from the v2 mock. Don't edit; temporary.
${kit}
const FONTS={Inter:'Inter_700Bold','Playfair Display':'PlayfairDisplay_700Bold'};
// uid is never reset: on web, gradient and clip ids are shared by the whole page.
/** The coin as SVG text. \`x\` is a row of marker-art.json. */
export function markerSvg(x,rim){tier=rim;blank=false;// Each course gets the hole or the whole course, picked by its id (the lab's rule).
const struck=[...(x.id+'marker')].reduce((a,ch)=>(a*31+ch.charCodeAt(0))%9973,7)%2;
return (struck?M2:marker)(x).replace(/font-family="([^"]+)" font-weight="700"/g,(_,f)=>'font-family="'+FONTS[f]+'"')}
`);
const kb = (n) => (n / 1024).toFixed(1);
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log(`${out.length} courses, ${sizes.marker.length} with maps. Art per course, compressed: marker only ${kb(med(sizes.marker))} KB median (max ${kb(Math.max(...sizes.marker))}); all types ${kb(med(sizes.all))} KB (max ${kb(Math.max(...sizes.all))}).`);
console.log('files', kb(fs.statSync(new URL('src/data/preview/marker-art.json', root)).size), 'KB art,', kb(fs.statSync(new URL('src/components/preview/marker-kit.js', root)).size), 'KB code');
