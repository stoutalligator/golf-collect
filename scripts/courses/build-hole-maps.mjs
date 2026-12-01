// Hole maps (docs/plan/hole-maps.md): per-hole shapes from OpenStreetMap via OpenGolfAPI's /features endpoint.
//
//   node --env-file=.env scripts/courses/build-hole-maps.mjs keney-park [more-course-ids…]   # build these
//   node --env-file=.env scripts/courses/build-hole-maps.mjs --state CT                     # every CT course
//   … --upload        also publish: Storage (hole-maps bucket), the hole_maps table and src/data/hole-maps/maps.json
//   … --refresh       re-fetch from the API instead of the cache (scripts/courses/.cache/features/)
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

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const outDir = join(root, 'scripts', 'courses', '.hole-maps');
const cacheDir = join(root, 'scripts', 'courses', '.cache', 'features');
const shippedFile = join(root, 'src', 'data', 'hole-maps', 'maps.json');
// Every course's latest result (committed), and the page listing courses without a map and why.
const statusFile = join(root, 'scripts', 'courses', 'hole-map-status.json');
const coverageDoc = join(root, 'docs', 'hole-map-coverage.md');
const API = 'https://api.opengolfapi.org/api/v1/features';
const TYPES = ['hole_line', 'green', 'tee', 'fairway', 'bunker', 'water_hazard'];
// OpenGolfAPI developer key from .env (OPENGOLFAPI_KEY), sent as a Bearer token: 10,000 requests a day instead of the
// anonymous 500. Never commit the key.
try { process.loadEnvFile(join(root, '.env')); } catch { /* no .env */ }
const HEADERS = {
  'User-Agent': 'course-research-client',
  ...(process.env.OPENGOLFAPI_KEY ? { Authorization: `Bearer ${process.env.OPENGOLFAPI_KEY}` } : {}),
};

const args = process.argv.slice(2);
const upload = args.includes('--upload');
const refresh = args.includes('--refresh');
const states = args.flatMap((a, i) => (a === '--state' ? [args[i + 1].toLowerCase()] : []));
const ids = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--state');

// Our course id → OpenGolfAPI id, hole count, tees and state, from each course's OpenGolfAPI source.
const courses = new Map();
// State files (curated + bulk), plus curated seeds for states with no state file yet (e.g. NC: Pinehurst No. 2).
const stateFiles = readdirSync(join(root, 'data', 'courses')).filter((x) => /^[a-z]{2}\.json$/.test(x)).map((f) => join(root, 'data', 'courses', f));
const seedFiles = readdirSync(join(root, 'src', 'data', 'seed'))
  .filter((x) => /^courses\.[a-z]{2}\.json$/.test(x) && !stateFiles.some((p) => p.endsWith(`${x.slice(8, 10)}.json`)))
  .map((f) => join(root, 'src', 'data', 'seed', f));
for (const file of [...stateFiles, ...seedFiles]) {
  const f = file.replace(/^.*[\\/](courses\.)?/, '');
  for (const c of JSON.parse(readFileSync(file, 'utf8')).courses) {
    const og = (c.verification?.sources ?? []).map((s) => s.url?.match(/api\.opengolfapi\.org\/api\/v1\/courses\/([0-9a-f-]{36})/)?.[1]).find(Boolean);
    courses.set(c.id, { og, name: c.name, holes: c.holes.length, tees: c.tees, state: f.slice(0, 2) });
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
const sleep = (ms) => new Promise((res) => setTimeout(res, ms));

/** One feature type for a course: from the cache, else the API (one request at a time, backing off on 429/5xx). */
async function fetchType(og, type) {
  const file = join(cacheDir, `${og}.${type}.json`);
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch(`${API}?course=${og}&type=${type}`, { headers: HEADERS, signal: AbortSignal.timeout(45000) });
    } catch (e) {
      // Timeouts and dropped connections: wait and try again.
      if (attempt < 6) { await sleep(Math.min(60000, 3000 * 2 ** attempt)); continue; }
      throw new Error(`${type}: ${e.message}`);
    }
    if ((r.status === 429 || r.status >= 500) && attempt < 6) { await sleep(Math.min(60000, 3000 * 2 ** attempt)); continue; }
    if (!r.ok) throw new Error(`${type}: HTTP ${r.status}`);
    const features = ((await r.json()).features ?? []).filter((f) => f.feature_type === type);
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(file, JSON.stringify(features));
    await sleep(600);
    return features;
  }
}

