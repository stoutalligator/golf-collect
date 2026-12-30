// Hole maps (docs/plan/hole-maps.md): per-hole shapes read straight from OpenStreetMap (Overpass API, lib-osm.mjs),
// no go-between, so an edit in OpenStreetMap is in the next build.
//
//   node --env-file=.env scripts/courses/build-hole-maps.mjs keney-park [more-course-ids…]   # build these
//   node --env-file=.env scripts/courses/build-hole-maps.mjs --state CT                     # every CT course
//   … --upload        also publish: Storage (hole-maps bucket), the hole_maps table and src/data/hole-maps/maps.json
//   … --refresh       re-fetch from OpenStreetMap instead of the cache (scripts/courses/.cache/osm/)
//
// For each course: the hole lines (tee → green, OSM golf=hole) and, per hole, the green, tees, fairways, bunkers and
// water along that line. A course gets a map only when every hole has a line (no partial maps) and every line's
// length agrees with the scorecard (OSM hole numbers that don't match the card would show the wrong hole). Built maps
// go to scripts/courses/.hole-maps/<course-id>.json (not committed). With --upload, a published course whose map no
// longer passes is unpublished. © OpenStreetMap contributors, ODbL 1.0.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { linesByHole, ownCourseLines } from './lib-osm.mjs';
import { chunkState, localCourseFeatures } from './lib-local-osm.mjs';
import { EXTRACT_NAMES, extractFor } from './extracts.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
// OpenStreetMap extracts (Geofabrik) on disk, one per state (extracts.mjs): no Overpass requests, so no server-capacity limits.
// Confirmed corrections to OpenStreetMap's hole numbers (scripts/courses/map-adjustments.json): a course whose nines
// are numbered the other way round from its scorecard gets its hole lines renumbered before the check.
const adjustments = JSON.parse(readFileSync(join(root, 'scripts', 'courses', 'map-adjustments.json'), 'utf8'));
const outDir = join(root, 'scripts', 'courses', '.hole-maps');
const cacheDir = join(root, 'scripts', 'courses', '.cache', 'osm');
const shippedFile = join(root, 'src', 'data', 'hole-maps', 'maps.json');
// Every course's latest result (committed), and the page listing courses without a map and why.
const statusFile = join(root, 'scripts', 'courses', 'hole-map-status.json');
const coverageDoc = join(root, 'docs', 'hole-map-coverage.md');
try { process.loadEnvFile(join(root, '.env')); } catch { /* no .env */ }

const args = process.argv.slice(2);
const upload = args.includes('--upload');
const refresh = args.includes('--refresh');
const states = args.flatMap((a, i) => (a === '--state' ? [args[i + 1].toLowerCase()] : []));
const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--state');

// Our course id → name, location, hole count, tees and state.
const courses = new Map();
// State files (curated + bulk), plus curated seeds for states with no state file yet (e.g. NC: Pinehurst No. 2).
const stateFiles = readdirSync(join(root, 'data', 'courses')).filter((x) => /^[a-z]{2}\.json$/.test(x)).map((f) => join(root, 'data', 'courses', f));
const seedFiles = readdirSync(join(root, 'src', 'data', 'seed'))
  .filter((x) => /^courses\.[a-z]{2}\.json$/.test(x) && !stateFiles.some((p) => p.endsWith(`${x.slice(8, 10)}.json`)))
  .map((f) => join(root, 'src', 'data', 'seed', f));
