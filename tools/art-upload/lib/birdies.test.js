import { describe, expect, it } from 'vitest';

import {
  CONFIDENT, checkImportRound, classifyRound, confidentPick, holeNumbersFor, holeScoreRows, homeStatesFrom, localDate,
  nameScore, nameTokens, readArchive, roundRow, suggestCourses,
} from './birdies.js';

const archive = (rounds, clubs = []) => ({
  myData: {
    accountData: { email: 'someone@example.com' },
    activityData: { roundCount: rounds.length, rounds },
    clubData: { playedClubs: clubs, postedInClubs: [] },
    friendData: { friends: [{ name: 'Not read' }] },
  },
});
const round = (over = {}) => ({
  id: 'r1', timestamp: 1690029691685, clubId: { id: 'club-a' }, score: 15, strokes: 86,
  holeStrokes: [4, 5, 4, 3, 5, 4, 6, 5, 4, 4, 5, 4, 3, 5, 4, 6, 5, 4], stats: { putts: 35 }, ...over,
});

describe('readArchive', () => {
  it('takes rounds and club names, and nothing else from the file', () => {
    const out = readArchive(archive([round()], [{ clubId: 'club-a', name: ' Edgewood Golf Course ' }]));
    expect(out.total).toBe(1);
    expect(out.clubs.get('club-a')).toBe('Edgewood Golf Course');
    expect(out.rounds).toEqual([{ ref: 'r1', ts: 1690029691685, clubId: 'club-a', holes: round().holeStrokes }]);
  });

  it('skips malformed rounds but counts them in the total', () => {
    const out = readArchive(archive([round(), { id: 'x' }, round({ id: 'r2', holeStrokes: undefined })]));
    expect(out.rounds.map((r) => r.ref)).toEqual(['r1']);
    expect(out.total).toBe(3);
  });

  it('refuses a file that is not an archive', () => {
    expect(() => readArchive({})).toThrow(/18Birdies archive/);
    expect(() => readArchive(null)).toThrow(/18Birdies archive/);
    expect(() => readArchive({ myData: { activityData: {} } })).toThrow(/18Birdies archive/);
  });
});

describe('classifyRound', () => {
  it('accepts 9 and 18 holes of 1–20 strokes', () => {
    expect(classifyRound(Array(18).fill(5))).toEqual({ ok: true, count: 18 });
    expect(classifyRound(Array(9).fill(4))).toEqual({ ok: true, count: 9 });
  });
  it('rejects partial rounds, blank holes and absurd scores, saying why', () => {
    expect(classifyRound(Array(13).fill(5))).toEqual({ ok: false, reason: '13 holes (only 9 or 18 are imported)' });
    expect(classifyRound([4, 0, 5, 4, 4, 4, 4, 4, 4])).toEqual({ ok: false, reason: 'a hole has no score' });
    expect(classifyRound([4, 4.5, 5, 4, 4, 4, 4, 4, 4]).ok).toBe(false);
    expect(classifyRound([4, 21, 5, 4, 4, 4, 4, 4, 4])).toEqual({ ok: false, reason: 'a hole is over 20 strokes' });
    expect(classifyRound(undefined).ok).toBe(false);
  });
});

