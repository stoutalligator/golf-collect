// Builds whole-state course data from OpenGolfAPI (ODbL 1.0) for the database.
//
//   node scripts/courses/build-seed.mjs --region new-england      # all states in a region (regions.json)
//   node scripts/courses/build-seed.mjs --state MA --state RI     # specific states
//   add --refresh to re-fetch instead of using scripts/courses/.cache
//
// Output (not bundled into the app; pushed to Supabase by `npm run db:import-courses`):
//   data/courses/<st>.json           courses that pass every automated check
//   data/courses/<st>.excluded.json  everything left out, with the reason (never guessed into shape)
//
// Curated courses (scripts/courses/<st>-courses.json, built into src/data/seed/courses.<st>.json by
// build-ct-seed.mjs) are included as-is with their cross-checks and overrides; every other course is
// "single-source" (OpenGolfAPI only, automated checks pass). See .claude/skills/course-research.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  QuotaExhausted, ACCESS, ATTRIBUTION, cardProblem, nineProblem, courseDetail, describe, displayName, mapLimit, ogapiSource, regionFor, root, slug,
  stateIndex, statesInRegion, sum, teesFrom,
} from './lib.mjs';
import { findDuplicates } from './dedupe.mjs';
import { streetName } from './street.mjs';

const args = process.argv.slice(2);
const refresh = args.includes('--refresh');
const states = [
  ...args.flatMap((a, i) => (a === '--state' ? [args[i + 1].toUpperCase()] : [])),
  ...args.flatMap((a, i) => (a === '--region' ? statesInRegion(args[i + 1]) : [])),
];
if (!states.length) {
  console.error('Usage: node scripts/courses/build-seed.mjs --region new-england | --state MA [--state RI] [--refresh]');
  process.exit(1);
}

const outDir = join(root, 'data', 'courses');
mkdirSync(outDir, { recursive: true });
const today = new Date().toISOString().slice(0, 10);

// Ids already used by other states' output, so ids stay unique across the whole database.
// Kept ids (dedupe-keep.json) belong to one state; no other state may take them, even when their duplicate is out.
const keepOld = JSON.parse(readFileSync(join(root, 'scripts', 'courses', 'dedupe-keep.json'), 'utf8'));
const takenElsewhere = (state) => new Set([
  ...readdirSync(outDir)
    .filter((f) => /^[a-z]{2}\.json$/.test(f) && f !== `${state.toLowerCase()}.json`)
    .flatMap((f) => JSON.parse(readFileSync(join(outDir, f), 'utf8')).courses.map((c) => c.id)),
  ...Object.entries(keepOld).filter(([, v]) => v.state !== state.toLowerCase()).map(([id]) => id),
]);

const finished = [];
for (const state of states) {
  try {
    await buildState(state);
    finished.push(state);
  } catch (e) {
    if (!(e instanceof QuotaExhausted)) throw e;
    const left = states.filter((s) => !finished.includes(s));
    console.log(`Stopped: ${e.message}. Done: ${finished.join(', ') || 'none'}. Still to fetch: ${left.join(', ')}.`);
    console.log('Everything fetched so far is cached; re-run after the reset to continue.');
    process.exitCode = 3; // let open sockets close (process.exit() can crash Node on Windows here)
    break;
  }
}
if (finished.length === states.length) console.log(`All done: ${finished.join(', ')}.`);