for (const file of [...stateFiles, ...seedFiles]) {
  const f = file.replace(/^.*[\\/](courses\.)?/, '');
  for (const c of JSON.parse(readFileSync(file, 'utf8')).courses) {
    courses.set(c.id, { name: c.name, location: c.location, holes: c.holes.length, tees: c.tees, state: f.slice(0, 2) });
  }
}
const todo = [...new Set([...ids, ...[...courses].filter(([, c]) => states.includes(c.state)).map(([id]) => id)])];
if (!todo.length) {
  console.error('Usage: node --env-file=.env scripts/courses/build-hole-maps.mjs <course-id…> | --state CT [--upload] [--refresh]');
  process.exit(1);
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

async function build(courseId) {
  const c = courses.get(courseId);
  if (!c) return { skipped: 'not in our course data' };
  if (!c.location) return { skipped: 'no location in our course data' };
  const pbf = extractFor(c.state);
  if (!EXTRACT_NAMES[c.state] || !existsSync(pbf)) return { skipped: `no OpenStreetMap extract for ${String(c.state).toUpperCase()} (download it to scripts/courses/.cache/osm-extract)` };
  // The course's own outline is needed: without one we can't tell its holes from a neighbour's, so no map.
  const found = localCourseFeatures({ id: courseId, name: c.name, location: c.location }, { pbf, cacheDir, refresh });
  if (!found) return { skipped: 'no course outline in OpenStreetMap' };
  if (!found.features.some((f) => f.type === 'hole_line') && !found.outside?.length) return { skipped: 'no hole lines in OpenStreetMap' };
  if (adjustments[courseId]?.ninesSwapped) {
    const other = (n) => (n <= 9 ? n + 9 : n - 9);
    found.features = found.features.map((f) => (f.type === 'hole_line' ? { ...f, hole_number: other(f.hole_number) } : f));
  }
  // Courses sharing an outline: the lines' own names can say which are ours.
  found.features = ownCourseLines(found.features, c.name);
  const { lines: lineFeatures, duplicated } = linesByHole(found.features);
  const lines = new Map([...lineFeatures].map(([n, f]) => [n, f.geometry.coordinates]));
  // A site with several courses or nines can have two lines for the same hole number: we can't tell which is ours.
  if (duplicated.length) return { skipped: `holes with more than one line: ${duplicated.join(', ')}` };
  // Stray hole lines (lib-local-osm): outside every golf outline, numbered for a hole this course has no line for, and as
  // long as that hole's card (within 15%). They only fill those holes; the checks below still apply to every hole.
  const lenOf = (coords) => { const k = Math.cos((coords[0][1] * Math.PI) / 180) * YARDS_PER_DEG_LNG_EQUATOR; return coords.slice(1).reduce((a, p, i) => a + yards(coords[i], p, k), 0); };
  const strayFilled = [];
  for (let n = 1; n <= c.holes; n++) {
    if (lines.has(n)) continue;
    const cd = Math.max(0, ...c.tees.map((t) => t.yardages?.[n - 1] ?? 0));
    const best = (found.strays ?? []).filter((s) => s.hole_number === n).map((s) => ({ ...s, L: lenOf(s.coords) })).filter((s) => !cd || Math.abs(s.L - cd) / cd <= 0.15).sort((a, b) => a.distYd - b.distYd)[0];
    if (best) { lines.set(n, best.coords); strayFilled.push(n); }
  }
  const missing = Array.from({ length: c.holes }, (_, i) => i + 1).filter((n) => !lines.has(n));
  const outsideLine = (n) => found.outside?.some((o) => o.hole_number === n);
  if (missing.length === c.holes && !missing.every(outsideLine)) return { skipped: 'no hole lines in OpenStreetMap' };

  // Each hole line against the scorecard: within 0.65–1.5× the longest yardage on the card for that hole (wide, since a
  // card may only list forward tees and lines run tee → green centre).
  const length = new Map([...lines].map(([n, line]) => {
    const k = Math.cos((line[0][1] * Math.PI) / 180) * YARDS_PER_DEG_LNG_EQUATOR;
    return [n, line.slice(1).reduce((a, p, i) => a + yards(line[i], p, k), 0)];
  }));
  const cardYards = (n) => Math.max(0, ...c.tees.map((t) => t.yardages?.[n - 1] ?? 0));
  const fits = (len, card) => !card || (len >= card * 0.65 && len <= card * 1.5);
  const off = [...length].filter(([n, len]) => !fits(len, cardYards(n))).map(([n, len]) => `#${n} ${Math.round(len)} vs ${cardYards(n)}`);
  // A common mapping mistake: the nines numbered the other way round (OpenStreetMap's 1 is the card's 10). Say so when
  // every line fits the card nine holes away but not as numbered, so whoever fixes it renumbers instead of redrawing.
  const other = (n) => (n <= 9 ? n + 9 : n - 9);
  const swapped = c.holes === 18 && off.length > 0 && length.size >= 4 && [...length].every(([n, len]) => fits(len, cardYards(other(n))));
  // Which side is wrong needs a check: usually OpenStreetMap, but on a course built from two named nines our card may
  // list them in the other order.
  const hint = swapped
    ? "Nines swapped: every hole line fits the card's hole nine numbers away (OpenStreetMap's 1 is our 10). Check the course's official card: if it agrees with ours, swap the refs in OpenStreetMap (1↔10 … 9↔18); if not, our card needs fixing (report it)."
    : undefined;

  if (missing.length) {
    // Hole lines drawn just outside the course outline (lib-local-osm drops them): say so, with how far out, rather than "missing".
    const beyond = missing.map((n) => found.outside?.find((o) => o.hole_number === n));
    if (beyond.every(Boolean)) {
      const detail = beyond.map((o) => `${o.hole_number} (${o.distYd} yd out)`).join(', ');
      return { skipped: `hole lines just outside the course outline: ${detail}`, hint };
    }
    return { skipped: `holes without a line: ${missing.join(', ')}`, hint };
  }
  if (off.length) return { skipped: `hole lines don't match the scorecard (${off.join('; ')})`, hint };

  const polys = (t) => found.features.filter((f) => f.type === t).flatMap((f) => rings(f.geometry));
  const greens = polys('green'), tees = polys('tee'), fairways = polys('fairway'), bunkers = polys('bunker'), water = polys('water_hazard');
  const holes = [];
  for (let n = 1; n <= c.holes; n++) {
    const line = lines.get(n);
    const k = Math.cos((line[0][1] * Math.PI) / 180) * YARDS_PER_DEG_LNG_EQUATOR;
    const tee = line[0], end = line[line.length - 1];
    const near = (list, d) => list.filter((ring) => ring.some((p) => toLine(line, p, k) < d));
    // A stray-filled hole may also use the shapes just outside the outline beside its stray line (see the stray fill above).
    const extra = (t) => (strayFilled.includes(n) ? (found.strayShapes ?? []).filter((f) => f.type === t).flatMap((f) => rings(f.geometry)) : []);
    const greensH = [...greens, ...extra('green')], teesH = [...tees, ...extra('tee')], fairwaysH = [...fairways, ...extra('fairway')];
    const bunkersH = [...bunkers, ...extra('bunker')], waterH = [...water, ...extra('water_hazard')];
    // The green the hole line ends on (nearest centre to the line's end, within 66 yds).
    const green = greensH.map((g) => ({ g, d: yards(centroid(g), end, k) })).filter((x) => x.d < 66).sort((a, b) => a.d - b.d)[0]?.g;
    holes.push({
      number: n,
      line: round(line),
      green: green ? round(green) : null,
      greenCenter: round([green ? centroid(green) : end])[0],
      tees: near(teesH.filter((t) => yards(centroid(t), tee, k) < 77), 77).map(round),
      fairways: near(fairwaysH, 27).map(round),
      bunkers: near(bunkersH, 44).map(round),
      water: near(waterH, 33).map(round),
    });
  }
  // A hole with a line but no green shape has nothing to show at its end; see the half-the-holes rule below.
  const noGreen = holes.filter((h) => !h.green).map((h) => h.number);
  // At least half the holes need a green outline; a map with more holes lacking one is skipped.
  if (noGreen.length * 2 > holes.length) return { skipped: `holes without a green outline: ${noGreen.length} of ${holes.length} (${noGreen.join(', ')})`, hint };
  return {
    holes,
    strays: strayFilled,
    file: {
      _attribution: '© OpenStreetMap contributors (ODbL 1.0)',
      courseId,
      source: 'https://www.openstreetmap.org (Overpass API)',
      holes,
    },
  };
}

// Publishing (service role): Storage + hole_maps table + the list shipped with the app.
let db;
if (upload) {
  const { createClient } = await import('@supabase/supabase-js');
  if (!process.env.EXPO_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('--upload needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (run with --env-file=.env).');
    process.exit(1);
  }
  db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}
const shipped = existsSync(shippedFile) ? JSON.parse(readFileSync(shippedFile, 'utf8')) : {};
// Several builds can run at once (one per group of states) on different courses, so a save re-reads the file and
// applies only this run's changes instead of writing back its own copy.
const changedShipped = new Map();
/** Saved after every change, so an interrupted run keeps what it published. */
const saveShipped = () => {
  const latest = existsSync(shippedFile) ? JSON.parse(readFileSync(shippedFile, 'utf8')) : {};
  for (const [id, path] of changedShipped) { if (path) latest[id] = path; else delete latest[id]; }
  Object.assign(shipped, latest);
  writeFileSync(shippedFile, JSON.stringify(Object.fromEntries(Object.entries(latest).sort()), null, 2) + '\n');
};
const must = async (p, what) => { const { data, error } = await p; if (error) throw new Error(`${what}: ${error.message}`); return data; };

async function publish(id, json, holes) {
  const hash = createHash('sha256').update(json).digest('hex').slice(0, 12);
  const path = `${id}/${hash}.json`;
  if (shipped[id] !== path) {
    await must(db.storage.from('hole-maps').upload(path, json, { contentType: 'application/json', upsert: true, cacheControl: '31536000' }), `upload ${path}`);
  }
  await must(db.from('hole_maps').upsert({ course_id: id, path, holes, bytes: Buffer.byteLength(json), built_on: new Date().toISOString().slice(0, 10), updated_at: new Date().toISOString() }), `hole_maps ${id}`);
  // Older versions of this course's map.
  const old = (await must(db.storage.from('hole-maps').list(id), `list ${id}`)).map((f) => `${id}/${f.name}`).filter((p) => p !== path);
  if (old.length) await must(db.storage.from('hole-maps').remove(old), `remove old ${id}`);
  shipped[id] = path;
  changedShipped.set(id, path);
  saveShipped();
}

async function unpublish(id) {
  if (!shipped[id]) return false;
  await must(db.from('hole_maps').delete().eq('course_id', id), `hole_maps delete ${id}`);
  const files = (await must(db.storage.from('hole-maps').list(id), `list ${id}`)).map((f) => `${id}/${f.name}`);
  if (files.length) await must(db.storage.from('hole-maps').remove(files), `remove ${id}`);
  delete shipped[id];
  changedShipped.set(id, null);
  saveShipped();
  return true;
}

// Course results (scripts/courses/hole-map-status.json) and the coverage page built from them. Recorded on --upload
// runs only, so the files always describe what's published.
const status = existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, 'utf8')) : {};
const STATE_NAMES = { ct: 'Connecticut', ma: 'Massachusetts', me: 'Maine', nh: 'New Hampshire', ny: 'New York', ri: 'Rhode Island', vt: 'Vermont', nc: 'North Carolina', nj: 'New Jersey', pa: 'Pennsylvania', de: 'Delaware', md: 'Maryland', dc: 'District of Columbia' };
const REASONS = [
  ['no hole lines in OpenStreetMap', 'No hole lines in OpenStreetMap', 'Nobody has mapped the holes (tee → green lines) yet. Fix: map them in OpenStreetMap.'],
  ['no course outline', 'No course outline in OpenStreetMap', "The course isn't drawn as a golf course area in OpenStreetMap, so its hole lines can't be told apart from a neighbour's. Fix: draw its outline (leisure=golf_course) in OpenStreetMap."],
  ['some holes missing', 'Some holes missing', 'Some holes have no line in OpenStreetMap, and we only show complete maps. Fix: add the missing holes in OpenStreetMap.'],
  ['lines just outside the course outline', 'Hole lines just outside the course outline', "OpenStreetMap draws these holes, but just outside the course's outline (leisure=golf_course), so we leave them out. Fix: extend the course outline in OpenStreetMap to cover the holes, if the outline is incomplete."],
  ['lines disagree with the card', 'Hole lines disagree with the scorecard', "At least one hole line is under 0.65× or over 1.5× the card's yardage for that hole, so the map could show the wrong hole. Either OpenStreetMap numbers the holes differently or our card is wrong: check against the course (line length vs card yardage below)."],
  ['holes without a green outline', 'Most holes without a green outline', 'More than half the holes have a line but no green shape at the end of it in OpenStreetMap. Fix: draw the greens in OpenStreetMap.'],
  ['more than one line per hole', 'More than one line for a hole', 'OpenStreetMap has two or more lines for the same hole number around this course (a site with several courses or nines), so we cannot tell which are ours. Fix: tell the courses apart in OpenStreetMap, e.g. a separate golf course outline for each, or distinct hole numbers.'],
];
const changedStatus = new Set();
function record(id, result) {
  const c = courses.get(id);
  status[id] = { name: c?.name ?? id, state: c?.state ?? '?', ...result, checked: new Date().toISOString().slice(0, 10) };
  changedStatus.add(id);
}
function writeCoverage() {
  // Keep other runs' courses: take the file as it is now, then put back this run's own results.
  const latest = existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, 'utf8')) : {};
  const mine = Object.fromEntries([...changedStatus].map((id) => [id, status[id]]));
  Object.assign(status, latest, mine);
  writeFileSync(statusFile, JSON.stringify(Object.fromEntries(Object.entries(status).sort()), null, 1) + '\n');
  const byState = {};
  for (const [id, s] of Object.entries(status)) (byState[s.state] ??= []).push({ id, ...s });
  const known = (x) => REASONS.some(([k]) => k === x.reason);
  const out = [
    '# Hole map coverage',
    '',
    "Generated by `scripts/courses/build-hole-maps.mjs --upload` (don't edit by hand; re-run the build). Which courses have a hole map, and why the rest don't. How maps work: [plan/hole-maps.md](plan/hole-maps.md).",
    '',
    '| State | Checked | With a map | No hole lines | Some holes missing | Disagree with card | Two lines per hole | Other |',
    '|---|---|---|---|---|---|---|---|',
  ];
  const states = Object.keys(byState).sort();
  for (const st of states) {
    const list = byState[st];
    const n = (k) => list.filter((x) => x.reason === k).length;
    out.push(`| ${STATE_NAMES[st] ?? st.toUpperCase()} | ${list.length} | ${list.filter((x) => x.map).length} | ${n(REASONS[0][0])} | ${n(REASONS[1][0])} | ${n(REASONS[2][0])} | ${n(REASONS[3][0])} | ${list.filter((x) => !x.map && !known(x)).length} |`);
  }
  for (const st of states) {
    const list = byState[st].sort((a, b) => a.name.localeCompare(b.name));
    out.push('', `## ${STATE_NAMES[st] ?? st.toUpperCase()}`);
    for (const [k, title, why] of REASONS) {
      const group = list.filter((x) => x.reason === k);
      if (!group.length) continue;
      out.push('', `### ${title} (${group.length})`, '', why, '');
      // The detail after "(" or ":" in the build's message: missing hole numbers, or line vs card yardages.
      for (const x of group) out.push(k === REASONS[0][0] ? `- ${x.name}` : `- ${x.name}: ${x.detail.replace(/^[^(:]*[(:]\s*/, '').replace(/\)$/, '')}${x.hint ? `. ${x.hint}` : ''}`);
    }
    const other = list.filter((x) => !x.map && !known(x));
    if (other.length) {
      out.push('', `### Other (${other.length})`, '');
      for (const x of other) out.push(`- ${x.name}: ${x.detail}`);
    }
    const mapped = list.filter((x) => x.map);
    if (mapped.length) out.push('', `### With a map (${mapped.length})`, '', mapped.map((x) => x.name).join(' · '));
  }
  writeFileSync(coverageDoc, out.join('\n') + '\n');
}

