// Tester import of 18Birdies rounds (tools site → "18Birdies" tab). Needs the x-passcode header. POST JSON:
//
//   { action: 'account', email }                       → { name, imported }   the Greens Keeper account, and how many
//                                                         18Birdies rounds it already has
//   { action: 'courses', courseIds: [...] }            → { courses: { id: { holes, tees: [{ id, name, yards }] } } }
//   { action: 'import', email, rounds: [...] }         → { imported, duplicates, skipped: [{ ref, reason }] }
//   { action: 'undo', email }                          → { removed }          deletes this account's 18Birdies rounds
//
// The page reads the archive in the browser and sends only the chosen rounds (date, course, tee, hole strokes): the
// rest of the file never reaches us. Everything it sends is checked again here (lib/birdies.js). Imported rounds are
// private, tagged import_source = '18birdies' with 18Birdies' own round id (so importing a file twice adds nothing
// new), and carry strokes only. Supabase migration: 20261201000200_round_imports.sql.
import { HttpError, requirePasscode, sendError } from '../lib/http.js';
import { checkImportRound, holeScoreRows, roundRow, SOURCE } from '../lib/birdies.js';
import { must, serviceClient } from '../lib/supabase.js';

const MAX_ROUNDS = 1500;   // one request; 1,500 rounds is about 400 KB of JSON
const CHUNK = 50;

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const chunks = [];
  for await (const c of req) chunks.push(c);
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw new HttpError(400, 'Send JSON'); }
}

/** The Greens Keeper account for an email (case doesn't matter), or a readable 404. */
async function accountFor(db, email) {
  const wanted = String(email ?? '').trim().toLowerCase();
  if (!wanted || !wanted.includes('@')) throw new HttpError(400, 'Enter the email of the Greens Keeper account');
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`list users: ${error.message}`);
    const user = data.users.find((u) => u.email?.toLowerCase() === wanted);
    if (user) {
      const profile = must(await db.from('profiles').select('id, display_name').eq('id', user.id).maybeSingle(), 'profile');
      if (!profile) throw new HttpError(404, 'That account has no Greens Keeper profile yet. Sign in to the app once first.');
      return { id: user.id, name: profile.display_name };
    }
    if (data.users.length < 1000) throw new HttpError(404, 'No Greens Keeper account with that email. Use the email you signed up to the app with.');
  }
}

const importedCount = async (db, ownerId) => {
  const { count, error } = await db.from('rounds').select('id', { count: 'exact', head: true }).eq('owner_id', ownerId).eq('import_source', SOURCE);
  if (error) throw new Error(`count imported: ${error.message}`);
  return count ?? 0;
};

async function courseInfo(db, courseIds) {
  const ids = [...new Set(courseIds)].slice(0, 100);
  const out = {};
  if (!ids.length) return out;
  const found = must(await db.from('courses').select('id').in('id', ids), 'courses');
  for (const c of found) out[c.id] = { holes: 0, tees: [] };
  const holes = must(await db.from('course_holes').select('course_id').in('course_id', ids), 'course holes');
  for (const h of holes) if (out[h.course_id]) out[h.course_id].holes++;
  const tees = must(await db.from('course_tees').select('course_id, id, name, total_yards, sort_order').in('course_id', ids).order('sort_order'), 'tees');
  for (const t of tees) out[t.course_id]?.tees.push({ id: t.id, name: t.name, yards: t.total_yards });
  return out;
}

async function importRounds(db, ownerId, rawRounds) {
  if (!Array.isArray(rawRounds) || !rawRounds.length) throw new HttpError(400, 'No rounds to import');
  if (rawRounds.length > MAX_ROUNDS) throw new HttpError(413, `Too many rounds at once (${MAX_ROUNDS} at most)`);

  const skipped = [];
  const clean = [];
  const seen = new Set();
  for (const raw of rawRounds) {
    const r = checkImportRound(raw);
    if (r.error) { skipped.push({ ref: String(raw?.ref ?? '?').slice(0, 80), reason: r.error }); continue; }
    if (seen.has(r.ref)) continue;
    seen.add(r.ref);
    clean.push(r);
  }

  const courses = await courseInfo(db, clean.map((r) => r.courseId));
  const rows = [];
  for (const r of clean) {
    const course = courses[r.courseId];
    if (!course) { skipped.push({ ref: r.ref, reason: `no course "${r.courseId}"` }); continue; }
    // A tee only counts if it belongs to that course; otherwise the round is imported without one.
    if (r.teeId && !course.tees.some((t) => t.id === r.teeId)) r.teeId = null;
    rows.push(r);
  }

  let imported = 0;
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK);
    // Rounds already imported (same owner, same 18Birdies id) are ignored, not duplicated.
    const created = must(
      await db.from('rounds').upsert(chunk.map((r) => roundRow(ownerId, r)), { onConflict: 'owner_id,import_source,import_ref', ignoreDuplicates: true }).select('id, import_ref'),
      'save rounds',
    );
    if (!created.length) continue;
    const ids = created.map((c) => c.id);
    try {
      const players = must(
        await db.from('round_players').insert(ids.map((id) => ({ round_id: id, profile_id: ownerId, is_owner: true }))).select('id, round_id'),
        'save players',
      );
      const roundByRef = new Map(chunk.map((r) => [r.ref, r]));
      const refByRound = new Map(created.map((c) => [c.id, c.import_ref]));
      const scores = players.flatMap((p) => holeScoreRows(p.id, roundByRef.get(refByRound.get(p.round_id)).holes));
      must(await db.from('hole_scores').insert(scores), 'save hole scores');
      imported += created.length;
    } catch (e) {
      // Never leave a round without its scores: take back this batch (cascades to players and scores) and report.
      await db.from('rounds').delete().in('id', ids);
      throw e;
    }
  }
  return { imported, duplicates: rows.length - imported, skipped };
}

async function undo(db, ownerId) {
  const gone = must(await db.from('rounds').delete().eq('owner_id', ownerId).eq('import_source', SOURCE).select('id'), 'remove imported rounds');
  return { removed: gone.length };
}

export default async function handler(req, res) {
  try {
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST');
      return res.status(405).json({ error: 'Use POST' });
    }
    requirePasscode(req);
    const db = serviceClient();
    const body = await readBody(req);
    res.setHeader('Cache-Control', 'no-store');
    switch (body.action) {
      case 'account': {
        const account = await accountFor(db, body.email);
        return res.status(200).json({ name: account.name, imported: await importedCount(db, account.id) });
      }
      case 'courses':
        return res.status(200).json({ courses: await courseInfo(db, Array.isArray(body.courseIds) ? body.courseIds : []) });
      case 'import': {
        const account = await accountFor(db, body.email);
        return res.status(200).json(await importRounds(db, account.id, body.rounds));
      }
      case 'undo': {
        const account = await accountFor(db, body.email);
        return res.status(200).json(await undo(db, account.id));
      }
      default:
        throw new HttpError(400, 'Unknown action');
    }
  } catch (e) {
    sendError(res, e);
  }
}
