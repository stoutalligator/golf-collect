// Reports players make about each other (profile, friend request or comment). Review within 24 hours.
//
//   npm run db:reports -- players                        # open reports, oldest first
//   npm run db:reports -- players --all                  # every report, newest first
//   npm run db:reports -- players dismiss <id> ["note"]  # nothing wrong
//   npm run db:reports -- players remove-comment <id>    # delete the reported comment
//   npm run db:reports -- players remove-photo <id>      # take down the reported player's photo
//   npm run db:reports -- players reset-name <id>        # name becomes "Golfer", username is cleared
//   npm run db:reports -- players reset-tagline <id>
//
// To suspend an account, use the Supabase dashboard (Authentication → Users).

const must = async (query) => {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data;
};

const close = (db, id, status, resolution) =>
  must(db.from('player_reports').update({ status, resolution, resolved_at: new Date().toISOString() }).eq('id', id));

const ACTIONS = {
  async 'remove-comment'(db, r) {
    if (!r.comment_id) return 'that report has no comment (or it’s already gone)';
    await must(db.from('comments').delete().eq('id', r.comment_id));
  },
  async 'remove-photo'(db, r) {
    await must(db.from('profiles').update({ avatar_url: null }).eq('id', r.reported_id));
    const bucket = db.storage.from('avatars');
    const files = await must(bucket.list(r.reported_id));
    if (files.length) await must(bucket.remove(files.map((f) => `${r.reported_id}/${f.name}`)));
  },
  async 'reset-name'(db, r) {
    await must(db.from('profiles').update({ display_name: 'Golfer', username: null }).eq('id', r.reported_id));
  },
  async 'reset-tagline'(db, r) {
    await must(db.from('profiles').update({ tagline: null }).eq('id', r.reported_id));
  },
};

export async function run(db, args) {
  const [command, id, ...note] = args;
  if (command === 'dismiss' || ACTIONS[command]) {
    const report = id ? await must(db.from('player_reports').select('*').eq('id', id).maybeSingle()) : null;
    if (!report) return fail(`No report ${id ?? '(give its id)'}.`);
    if (command === 'dismiss') {
      await close(db, id, 'dismissed', note.join(' ') || null);
    } else {
      if (!report.reported_id) return fail('That account has been deleted: dismiss the report.');
      const problem = await ACTIONS[command](db, report);
      if (problem) return fail(`Nothing done: ${problem}.`);
      await close(db, id, 'removed', [command, ...note].join(' '));
    }
    console.log(`Report ${id}: ${command} done.`);
    return;
  }

  const all = command === '--all';
  let q = db.from('player_reports').select('*');
  if (!all) q = q.eq('status', 'open');
  const reports = await must(q.order('created_at', { ascending: !all }).limit(200));
  if (!reports.length) return console.log(all ? 'No player reports yet.' : 'No open player reports.');

  const ids = [...new Set(reports.flatMap((r) => [r.reporter_id, r.reported_id]).filter(Boolean))];
  const people = ids.length ? await must(db.from('profiles').select('id, display_name, username').in('id', ids)) : [];
  const by = new Map(people.map((p) => [p.id, `${p.display_name}${p.username ? ` @${p.username}` : ''}`]));
  for (const r of reports) {
    const s = r.snapshot ?? {};
    console.log(`\n${r.created_at.slice(0, 16).replace('T', ' ')}  ${r.reason}  [${r.status}]`);
    console.log(`  about ${by.get(r.reported_id) ?? 'a deleted account'} · from ${by.get(r.reporter_id) ?? 'a deleted account'} · id ${r.id}`);
    if (s.comment) console.log(`  comment: "${s.comment}"`);
    console.log(`  name "${s.name ?? ''}" · username ${s.username ?? '—'} · tagline ${s.tagline ? `"${s.tagline}"` : '—'}`);
    if (s.photo) console.log(`  photo ${s.photo}`);
    if (r.resolution) console.log(`  resolution: ${r.resolution}`);
  }
  console.log(`\n${reports.length} report(s).`);
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}
