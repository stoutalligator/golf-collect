// 18Birdies archive import, the parts that don't touch a database. Used by the page (in the browser, so the file is
// read on the tester's own computer) and by api/import18.js (the server re-checks everything it's sent), and tested
// in lib/birdies.test.js.
//
// The archive (18Birdies_archive.json from https://18birdies.com/download-account-data/) is one big JSON object:
//   myData.activityData.rounds[]  { id, timestamp (ms), clubId: { id }, strokes, holeStrokes: [per-hole strokes], … }
//   myData.clubData.playedClubs[] { clubId, name }
// A round has a club (facility) but no course or tee, and only per-hole strokes (putts, fairways and greens are
// totals for the round, not per hole), so strokes are all we import. Friends, messages and shot locations in the
// file are never read.

export const SOURCE = '18birdies';

/** The most holes a Greens Keeper hole score can hold: strokes 1–20 (supabase hole_scores check). */
const MAX_STROKES = 20;

/**
 * Pull what the import needs out of the archive. Throws a readable message if it isn't an 18Birdies archive.
 * Returns { rounds: [{ ref, ts, clubId, holes }], clubs: Map<clubId, name>, total }.
 */
export function readArchive(json) {
  const data = json?.myData;
  const raw = data?.activityData?.rounds;
  if (!Array.isArray(raw)) {
    throw new Error("This doesn't look like an 18Birdies archive (no rounds found). Use the 18Birdies_archive.json file from 18Birdies.");
  }
  const clubs = new Map();
  for (const c of [...(data.clubData?.playedClubs ?? []), ...(data.clubData?.postedInClubs ?? [])]) {
    const id = c?.clubId?.id ?? c?.clubId;
    if (typeof id === 'string' && typeof c.name === 'string' && c.name.trim()) clubs.set(id, c.name.trim());
  }
  const rounds = [];
  for (const r of raw) {
    const clubId = r?.clubId?.id;
    if (typeof r?.id !== 'string' || typeof r.timestamp !== 'number' || typeof clubId !== 'string' || !Array.isArray(r.holeStrokes)) continue;
    rounds.push({ ref: r.id, ts: r.timestamp, clubId, holes: r.holeStrokes });
  }
  return { rounds, clubs, total: raw.length };
}

/** A calendar date (YYYY-MM-DD) in the computer's own time zone, so a late round isn't pushed to the next day. */
export function localDate(ts) {
  const d = new Date(ts);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Can this round be imported? 9 or 18 holes, every hole scored 1–20. Otherwise says why not. */
export function classifyRound(holes) {
  if (!Array.isArray(holes)) return { ok: false, reason: 'no hole scores' };
  if (holes.length !== 9 && holes.length !== 18) return { ok: false, reason: `${holes.length} holes (only 9 or 18 are imported)` };
  if (holes.some((s) => !Number.isInteger(s) || s < 1)) return { ok: false, reason: 'a hole has no score' };
  if (holes.some((s) => s > MAX_STROKES)) return { ok: false, reason: `a hole is over ${MAX_STROKES} strokes` };
  return { ok: true, count: holes.length };
}

/**
 * Which holes a round covers. Eighteen scores are holes 1–18 (on a 9-hole course that's twice around); nine scores are
 * holes 1–9 (18Birdies doesn't say whether it was the front or back nine on an 18-hole course).
 */
export function holeNumbersFor(played) {
  return Array.from({ length: played }, (_, i) => i + 1);
}

// ── Matching 18Birdies clubs to our courses ─────────────────────────────────

const FILLER = new Set(['golf', 'club', 'course', 'courses', 'country', 'cc', 'gc', 'the', 'at', 'of', 'and', 'links', 'resort', 'public', 'municipal']);

/** Lowercase words that identify a place, with "golf club", "country club" and the like dropped. */
export function nameTokens(name) {
  return String(name ?? '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\([^)]*\)/g, ' ')          // "(North Course)" is a detail, not the name
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !FILLER.has(t));
}

/** The name as written (lowercase words, no punctuation or "(MA)"-style details), filler words kept. */
const plainName = (name) => String(name ?? '').toLowerCase().replace(/&/g, ' and ').replace(/\([^)]*\)/g, ' ').replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean).join(' ');

/**
 * 0–1: how alike two course names are. 1 means the same name as written ("Edgewood Golf Course" and "Edgewood Golf
 * Course (MA)"); names that only match once words like "golf club" are dropped top out just below that, so the exact
 * name wins over "Edgewood Country Club".
 */
