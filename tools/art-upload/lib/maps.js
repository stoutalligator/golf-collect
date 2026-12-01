// Hole map coverage for the "Hole maps" tab: every checked course, whether it has a map and why not, where it is
// (for the OpenStreetMap editor link), and how many real players have played it (test accounts left out), so the
// team maps the courses people actually play first. Status comes from `_status.json`, which
// scripts/courses/build-hole-maps.mjs publishes to the hole-maps bucket on every --upload run.
import { fetchAll, must } from './supabase.js';

async function testerIds(db) {
  const ids = new Set();
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`list users: ${error.message}`);
    for (const u of data.users) if (u.email?.endsWith('@greenskeeper.test')) ids.add(u.id);
    if (data.users.length < 1000) return ids;
  }
}

async function readStatus(db) {
  const { data, error } = await db.storage.from('hole-maps').download('_status.json');
  if (error) throw new Error(`map status: ${error.message} (run the map build with --upload once to publish it)`);
  return JSON.parse(await data.text());
}

export async function mapCoverage(db) {
  const [status, courses, testers, rounds] = await Promise.all([
    readStatus(db),
    fetchAll(() => db.from('courses').select('id, name, city, state, lat, lng').order('id'), 'courses'),
    testerIds(db),
    fetchAll(
      () => db.from('rounds').select('course_id, owner_id').eq('status', 'complete').not('course_id', 'is', null).order('id'),
      'rounds',
    ),
  ]);

  // On the course and on a simulator both count: either way someone wants that course's map.
  const played = new Map();
  for (const r of rounds) {
    if (testers.has(r.owner_id)) continue;
    const p = played.get(r.course_id) ?? { rounds: 0, players: new Set() };
    p.rounds++;
    p.players.add(r.owner_id);
    played.set(r.course_id, p);
  }

  const byId = new Map(courses.map((c) => [c.id, c]));
  const list = Object.entries(status).map(([id, s]) => {
    const c = byId.get(id);
    const p = played.get(id);
    return {
      id,
      name: c?.name ?? s.name,
      city: c?.city ?? null,
      state: (c?.state ?? s.state ?? '').toUpperCase(),
      lat: c?.lat ?? null,
      lng: c?.lng ?? null,
      map: !!s.map,
      reason: s.map ? null : s.reason ?? 'not mapped',
      detail: s.map ? null : s.detail ?? null,
      hint: s.map ? null : s.hint ?? null,
      checked: s.checked ?? null,
      players: p?.players.size ?? 0,
      rounds: p?.rounds ?? 0,
    };
  });
  return list;
}