async function build(courseId) {
  const c = courses.get(courseId);
  if (!c) return { skipped: 'not in our course data' };
  if (!c.og) return { skipped: 'no OpenGolfAPI record (card-only course)' };
  // Hole lines first: most courses have none, and then the other five requests aren't needed.
  const lineFeatures = await fetchType(c.og, 'hole_line');
  const lines = new Map();
  for (const f of lineFeatures) if (f.hole_number && f.geometry?.type === 'LineString') lines.set(f.hole_number, f.geometry.coordinates);
  const missing = Array.from({ length: c.holes }, (_, i) => i + 1).filter((n) => !lines.has(n));
  if (missing.length === c.holes) return { skipped: 'no hole lines in OpenStreetMap' };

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

  if (missing.length) return { skipped: `holes without a line: ${missing.join(', ')}`, hint };
  if (off.length) return { skipped: `hole lines don't match the scorecard (${off.join('; ')})`, hint };

  const byType = { hole_line: lineFeatures };
  for (const t of TYPES.slice(1)) byType[t] = await fetchType(c.og, t);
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
/** Saved after every change, so an interrupted run keeps what it published. */
const saveShipped = () => writeFileSync(shippedFile, JSON.stringify(Object.fromEntries(Object.entries(shipped).sort()), null, 2) + '\n');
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
  saveShipped();
}

async function unpublish(id) {
  if (!shipped[id]) return false;
  await must(db.from('hole_maps').delete().eq('course_id', id), `hole_maps delete ${id}`);
  const files = (await must(db.storage.from('hole-maps').list(id), `list ${id}`)).map((f) => `${id}/${f.name}`);
  if (files.length) await must(db.storage.from('hole-maps').remove(files), `remove ${id}`);
  delete shipped[id];
  saveShipped();
  return true;
}

// Course results (scripts/courses/hole-map-status.json) and the coverage page built from them. Recorded on --upload
// runs only, so the files always describe what's published.
const status = existsSync(statusFile) ? JSON.parse(readFileSync(statusFile, 'utf8')) : {};
const STATE_NAMES = { ct: 'Connecticut', ma: 'Massachusetts', me: 'Maine', nh: 'New Hampshire', ny: 'New York', ri: 'Rhode Island', vt: 'Vermont', nc: 'North Carolina', nj: 'New Jersey', pa: 'Pennsylvania', de: 'Delaware', md: 'Maryland', dc: 'District of Columbia' };
const REASONS = [
  ['no hole lines in OpenStreetMap', 'No hole lines in OpenStreetMap', 'Nobody has mapped the holes (tee → green lines) yet. Fix: map them in OpenStreetMap.'],
  ['some holes missing', 'Some holes missing', 'Some holes have no line in OpenStreetMap, and we only show complete maps. Fix: add the missing holes in OpenStreetMap.'],
  ['lines disagree with the card', 'Hole lines disagree with the scorecard', "At least one hole line is under 0.65× or over 1.5× the card's yardage for that hole, so the map could show the wrong hole. Either OpenStreetMap numbers the holes differently or our card is wrong: check against the course (line length vs card yardage below)."],
];
function record(id, result) {
  const c = courses.get(id);
  status[id] = { name: c?.name ?? id, state: c?.state ?? '?', ...result, checked: new Date().toISOString().slice(0, 10) };
}
function writeCoverage() {
  writeFileSync(statusFile, JSON.stringify(Object.fromEntries(Object.entries(status).sort()), null, 1) + '\n');
  const byState = {};
  for (const [id, s] of Object.entries(status)) (byState[s.state] ??= []).push({ id, ...s });
  const known = (x) => REASONS.some(([k]) => k === x.reason);
  const out = [
    '# Hole map coverage',
    '',
    "Generated by `scripts/courses/build-hole-maps.mjs --upload` (don't edit by hand; re-run the build). Which courses have a hole map, and why the rest don't. How maps work: [plan/hole-maps.md](plan/hole-maps.md).",
    '',
    '| State | Checked | With a map | No hole lines | Some holes missing | Disagree with card | Other |',
    '|---|---|---|---|---|---|---|',
  ];
  const states = Object.keys(byState).sort();
  for (const st of states) {
    const list = byState[st];
    const n = (k) => list.filter((x) => x.reason === k).length;
    out.push(`| ${STATE_NAMES[st] ?? st.toUpperCase()} | ${list.length} | ${list.filter((x) => x.map).length} | ${n(REASONS[0][0])} | ${n(REASONS[1][0])} | ${n(REASONS[2][0])} | ${list.filter((x) => !x.map && !known(x)).length} |`);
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
const tally = { built: 0, skipped: {}, unpublished: 0, failed: 0 };
for (const [i, id] of todo.entries()) {
  try {
    const r = await build(id);
    if (r.skipped) {
      const kind = r.skipped.startsWith('holes without') ? 'some holes missing' : r.skipped.startsWith("hole lines don't") ? 'lines disagree with the card' : r.skipped;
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
    if (upload) record(id, { map: true });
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
