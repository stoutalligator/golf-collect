// Which course heroes to paint next: courses people actually play that don't have their own painting yet.
//
//   npm run art:next             top 20
//   npm run art:next -- --all    every played course without a hero
//
// Counts completed real-course rounds (sim rounds don't count) by real players (the @greenskeeper.test accounts are
// left out). A course has a hero when src/art/remote-art.json or the course_art table lists it, or it shares one
// (`heroFrom` in src/data/config/art-overrides.json).
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readJson = (...p) => JSON.parse(readFileSync(join(root, ...p), 'utf8'));
const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const must = (res, what) => {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
};

const all = process.argv.includes('--all');

const covered = new Set(Object.keys(existsSync(join(root, 'src/art/remote-art.json')) ? readJson('src', 'art', 'remote-art.json').heroes : {}));
for (const r of must(await db.from('course_art').select('course_id').eq('kind', 'hero'), 'course_art')) covered.add(r.course_id);
for (const [id, o] of Object.entries(readJson('src', 'data', 'config', 'art-overrides.json').courses)) if (o.heroFrom) covered.add(id);

const testers = new Set();
for (let page = 1; ; page++) {
  const { data: { users } } = await db.auth.admin.listUsers({ page, perPage: 1000 });
  for (const u of users) if (u.email?.endsWith('@greenskeeper.test')) testers.add(u.id);
  if (users.length < 1000) break;
}

const byCourse = new Map();
for (let from = 0; ; from += 1000) {
  const rows = must(await db.from('rounds').select('course_id, owner_id').eq('kind', 'course').eq('status', 'complete').not('course_id', 'is', null).range(from, from + 999), 'rounds');
  for (const r of rows) {
    if (testers.has(r.owner_id) || covered.has(r.course_id)) continue;
    const c = byCourse.get(r.course_id) ?? { rounds: 0, players: new Set() };
    c.rounds++;
    c.players.add(r.owner_id);
    byCourse.set(r.course_id, c);
  }
  if (rows.length < 1000) break;
}

const ranked = [...byCourse.entries()].sort(([, a], [, b]) => b.players.size - a.players.size || b.rounds - a.rounds);
const shown = all ? ranked : ranked.slice(0, 20);
const names = new Map();
for (let i = 0; i < shown.length; i += 100) {
  const ids = shown.slice(i, i + 100).map(([id]) => id);
  for (const c of must(await db.from('courses').select('id, name, city, state').in('id', ids), 'courses')) names.set(c.id, c);
}

console.log(`Courses to paint next (${covered.size} already have a hero; ${ranked.length} played courses don't):\n`);
console.log('| # | Course | Town | Players | Rounds | Id |');
console.log('|---|---|---|---|---|---|');
shown.forEach(([id, c], i) => {
  const n = names.get(id);
  console.log(`| ${i + 1} | ${n?.name ?? id} | ${n ? `${n.city}, ${n.state}` : ''} | ${c.players.size} | ${c.rounds} | \`${id}\` |`);
});
if (!all && ranked.length > shown.length) console.log(`\n…and ${ranked.length - shown.length} more (\`npm run art:next -- --all\`).`);