async function buildState(state) {
  const index = await stateIndex(state, refresh);
  const region = regionFor(state);

  // Curated courses for this state (if any), already researched and built.
  const configFile = join(root, 'scripts', 'courses', `${state.toLowerCase()}-courses.json`);
  const seedFile = join(root, 'src', 'data', 'seed', `courses.${state.toLowerCase()}.json`);
  // OpenGolfAPI listings a curated course already covers: its `ogapi` name, plus `sameAs` names (e.g. a card-only
  // course whose listing is under an older name), so the bulk build doesn't add them as a second course.
  const curatedNames = existsSync(configFile)
    ? new Set(JSON.parse(readFileSync(configFile, 'utf8')).courses.flatMap((c) => [c.ogapi, ...(c.sameAs ?? [])]).filter(Boolean))
    : new Set();
  const curated = existsSync(seedFile) ? JSON.parse(readFileSync(seedFile, 'utf8')).courses : [];

  const taken = takenElsewhere(state);
  curated.forEach((c) => taken.add(c.id));
  const uniqueId = (name, city) => {
    let id = slug(name);
    if (taken.has(id)) id = `${slug(name)}-${slug(city)}`;
    for (let n = 2; taken.has(id); n++) id = `${slug(name)}-${slug(city)}-${n}`;
    taken.add(id);
    return id;
  };

  const todo = index.filter((c) => !curatedNames.has(c.name));
  let done = 0;
  const results = await mapLimit(todo, 1, async (entry) => {
    const d = await courseDetail(entry.id, refresh);
    if (++done % 50 === 0) console.log(`  ${state}: ${done}/${todo.length} fetched`);
    const skip = (reason) => ({ excluded: { ogapiId: entry.id, name: entry.name, city: entry.city, holes: d?.holes ?? null, reason } });
    if (!d) return skip('no detail record');
    // Some records put "ST 06248" in the city field; read the town from the record's own street address instead.
    let city = d.city ?? entry.city;
    if (city && /\d/.test(city)) {
      const parts = String(d.address ?? '').split(',').map((p) => p.trim());
      const fromAddress = parts.length >= 3 ? parts[parts.length - 3] : '';
      city = fromAddress && !/\d/.test(fromAddress) ? fromAddress : null;
    }
    if (!city) return skip('missing town');
    d.city = city;
    if (!(d.course_name ?? entry.name)) return skip('missing name');
    const raw = d.holes_data ?? [];
    // 9-hole courses: some records pad hole data past the real nine with empty entries (no stroke index).
    const padded = raw.length > 9 && raw.slice(9).every((h) => h.handicap_index == null);
    const nine = d.holes === 9 || (d.holes == null && raw.length !== 18 && raw.length >= 9 && padded);
    if (d.holes && d.holes !== 18 && d.holes !== 9) return skip(`${d.holes}-hole course`);
    if (nine && raw.length > 9 && !padded) return skip('9-hole course with extra, non-empty hole data');
    const holeCount = nine ? 9 : 18;
    const holes = raw.slice(0, holeCount);
    if (holes.length !== holeCount || (!nine && raw.length !== 18)) return skip(`hole data has ${raw.length} holes`);
    const par = holes.map((h) => h.par);
    const handicap = holes.map((h) => h.handicap_index);
    const problem = nine ? nineProblem(par, handicap) : cardProblem(par, handicap);
    if (problem) return skip(problem + (d.par && sum(par) !== d.par ? `; hole pars add to ${sum(par)} but the card lists par ${d.par}` : ''));
    const notes = [];
    if (nine && raw.length > 9) notes.push(`Source lists ${raw.length} hole entries; only the first 9 have data and were used.`);
    const tees = teesFrom(d, notes, holeCount);
    if (!tees.length) return skip('no tee data');
    if (!tees.some((t) => t.ratings.men || t.ratings.women)) notes.push('No course rating or slope published for any tee.');
    if (d.par && sum(par) !== d.par) notes.push(`Hole pars sum to ${sum(par)}; source lists ${d.par}.`);
    const access = ACCESS[String(d.type ?? entry.type ?? '').toLowerCase()];
    if (!access) return skip(`unknown access type "${d.type ?? entry.type}"`);
    // The state index sometimes lists courses from over the border (e.g. Québec and New Brunswick under ME): trust the
    // record's own address and postal code over the index.
    const addr = String(d.address ?? '');
    if (/,\s*Canada\s*$/i.test(addr) || /^[A-Za-z]\d[A-Za-z]\s?\d[A-Za-z]\d$/.test(String(d.postal_code ?? '').trim())) return skip('outside the US (Canadian address)');
    const addrState = addr.match(/,\s*([A-Z]{2})\s+\d{5}(?:-\d{4})?(?:,\s*USA)?\s*$/)?.[1];
    if (addrState && addrState !== state) return skip(`address is in ${addrState}, not ${state}`);
    // The map, "near you" and the database all need a location (lat/lng are required columns); never guessed.
    const lat = d.lat ?? entry.latitude;
    const lng = d.lng ?? entry.longitude;
    if (typeof lat !== 'number' || typeof lng !== 'number') return skip('no location (coordinates)');
    // NY and VT meet Québec along the 45th parallel: north of it is Canada, even with no Canadian address on file
    // (e.g. Club de Golf St-Anicet, listed under NY with only a street address).
    if ((state === 'NY' || state === 'VT') && lat > 45.01) return skip('outside the US (north of the border at the 45th parallel)');
    notes.push('Access type from the OpenGolfAPI listing; not yet confirmed.');
    const name = displayName(d.course_name ?? entry.name);
    const course = {
      id: uniqueId(name, d.city ?? entry.city),
      name,
      city: d.city ?? entry.city,
      street: streetName(d.address, d.city ?? entry.city),
      state,
      region,
      access,
      location: { lat, lng },
      website: d.website?.replace(/\?utm.*$/, '') || undefined,
      architect: d.architect || undefined,
      yearOpened: d.year_built || undefined,
      description: '',
      holes: par.map((p, i) => ({ number: i + 1, par: p, handicap: handicap[i] })),
      tees,
      verification: { status: 'single-source', sources: [ogapiSource(entry.id, today)], notes },
    };
    course.description = describe(course);
    return { course };
  });

  // A course whose data hasn't changed keeps its previous entry, so its "checked" date says when it last changed rather
  // than when the state was last rebuilt (rebuilding for one course doesn't re-date the other few hundred).
  const outFile = join(outDir, `${state.toLowerCase()}.json`);
  const previous = new Map(existsSync(outFile) ? JSON.parse(readFileSync(outFile, 'utf8')).courses.map((c) => [c.id, c]) : []);
  const undated = (c) => JSON.stringify(c, (k, v) => (k === 'checked' ? undefined : v));
  const keep = (c) => (previous.has(c.id) && undated(previous.get(c.id)) === undated(c) ? previous.get(c.id) : c);
  const built = [...curated, ...results.flatMap((r) => (r.course ? [keep(r.course)] : []))];
  // The same course listed twice (e.g. an OpenStreetMap entry and a resort entry): keep the best-verified one, leave the
  // rest out with the reason. Doubtful pairs are only reported (scripts/courses/dedupe.mjs says what counts as the same).
  const { groups: found, unclear: dupeUnclear } = findDuplicates(built);
  // Overrides (scripts/courses/dedupe-keep.json): an older id with a published map is kept over the better-verified copy.
  const dupeGroups = found.map((g) => {
    const members = [g.keep, ...g.drop.map((d) => d.id)];
    const old = members.find((m) => keepOld[m] && members.includes(keepOld[m].other));
    if (!old) return g;
    return { keep: old, drop: members.filter((m) => m !== old).map((id) => ({ id, reason: `kept ${old} (it has a published hole map)` })) };
  });
  const dupes = new Map(dupeGroups.flatMap((g) => g.drop.map((d) => [d.id, `duplicate of ${g.keep} (${d.reason})`])));
  const courses = built.filter((c) => !dupes.has(c.id)).sort((a, b) => a.name.localeCompare(b.name));
  const excluded = [
    ...results.flatMap((r) => (r.excluded ? [r.excluded] : [])),
    ...built.filter((c) => dupes.has(c.id)).map((c) => ({ ogapiId: c.verification?.sources?.[0]?.id, name: c.name, city: c.city, holes: c.holes.length, reason: dupes.get(c.id) })),
  ].sort((a, b) => a.reason.localeCompare(b.reason) || a.name.localeCompare(b.name));
  for (const u of dupeUnclear) console.log(`    check: ${u.a} ~ ${u.b} (${u.why})`);
  writeFileSync(outFile, JSON.stringify({ _attribution: ATTRIBUTION, generated: today, state, courses }, null, 2) + '\n');
  writeFileSync(join(outDir, `${state.toLowerCase()}.excluded.json`), JSON.stringify({ generated: today, state, excluded }, null, 2) + '\n');

  const reasons = new Map();
  for (const e of excluded) {
    const key = e.reason.replace(/".*"/, '"…"').replace(/has \d+ holes$/, 'has the wrong number of holes').replace(/par \d+$/, 'par').replace(/^duplicate of .*/, 'duplicate of another entry');
    reasons.set(key, (reasons.get(key) ?? 0) + 1);
  }
  console.log(`${state}: ${courses.length} courses (${curated.length} curated) · ${excluded.length} excluded of ${index.length} listed`);
  for (const [reason, n] of [...reasons].sort((a, b) => b[1] - a[1])) console.log(`    ${String(n).padStart(4)}  ${reason}`);
}