mkdirSync(outDir, { recursive: true });
// One pass over each state's extract cuts every course's features (chunk-osm.py); the per-course build then reads its
// own small file. A state with no extract on disk falls through to the per-course path, which says so.
for (const st of new Set(todo.map((id) => courses.get(id)?.state).filter(Boolean))) {
  const pbf = extractFor(st);
  if (!EXTRACT_NAMES[st.toLowerCase()] || !existsSync(pbf)) continue;
  const list = todo.filter((id) => courses.get(id)?.state === st).map((id) => ({ id, location: courses.get(id).location }));
  const cut = chunkState(list, { pbf, cacheDir, refresh });
  if (cut) console.log(`${st.toUpperCase()}: cut ${cut} courses from the extract in one pass`);
}
const tally = { built: 0, skipped: {}, unpublished: 0, failed: 0 };
for (const [i, id] of todo.entries()) {
  try {
    const r = await build(id);
    if (r.skipped) {
      const kind = r.skipped.startsWith('holes without a green') ? 'holes without a green outline' : r.skipped.startsWith('holes without') ? 'some holes missing' : r.skipped.startsWith("hole lines don't") ? 'lines disagree with the card' : r.skipped.startsWith('holes with more than one line') ? 'more than one line per hole' : r.skipped.startsWith('hole lines just outside') ? 'lines just outside the course outline' : r.skipped.startsWith('holes without a green') ? 'holes without a green outline' : r.skipped;
      tally.skipped[kind] = (tally.skipped[kind] ?? 0) + 1;
      record(id, { reason: kind, detail: r.skipped, ...(r.hint ? { hint: r.hint } : {}) });
      if (upload && (await unpublish(id))) { tally.unpublished++; console.log(`– ${id}: unpublished (${r.skipped})`); }
      else if (ids.includes(id) || kind === 'lines disagree with the card') console.log(`– ${id}: skipped (${r.skipped})`);
      if (r.hint) console.log(`  ${id}: ${r.hint}`);
      continue;
    }
    const json = JSON.stringify(r.file);
    writeFileSync(join(outDir, `${id}.json`), json);
    if (upload) await publish(id, json, r.holes.length);
    tally.built++;
    if (upload) record(id, { map: true, ...(r.strays?.length ? { strays: r.strays } : {}) });
    console.log(`✓ ${id}: ${r.holes.length} holes, ${r.holes.filter((h) => h.green).length} with a green outline, ${(json.length / 1024).toFixed(0)} KB${upload ? ' · published' : ''}`);
  } catch (e) {
    tally.failed++;
    console.log(`✗ ${id}: ${e.message}`);
  }
  if ((i + 1) % 25 === 0) {
    console.log(`  … ${i + 1}/${todo.length}`);
    if (upload) writeCoverage();
  }
}
if (upload) {
  writeCoverage();
  // The same status, published for the team's coverage page (tools/art-upload, "Hole maps" tab). Public facts only:
  // course names, whether they have a map, and why not.
  await must(db.storage.from('hole-maps').upload('_status.json', JSON.stringify(status), { contentType: 'application/json', upsert: true, cacheControl: '300' }), 'upload _status.json');
}
console.log(`\nMaps: ${tally.built} built of ${todo.length}${upload ? ` (published; ${Object.keys(shipped).length} courses have maps)` : ''}. Skipped: ${Object.entries(tally.skipped).map(([k, n]) => `${n} ${k}`).join(' · ') || 'none'}.${tally.unpublished ? ` Unpublished: ${tally.unpublished}.` : ''}${tally.failed ? ` Failed: ${tally.failed}.` : ''}`);