export function nameScore(a, b) {
  if (plainName(a) && plainName(a) === plainName(b)) return 1;
  const x = new Set(nameTokens(a));
  const y = new Set(nameTokens(b));
  if (!x.size || !y.size) return 0;
  let shared = 0;
  for (const t of x) if (y.has(t)) shared++;
  const jaccard = shared / (x.size + y.size - shared);
  const contained = shared / Math.min(x.size, y.size);   // "Edgewood" inside "Edgewood Golf Course (MA)"
  return Math.min(0.97, Math.max(jaccard, contained * 0.85));
}

/** Two matches this close are a toss-up on the name alone. */
const CLOSE = 0.02;
/** A small nudge toward the states the tester actually plays in, enough to break a tie and nothing more. */
const HOME_NUDGE = 0.01;

/**
 * The best matches for a club name among our courses: [{ course, score }], best first. `homeStates` (a Set of state
 * codes) breaks ties in favour of the tester's own area, since two clubs can share a name (Fox Run, Twin Hills).
 */
export function suggestCourses(clubName, courses, limit = 5, homeStates = null) {
  const nudge = (c) => (homeStates?.has(c.state) ? HOME_NUDGE : 0);
  return courses
    .map((course) => ({ course, score: nameScore(clubName, course.name) }))
    .filter((m) => m.score > 0)
    .sort((a, b) => (b.score + nudge(b.course)) - (a.score + nudge(a.course)) || a.course.name.localeCompare(b.course.name))
    .slice(0, limit);
}

/** A match we trust enough to pre-select (the tester still sees and can change it). */
export const CONFIDENT = 0.75;

/**
 * The course to pre-select, or null when it's a guess: the top match must be good, and no look-alike from another
 * place may be nearly as good (unless only the top one is in the tester's home states).
 */
export function confidentPick(suggestions, homeStates = null) {
  const [top, ...rest] = suggestions;
  if (!top || top.score < CONFIDENT) return null;
  const rivals = rest.filter((m) => m.score >= top.score - CLOSE);
  if (!rivals.length) return top.course;
  const home = (m) => !!homeStates?.has(m.course.state);
  return home(top) && !rivals.some(home) ? top.course : null;
}

/**
 * The states the tester mostly plays in, from the clubs whose match is unambiguous (weighted by rounds played).
 * entries: [{ suggestions, weight }]. Returns a Set of state codes (those with a quarter or more of the weight).
 */
export function homeStatesFrom(entries) {
  const weight = new Map();
  let total = 0;
  for (const { suggestions, weight: w } of entries) {
    const pick = confidentPick(suggestions);
    if (!pick) continue;
    weight.set(pick.state, (weight.get(pick.state) ?? 0) + w);
    total += w;
  }
  const out = new Set();
  for (const [state, w] of weight) if (w >= total * 0.25) out.add(state);
  return out;
}

// ── What the server writes ──────────────────────────────────────────────────

/** Checks one round the page sent; returns the cleaned round or { error }. */
export function checkImportRound(r, { today = new Date() } = {}) {
  if (typeof r?.ref !== 'string' || !r.ref || r.ref.length > 80) return { error: 'missing round id' };
  if (typeof r.courseId !== 'string' || !r.courseId) return { error: 'no course chosen' };
  if (typeof r.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) return { error: 'bad date' };
  const day = new Date(`${r.date}T12:00:00Z`);
  const latest = new Date(today.getTime() + 2 * 86400000);
  if (Number.isNaN(day.getTime()) || day.getUTCFullYear() < 2000 || day > latest) return { error: 'date out of range' };
  if (typeof r.ts !== 'number' || !Number.isFinite(r.ts)) return { error: 'bad time' };
  const c = classifyRound(r.holes);
  if (!c.ok) return { error: c.reason };
  return { ref: r.ref, courseId: r.courseId, teeId: typeof r.teeId === 'string' && r.teeId ? r.teeId : null, date: r.date, ts: r.ts, holes: r.holes };
}

/** The `rounds` row for a cleaned round. Private, so history doesn't fill friends' feeds. */
export function roundRow(ownerId, r) {
  const at = new Date(r.ts).toISOString();
  return {
    owner_id: ownerId,
    kind: 'course',
    course_id: r.courseId,
    tee_id: r.teeId,
    played_on: r.date,
    status: 'complete',
    hole_numbers: holeNumbersFor(r.holes.length),
    visibility: 'private',
    created_at: at,
    completed_at: at,
    import_source: SOURCE,
    import_ref: r.ref,
  };
}

/** Strokes only: an unentered stat stays null, never 0. */
export function holeScoreRows(roundPlayerId, holes) {
  return holes.map((strokes, i) => ({ round_player_id: roundPlayerId, hole_number: i + 1, strokes }));
}