describe('dates and holes', () => {
  it("uses the computer's own calendar day", () => {
    expect(localDate(new Date(2026, 10, 21, 23, 45).getTime())).toBe('2026-11-21');
    expect(localDate(new Date(2026, 0, 2, 0, 5).getTime())).toBe('2026-01-02');
  });
  it('numbers holes from 1', () => {
    expect(holeNumbersFor(9)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(holeNumbersFor(18)).toHaveLength(18);
  });
});

describe('matching clubs to courses', () => {
  const courses = [
    { id: 'edgewood-ma', name: 'Edgewood Golf Course (MA)', city: 'Southwick', state: 'MA' },
    { id: 'edgewood-ct', name: 'Edgewood Country Club', city: 'X', state: 'CT' },
    { id: 'lyman-jones', name: 'Lyman Orchards (Jones Course)', city: 'Middlefield', state: 'CT' },
    { id: 'keney', name: 'Keney Park Golf Course', city: 'Windsor', state: 'CT' },
  ];
  it('drops the filler words', () => {
    expect(nameTokens('The Keney Park Golf Club & Course (North)')).toEqual(['keney', 'park']);
  });
  it('scores identical places at 1 and unrelated ones at 0', () => {
    expect(nameScore('Keney Park Golf Course', 'Keney Park Golf Course')).toBe(1);
    expect(nameScore('Keney Park Golf Course', 'Keney Park Golf Club')).toBeGreaterThanOrEqual(CONFIDENT);   // same place, different word
    expect(nameScore('Keney Park', 'Lyman Orchards')).toBe(0);
    expect(nameScore('', 'Keney Park')).toBe(0);
  });
  it('ranks the best match first and pre-selects only a confident one', () => {
    const [best] = suggestCourses('Keney Park Golf Club', courses);
    expect(best.course.id).toBe('keney');
    expect(best.score).toBeGreaterThanOrEqual(CONFIDENT);
    expect(suggestCourses('Lyman Orchards Golf Club', courses)[0].course.id).toBe('lyman-jones');
  });
  it('lists look-alikes so the tester can choose, and nothing when there is none', () => {
    expect(suggestCourses('Edgewood Golf Course', courses).map((m) => m.course.id).sort()).toEqual(['edgewood-ct', 'edgewood-ma']);
    expect(suggestCourses('Zzzz Links', courses)).toEqual([]);
  });
});

describe('look-alike names', () => {
  const c = (id, name, state) => ({ id, name, city: 'X', state });
  const courses = [
    c('edgewood-ma', 'Edgewood Golf Course (MA)', 'MA'),
    c('edgewood-pa', 'Edgewood Country Club', 'PA'),
    c('twin-ct', 'Twin Hills Country Club', 'CT'),
    c('twin-ma', 'Twin Hills Country Club', 'MA'),
    c('fox-ny', 'Fox Run Golf Club', 'NY'),
    c('fox-vt', 'Fox Run Golf Club (VT)', 'VT'),
    c('keney', 'Keney Park Golf Course', 'CT'),
    c('cedar', 'Cedar Knob Golf Course', 'CT'),
  ];
  const west = new Set(['MA', 'CT']);

  it('an exact name beats a name that only matches once filler words are dropped', () => {
    expect(nameScore('Edgewood Golf Course', 'Edgewood Golf Course (MA)')).toBe(1);
    expect(nameScore('Edgewood Golf Course', 'Edgewood Country Club')).toBeLessThan(1);
    expect(suggestCourses('Edgewood Golf Course', courses)[0].course.id).toBe('edgewood-ma');
  });

  it('works out where the tester plays from the clear matches', () => {
    const entries = ['Keney Park Golf Club', 'Cedar Knob Golf Course', 'Edgewood Golf Course'].map((n) => ({ suggestions: suggestCourses(n, courses), weight: 3 }));
    expect([...homeStatesFrom(entries)].sort()).toEqual(['CT', 'MA']);
  });

  it('uses the testers own states to settle a tie between two clubs with the same name', () => {
    const ma = new Set(['MA']);
    const sug = suggestCourses('Twin Hills Country Club', courses, 5, ma);
    expect(sug[0].course.id).toBe('twin-ma');
    expect(confidentPick(sug, ma)?.id).toBe('twin-ma');
    // Someone who plays in both states gets asked, not guessed for.
    expect(confidentPick(suggestCourses('Twin Hills Country Club', courses, 5, west), west)).toBeNull();
  });

  it('does not guess when look-alikes are in different places and neither is home', () => {
    const sug = suggestCourses('Fox Run Golf Club', courses, 5, west);
    expect(confidentPick(sug, west)).toBeNull();
    // ...but a tester who plays in New York gets the New York one.
    expect(confidentPick(suggestCourses('Fox Run Golf Club', courses, 5, new Set(['NY'])), new Set(['NY']))?.id).toBe('fox-ny');
  });

  it('pre-selects a clear match and nothing weak', () => {
    expect(confidentPick(suggestCourses('Keney Park Golf Club', courses))?.id).toBe('keney');
    expect(confidentPick(suggestCourses('Zzzz Links', courses))).toBeNull();
    expect(confidentPick([])).toBeNull();
  });
});

describe('what the server accepts and writes', () => {
  const today = new Date('2026-12-01T12:00:00Z');
  const good = { ref: 'r1', courseId: 'keney', teeId: 'blue', date: '2026-11-21', ts: 1790000000000, holes: Array(18).fill(5) };

  it('cleans a good round', () => {
    expect(checkImportRound(good, { today })).toEqual(good);
    expect(checkImportRound({ ...good, teeId: '' }, { today }).teeId).toBeNull();
    expect(checkImportRound({ ...good, teeId: undefined }, { today }).teeId).toBeNull();
  });
  it('refuses anything wrong, with a reason', () => {
    for (const [over, why] of [
      [{ ref: '' }, /round id/], [{ courseId: '' }, /course/], [{ date: '11/21/2026' }, /date/],
      [{ date: '2031-01-01' }, /range/], [{ date: '1999-01-01' }, /range/], [{ date: '2026-13-45' }, /range|date/],
      [{ ts: 'x' }, /time/], [{ holes: Array(12).fill(5) }, /holes/], [{ holes: [...Array(17).fill(5), 0] }, /score/],
    ]) {
      const out = checkImportRound({ ...good, ...over }, { today });
      expect(out.error, JSON.stringify(over)).toMatch(why);
    }
  });
  it('writes a private, complete, tagged round for the owner', () => {
    const row = roundRow('owner-1', checkImportRound(good, { today }));
    expect(row).toMatchObject({
      owner_id: 'owner-1', kind: 'course', course_id: 'keney', tee_id: 'blue', played_on: '2026-11-21', status: 'complete',
      visibility: 'private', import_source: '18birdies', import_ref: 'r1',
    });
    expect(row.hole_numbers).toHaveLength(18);
    expect(row.created_at).toBe(row.completed_at);
  });
  it('writes strokes only, never zeros for stats that were not entered', () => {
    const rows = holeScoreRows('p1', [4, 5, 6]);
    expect(rows).toEqual([
      { round_player_id: 'p1', hole_number: 1, strokes: 4 },
      { round_player_id: 'p1', hole_number: 2, strokes: 5 },
      { round_player_id: 'p1', hole_number: 3, strokes: 6 },
    ]);
  });
});
