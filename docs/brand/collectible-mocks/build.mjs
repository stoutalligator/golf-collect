// node build.mjs <picked.json> : writes lab.html with the sample courses' maps (OpenStreetMap shapes, ODbL) inside.
import fs from 'node:fs';
const here = new URL('.', import.meta.url);
const round = (v) => (Array.isArray(v) ? v.map(round) : typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v);
const data = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).map(({ id, course, map }) => ({
  id,
  course: { name: course.name, city: course.city, state: course.state, biome: course.biome, holes: course.holes.map((h) => ({ par: h.par, handicap: h.handicap })) },
  map: { holes: map.holes.map((h) => ({ number: h.number, line: round(h.line), green: h.green && round(h.green), greenCenter: round(h.greenCenter), tees: round(h.tees), fairways: round(h.fairways), bunkers: round(h.bunkers), water: round(h.water) })) },
}));
const html = fs.readFileSync(new URL('template.html', here), 'utf8').replace('__SHARED__', () => fs.readFileSync(new URL('shared.js', here), 'utf8')).replace('__DATA__', () => JSON.stringify(data));
fs.writeFileSync(new URL('lab.html', here), html);
console.log(Math.round(html.length / 1024), 'KB');
