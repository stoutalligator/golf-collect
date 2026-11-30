// Hole maps (mock, docs/plan/hole-maps.md): per-hole shapes from OpenStreetMap via OpenGolfAPI's /features endpoint.
//
//   node scripts/courses/build-hole-maps.mjs keney-park [more-course-ids…]
//
// For each course: the hole lines (tee → green, OSM golf=hole) and, per hole, the green, tees, fairways, bunkers and
// water that sit along that line. Writes src/data/hole-maps/<course-id>.json. A course only gets a file when every
// hole has a line (no partial maps). © OpenStreetMap contributors, ODbL 1.0.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'src', 'data', 'hole-maps');
const API = 'https://api.opengolfapi.org/api/v1/features';
const TYPES = ['hole_line', 'green', 'tee', 'fairway', 'bunker', 'water_hazard'];

// Our course id → OpenGolfAPI id and hole count, from each course's OpenGolfAPI source.
const courses = new Map();
for (const f of readdirSync(join(root, 'data', 'courses')).filter((x) => x.endsWith('.json') && !x.includes('excluded'))) {
  for (const c of JSON.parse(readFileSync(join(root, 'data', 'courses', f), 'utf8')).courses) {
    const og = (c.verification?.sources ?? []).map((s) => s.url?.match(/api\.opengolfapi\.org\/api\/v1\/courses\/([0-9a-f-]{36})/)?.[1]).find(Boolean);
    if (og) courses.set(c.id, { og, holes: c.holes.length });
  }
}

// All distances in yards: positions go straight to yards.
const YARDS_PER_DEG_LAT = 120888;
const YARDS_PER_DEG_LNG_EQUATOR = 121740;
/** Yards between two [lng, lat] points (small-area approximation; k = yards per degree of longitude here). */
const yards = (a, b, k) => Math.hypot((a[0] - b[0]) * k, (a[1] - b[1]) * YARDS_PER_DEG_LAT);
const segDist = (p, a, b, k) => {
  const ax = a[0] * k, ay = a[1] * YARDS_PER_DEG_LAT, bx = b[0] * k, by = b[1] * YARDS_PER_DEG_LAT, px = p[0] * k, py = p[1] * YARDS_PER_DEG_LAT;
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};
const toLine = (line, p, k) => Math.min(...line.slice(1).map((b, i) => segDist(p, line[i], b, k)));
/** Outer rings of a Polygon / MultiPolygon. */
const rings = (g) => (g.type === 'Polygon' ? [g.coordinates[0]] : g.type === 'MultiPolygon' ? g.coordinates.map((p) => p[0]) : []);
const round = (ring) => ring.map(([x, y]) => [Math.round(x * 1e6) / 1e6, Math.round(y * 1e6) / 1e6]);
const centroid = (ring) => [ring.reduce((a, p) => a + p[0], 0) / ring.length, ring.reduce((a, p) => a + p[1], 0) / ring.length];

async function fetchType(og, type) {
  const r = await fetch(`${API}?course=${og}&type=${type}`, { headers: { 'User-Agent': 'greens-keeper-course-data/1.0' } });
  if (!r.ok) throw new Error(`${type}: HTTP ${r.status}`);
  const j = await r.json();
  await new Promise((res) => setTimeout(res, 600));
  return (j.features ?? []).filter((f) => f.feature_type === type);
}

async function build(courseId) {
  const c = courses.get(courseId);
  if (!c) throw new Error('no OpenGolfAPI id for this course');
  const byType = {};
  for (const t of TYPES) byType[t] = await fetchType(c.og, t);
  const lines = new Map();
  for (const f of byType.hole_line) if (f.hole_number && f.geometry?.type === 'LineString') lines.set(f.hole_number, f.geometry.coordinates);
  const missing = Array.from({ length: c.holes }, (_, i) => i + 1).filter((n) => !lines.has(n));
  if (missing.length) return { skipped: `holes without a line: ${missing.join(', ')}` };

  const polys = (t) => byType[t].flatMap((f) => rings(f.geometry));
  const greens = polys('green'), tees = polys('tee'), fairways = polys('fairway'), bunkers = polys('bunker'), water = polys('water_hazard');
  const holes = [];
  for (let n = 1; n <= c.holes; n++) {
    const line = lines.get(n);
    const k = Math.cos((line[0][1] * Math.PI) / 180) * YARDS_PER_DEG_LNG_EQUATOR;
    const tee = line[0], end = line[line.length - 1];
    const near = (list, d) => list.filter((ring) => ring.some((p) => toLine(line, p, k) < d));
    // The green the hole line ends on (nearest centre to the line's end, within 66 yds).
    const green = greens.map((g) => ({ g, d: yards(centroid(g), end, k) })).filter((x) => x.d < 66).sort((a, b) => a.d - b.d)[0]?.g;
    holes.push({
      number: n,
      line: round(line),
      green: green ? round(green) : null,
      greenCenter: round([green ? centroid(green) : end])[0],
      tees: near(tees.filter((t) => yards(centroid(t), tee, k) < 77), 77).map(round),
      fairways: near(fairways, 27).map(round),
      bunkers: near(bunkers, 44).map(round),
      water: near(water, 33).map(round),
    });
  }
  return {
    holes,
    file: {
      _attribution: '© OpenStreetMap contributors (ODbL 1.0) via OpenGolfAPI',
      courseId,
      source: `${API}?course=${c.og}`,
      built: new Date().toISOString().slice(0, 10),
      holes,
    },
  };
}

mkdirSync(outDir, { recursive: true });
for (const id of process.argv.slice(2)) {
  try {
    const r = await build(id);
    if (r.skipped) { console.log(`– ${id}: skipped (${r.skipped})`); continue; }
    writeFileSync(join(outDir, `${id}.json`), JSON.stringify(r.file));
    const withGreen = r.holes.filter((h) => h.green).length;
    console.log(`✓ ${id}: ${r.holes.length} holes, ${withGreen} with a green outline`);
  } catch (e) {
    console.log(`✗ ${id}: ${e.message}`);
  }
}
