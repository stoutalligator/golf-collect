// Review course data reports players send from the course page ("Something off? Report it").
//
//   npm run db:reports                                  # open reports, oldest first
//   npm run db:reports -- --all                         # every report, newest first
//   npm run db:reports -- --course keney-park           # one course (any status)
//   npm run db:reports -- resolve <id> fixed "Updated from the 2026 card"
//   npm run db:reports -- resolve <id> confirmed|wont_fix|duplicate|open ["note"]
//
//   npm run db:reports -- players                       # reports about players and comments (see player-reports.mjs)
//
// Fix the data through the research pipeline (scripts/courses → npm run db:import-courses), then resolve the report.
// Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env (service role: runs only on your machine).
import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY (see .env).');
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const args = process.argv.slice(2);
const STATUSES = ['open', 'fixed', 'confirmed', 'wont_fix', 'duplicate'];

async function resolve() {
  const [, id, status, ...note] = args;
  if (!id || !STATUSES.includes(status)) {
    console.error(`Usage: npm run db:reports -- resolve <id> ${STATUSES.join('|')} ["note"]`);
    process.exitCode = 1;
    return;
  }
  const { data, error } = await db.from('course_reports')
    .update({ status, resolution: note.join(' ') || null, resolved_at: status === 'open' ? null : new Date().toISOString() })
    .eq('id', id).select('id, course_id, status');
  if (error) throw new Error(error.message);
  if (!data.length) {
    console.error(`No report ${id}.`);
    process.exitCode = 1;
    return;
  }
  console.log(`${data[0].course_id}: report ${id} → ${data[0].status}`);
  return;
}

async function list() {
  const all = args.includes('--all');
  const course = args.includes('--course') ? args[args.indexOf('--course') + 1] : null;
  let q = db.from('course_reports').select('id, course_id, reporter_id, kind, tee_id, hole, message, status, resolution, created_at');
  if (course) q = q.eq('course_id', course);
  else if (!all) q = q.eq('status', 'open');
  const { data: reports, error } = await q.order('created_at', { ascending: !all && !course }).limit(200);
  if (error) throw new Error(error.message);
  if (!reports.length) {
    console.log(course ? `No reports for ${course}.` : all ? 'No reports yet.' : 'No open reports.');
    return;
  }

  const courseIds = [...new Set(reports.map((r) => r.course_id))];
  const playerIds = [...new Set(reports.map((r) => r.reporter_id).filter(Boolean))];
  const [{ data: courses }, { data: tees }, { data: players }] = await Promise.all([
    db.from('courses').select('id, name, state, verification_status').in('id', courseIds),
    db.from('course_tees').select('course_id, id, name, total_yards').in('course_id', courseIds),
    playerIds.length ? db.from('profiles').select('id, display_name, username').in('id', playerIds) : Promise.resolve({ data: [] }),
  ]);
  const courseBy = new Map((courses ?? []).map((c) => [c.id, c]));
  const teeName = (cid, tid) => (tees ?? []).find((t) => t.course_id === cid && t.id === tid);
  const playerBy = new Map((players ?? []).map((p) => [p.id, p]));

  for (const r of reports) {
    const c = courseBy.get(r.course_id);
    const t = r.tee_id ? teeName(r.course_id, r.tee_id) : null;
    const p = r.reporter_id ? playerBy.get(r.reporter_id) : null;
    const where = [r.kind.replace('_', ' '), t ? `${t.name} tee (${t.total_yards})` : r.tee_id ? `tee ${r.tee_id}` : null, r.hole ? `hole ${r.hole}` : null].filter(Boolean).join(' · ');
    console.log(`\n${r.created_at.slice(0, 10)}  ${c ? `${c.name} (${c.state}, ${c.verification_status})` : r.course_id}  [${r.status}]`);
    console.log(`  ${where}`);
    console.log(`  "${r.message}"`);
    console.log(`  from ${p ? `${p.display_name}${p.username ? ` @${p.username}` : ''}` : 'a deleted account'} · id ${r.id}`);
    if (r.resolution) console.log(`  resolution: ${r.resolution}`);
  }
  console.log(`\n${reports.length} report(s).`);
}

// Reports about players and comments live in ./player-reports.mjs (`npm run db:reports -- players`).
if (args[0] === 'players') {
  await (await import('./player-reports.mjs')).run(db, args.slice(1));
} else {
  await (args[0] === 'resolve' ? resolve() : list());
  const { count } = await db.from('player_reports').select('id', { count: 'exact', head: true }).eq('status', 'open');
  if (count) console.log(`\n${count} open player report(s): npm run db:reports -- players`);
}
