// Which courses to map in OpenStreetMap next: courses people actually play that don't have a hole map yet, with why
// (from scripts/courses/hole-map-status.json) and a link that opens the course in the OpenStreetMap editor.
// How to map one: docs/mapping-courses.md. The team's version of this list: the "Hole maps" tab in tools/art-upload.
//
//   npm run maps:next                top 20
//   npm run maps:next -- --all       every played course without a map
//   npm run maps:next -- --state PA  just one state
//
// Counts completed rounds (on the course or on a simulator: either way someone wants that course's map) by real
// players (the @greenskeeper.test accounts are left out).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const status = JSON.parse(readFileSync(join(root, 'scripts', 'courses', 'hole-map-status.json'), 'utf8'));
const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (res, what) => {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
};

const args = process.argv.slice(2);
const all = args.includes('--all');
const si = args.indexOf('--state');
const onlyState = si >= 0 ? args[si + 1]?.toLowerCase() : undefined;

const testers = new Set();
for (let page = 1; ; page++) {
  const { data: { users } } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  for (const u of users) if (u.email?.endsWith('@greenskeeper.test')) testers.add(u.id);
  if (users.length < 1000) break;
}

const byCourse = new Map();
for (let from = 0; ; from += 1000) {
  const rows = must(await db.from('rounds').select('course_id, owner_id').eq('status', 'complete').not('course_id', 'is', null).order('id').range(from, from + 999), 'rounds');
  for (const r of rows) {
    const s = status[r.course_id];
    // Only courses the map build has checked and couldn't map (unchecked ones may just need a build run).
    if (testers.has(r.owner_id) || !s || s.map || (onlyState && s.state !== onlyState)) continue;
    const c = byCourse.get(r.course_id) ?? { rounds: 0, players: new Set() };
    c.rounds++;
    c.players.add(r.owner_id);
    byCourse.set(r.course_id, c);
  }
  if (rows.length < 1000) break;
}

const ranked = [...byCourse.entries()].sort(([, a], [, b]) => b.players.size - a.players.size || b.rounds - a.rounds);
const shown = all ? ranked : ranked.slice(0, 20);
const info = new Map();
for (let i = 0; i < shown.length; i += 100) {
  const ids = shown.slice(i, i + 100).map(([id]) => id);
  for (const c of must(await db.from('courses').select('id, name, city, state, lat, lng').in('id', ids), 'courses')) info.set(c.id, c);
}

const why = (s) => s.reason === 'no hole lines in OpenStreetMap'
  ? 'no holes mapped'
  : `${s.reason}: ${(s.detail ?? '').replace(/^[^(:]*[(:]\s*/, '').replace(/\)$/, '')}`;

console.log(`Played courses to map next${onlyState ? ` in ${onlyState.toUpperCase()}` : ''} (${ranked.length} played courses have no map). How to map: docs/mapping-courses.md\n`);
console.log('| # | Course | Town | Players | Rounds | Why | Edit |');
console.log('|---|---|---|---|---|---|---|');
shown.forEach(([id, c], i) => {
  const n = info.get(id);
  const edit = n ? `https://www.openstreetmap.org/edit?editor=id#map=17/${n.lat}/${n.lng}` : '';
  console.log(`| ${i + 1} | ${n?.name ?? status[id].name} | ${n ? `${n.city}, ${n.state}` : ''} | ${c.players.size} | ${c.rounds} | ${why(status[id])} | ${edit} |`);
});
if (!all && ranked.length > shown.length) console.log(`\n…and ${ranked.length - shown.length} more (\`npm run maps:next -- --all\`).`);
console.log('\nAfter mapping: node --env-file=.env scripts/courses/build-hole-maps.mjs <course-id> --upload --refresh');
