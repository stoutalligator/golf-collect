// Finds duplicate courses across every state file (dedupe.mjs) and, with --apply, removes the extra copies.
//
//   node --env-file=.env scripts/courses/dedupe-courses.mjs            # dry run: what would go, and database use
//   node --env-file=.env scripts/courses/dedupe-courses.mjs --apply    # do it
//
// For each group the kept entry is the best-verified (dedupe.mjs). A copy that anyone uses (rounds, wishlists, events,
// saved cards, a home course, course art or reports) is never deleted: if only one copy is used, that one is kept; if
// several are, the group is left for a person. When the extra copy has a hole map and the kept one doesn't, the kept
// one's map is built first, and if that fails the copy with the map is kept instead, so no map is lost.
// Removed copies leave the state file (and go in <st>.excluded.json as "duplicate of …"), the database, Storage and
// src/data/hole-maps/maps.json. Don't run while the nightly job is building maps (it rewrites maps.json); --apply checks.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { findDuplicates } from './dedupe.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const apply = process.argv.includes('--apply');
try { process.loadEnvFile(join(root, '.env')); } catch { /* run with --env-file */ }
const dataDir = join(root, 'data', 'courses');
const mapsFile = join(root, 'src', 'data', 'hole-maps', 'maps.json');
const statusFile = join(root, 'scripts', 'courses', 'hole-map-status.json');
const readJson = (f) => JSON.parse(readFileSync(f, 'utf8'));
const writeJson = (f, v, space = 2) => writeFileSync(f, JSON.stringify(v, null, space) + '\n');

const files = readdirSync(dataDir).filter((f) => /^[a-z]{2}\.json$/.test(f));
const byState = Object.fromEntries(files.map((f) => [f.slice(0, 2), readJson(join(dataDir, f))]));
const all = Object.values(byState).flatMap((s) => s.courses);
const byId = new Map(all.map((c) => [c.id, c]));
let maps = readJson(mapsFile);

const { createClient } = await import('@supabase/supabase-js');
const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// What in the database points at a course.
const USE = [['rounds', 'course_id'], ['wishlist', 'course_id'], ['event_rounds', 'course_id'], ['course_cards', 'course_id'], ['profiles', 'home_course_id'], ['course_art', 'course_id'], ['course_reports', 'course_id']];
async function usage(ids) {
  const used = new Map();
  for (const [table, col] of USE) {
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await db.from(table).select(col).in(col, ids.slice(i, i + 100)).limit(1000);
      if (error) throw new Error(`${table}: ${error.message}`);
      for (const r of data) used.set(r[col], [...(used.get(r[col]) ?? []), table]);
    }
  }
  return used;
}
const inDb = new Set();
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('courses').select('id').range(from, from + 999);
  if (error) throw error;
  data.forEach((r) => inDb.add(r.id));
  if (data.length < 1000) break;
}

const { groups, unclear } = findDuplicates(all, { hasMap: (id) => !!maps[id] });
const members = groups.flatMap((g) => [g.keep, ...g.drop.map((d) => d.id)]);
const used = await usage(members.filter((id) => inDb.has(id)));
const label = (id) => id.split(",").map((i) => (byId.has(i) ? `${byId.get(i).name} [${i}]` : i)).join(" + ");

const plan = [], review = [];
for (const g of groups) {
  const ids = [g.keep, ...g.drop.map((d) => d.id)];
  const inUse = ids.filter((id) => used.has(id));
  if (inUse.length > 1) { review.push({ ids, why: `several copies are in use (${inUse.map((id) => `${id}: ${[...new Set(used.get(id))].join('+')}`).join('; ')})` }); continue; }
  const keep = inUse.length === 1 ? inUse[0] : g.keep;
  plan.push({ keep, drop: ids.filter((id) => id !== keep), reason: Object.fromEntries(g.drop.map((d) => [d.id, d.reason])) });
}

console.log(`${groups.length} duplicate groups → ${plan.length} to clean (${plan.reduce((n, p) => n + p.drop.length, 0)} copies), ${review.length} need a look, ${unclear.length} unclear pairs`);
for (const p of plan) console.log(`  keep ${label(p.keep)}\n     drop ${p.drop.map((id) => `${label(id)}${maps[id] ? ' (has map)' : ''}${inDb.has(id) ? '' : ' (not in database)'}`).join('\n          ')}`);
for (const r of review) console.log(`  REVIEW ${r.ids.map(label).join(' | ')}\n     ${r.why}`);
for (const u of unclear) console.log(`  UNCLEAR ${label(u.a)} ~ ${label(u.b)}: ${u.why}`);
if (!apply) { console.log('\nDry run. Re-run with --apply to remove the copies.'); process.exit(0); }

// ── apply ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const running = spawnSync('powershell', ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -match 'build-hole-maps' }).Count"], { encoding: 'utf8' }).stdout.trim();
if (running && running !== '0') { console.error(`A hole-map build is running (${running}); it rewrites maps.json. Try again when it's done.`); process.exit(2); }

const runMaps = (ids) => spawnSync(process.execPath, ['--env-file=.env', 'scripts/courses/build-hole-maps.mjs', ...ids, '--upload'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const today = new Date().toISOString().slice(0, 10);
let removed = 0;
for (const p of plan) {
  let { keep } = p;
  let drops = p.drop;
  // Don't lose a map: build the kept entry's first; if it can't be built, keep the copy that has one.
  const mapped = drops.find((id) => maps[id]);
  if (mapped && !maps[keep]) {
    runMaps([keep]);
    maps = readJson(mapsFile);
    if (!maps[keep]) { console.log(`  ${keep} can't be mapped; keeping ${mapped} (has the map) instead.`); drops = [...drops.filter((id) => id !== mapped), keep]; keep = mapped; }
  }
  for (const id of drops) {
    const c = byId.get(id);
    if (inDb.has(id)) {
      const { error } = await db.from('courses').delete().eq('id', id);
      if (error) { console.log(`  ✗ ${id}: ${error.message} (left in place)`); continue; }
    }
    // Storage files of its hole map (the database row went with the course).
    const files = (await db.storage.from('hole-maps').list(id)).data?.map((f) => `${id}/${f.name}`) ?? [];
    if (files.length) await db.storage.from('hole-maps').remove(files);
    const st = byState[c.state.toLowerCase()];
    st.courses = st.courses.filter((x) => x.id !== id);
    const exFile = join(dataDir, `${c.state.toLowerCase()}.excluded.json`);
    if (existsSync(exFile)) {
      const ex = readJson(exFile);
      ex.excluded.push({ ogapiId: c.verification?.sources?.[0]?.id, name: c.name, city: c.city, holes: c.holes.length, reason: `duplicate of ${keep} (${p.reason[id] ?? 'same card'})` });
      writeJson(exFile, ex);
    }
    delete maps[id];
    removed++;
    console.log(`  – removed ${id} (duplicate of ${keep})`);
  }
}
for (const [st, v] of Object.entries(byState)) writeJson(join(dataDir, `${st}.json`), v);
writeJson(mapsFile, Object.fromEntries(Object.entries(maps).sort()));
if (existsSync(statusFile)) {
  const status = readJson(statusFile);
  for (const p of plan) for (const id of p.drop) if (!byId.has(id) || !byState[byId.get(id).state.toLowerCase()].courses.some((x) => x.id === id)) delete status[id];
  writeFileSync(statusFile, JSON.stringify(status, null, 1) + '\n');
}
console.log(`\nRemoved ${removed} duplicate copies on ${today}. Run build-hole-maps --upload for a state to refresh docs/hole-map-coverage.md.`);
