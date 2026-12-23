// node build-v2.mjs <picked.json> : writes lab-v2.html. Adds four real courses with no map (a very long name, a nine-hole course, two plain names)
// and, for every course, a colour slot (its place within its state) and a coarse dot grid of all the courses in its state.
import fs from 'node:fs';
const here = new URL('.', import.meta.url);
const round = (v) => (Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v);
const cache = {};
const state = (s) => (cache[s] ??= [].concat(...[JSON.parse(fs.readFileSync(new URL(`../../../data/courses/${s.toLowerCase()}.json`, here), 'utf8'))].map((j) => (Array.isArray(j) ? j : j.courses ?? Object.values(j)))).sort((a, b) => (a.id < b.id ? -1 : 1)));
/* every course in the state, snapped to a hex grid about 15 cells across; 0..100 box, plus where this course sits */
function dots(course) {
  const all = state(course.state).map((c) => c.location), k = Math.cos((course.location.lat * Math.PI) / 180);
  const xy = (l) => [l.lng * k, -l.lat];
  const P = all.map(xy), lo = [0, 1].map((i) => Math.min(...P.map((p) => p[i]))), hi = [0, 1].map((i) => Math.max(...P.map((p) => p[i])));
  const size = Math.max(hi[0] - lo[0], hi[1] - lo[1]), off = [0, 1].map((i) => (100 - ((hi[i] - lo[i]) / size) * 100) / 2);
  const n = (p) => [0, 1].map((i) => ((p[i] - lo[i]) / size) * 100 + off[i]);
  const G = 6.6, cells = new Map();
  for (const p of P.map(n)) { const r = Math.round(p[1] / (G * 0.87)), o = r % 2 ? G / 2 : 0, c = Math.round((p[0] - o) / G); cells.set(r + ',' + c, [Math.round((c * G + o) * 10) / 10, Math.round(r * G * 0.87 * 10) / 10]); }
  return { dots: [...cells.values()], at: n(xy(course.location)).map((v) => Math.round(v * 10) / 10) };
}
/* the source lists some shapes twice, wound opposite ways, which would cancel out when joined in one path: wind all one way, drop repeats */
const area = (s) => s.reduce((a, p, i) => { const q = s[(i + 1) % s.length]; return a + (p[0] - s[0][0]) * (q[1] - s[0][1]) - (q[0] - s[0][0]) * (p[1] - s[0][1]); }, 0);
const rings = (list) => [...new Map(round(list).map((s) => (area(s) < 0 ? [...s].reverse() : s)).map((s) => [s.map(String).sort()[0] + s.length + Math.round(area(s) * 1e9), s])).values()];
const slim = (id, c, map) => ({
  id, slot: state(c.state).findIndex((s) => s.id === id), ...dots(c),
  course: { name: c.name, city: c.city, state: c.state, region: c.region, architect: c.architect, year: c.yearOpened, lat: c.location.lat, lng: c.location.lng, holes: c.holes.map((h) => ({ par: h.par, handicap: h.handicap })) },
  map: map && { holes: map.holes.map((h) => ({ number: h.number, line: round(h.line), green: h.green && round(h.green), greenCenter: round(h.greenCenter), tees: round(h.tees), fairways: rings(h.fairways), bunkers: rings(h.bunkers), water: rings(h.water) })) },
});
const data = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).map(({ id, course, map }) => slim(id, course, map));
for (const [s, pick] of [['FL', (c) => c.name.startsWith('Longboat Key Club Harbourside White Egret')], ['MI', (c) => c.holes.length === 9 && /Lake/.test(c.name)], ['CA', (c) => /^Hemet Golf/.test(c.name)], ['TX', (c) => /Eagle/.test(c.name) && c.holes.length === 18]]) {
  const c = state(s).find(pick); if (c) data.push(slim(c.id, c, null)); else console.log('no pick in', s);
}
const read = (f) => fs.readFileSync(new URL(f, here), 'utf8');
const html = read('template-v2.html').replace('__SHARED__', () => read('shared.js').split('/* coin:')[0] + read('shared-v2.js')).replace('__DATA__', () => JSON.stringify(data));
fs.writeFileSync(new URL('lab-v2.html', here), html);
console.log(Math.round(html.length / 1024), 'KB', data.map((d) => `${d.course.name} (${d.slot})`).join(', '));
