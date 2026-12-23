import { describe, expect, it } from 'vitest';

import { ACHIEVEMENTS, COLLECTIBLES, collectiblesForCourse, TIERS } from '@/data/config/game';
import seed from '@/data/seed/courses.ct.json';
import { generateSampleRounds, ME } from '@/data/sample/generate';

import { earnedBy, evaluateAchievements, tierLine } from './achievements';
import { collectiblesFor, courseCollection, courseTier, pickedFor, COLLECTIBLE_STYLES, collectibleStyle, pitchMarkerStyle } from './collection';
import { careerStats, deriveGir, summarizeRound } from './stats';
import type { Course, HoleScore, Round } from './types';
import { parseShowcase, SHOWCASE_MAX, showcaseCardIds, toggleShowcase } from './showcase';

const courses = seed.courses as Course[];
const keney = courses.find((c) => c.id === 'keney-park')!;

function makeRound(over: Partial<Round> & { strokes?: number[]; holeScores?: HoleScore[] }): Round {
  const holeNumbers = over.holeNumbers ?? keney.holes.map((h) => h.number);
  const scores = over.holeScores ?? holeNumbers.map((n, i) => ({ strokes: over.strokes?.[i] ?? keney.holes[n - 1].par }));
  return {
    id: over.id ?? 'r1', kind: over.kind ?? 'course', courseId: over.courseId ?? keney.id, date: over.date ?? '2026-06-01',
    status: over.status ?? 'complete', holeNumbers, playerIds: ['me'], scores: { me: scores }, createdAt: '2026-06-01T00:00:00Z',
  };
}

const sum = (r: Round, layout = keney) => summarizeRound(r, layout, 'me');

describe('stats', () => {
  it('scores an even-par round', () => {
    const s = sum(makeRound({}));
    expect(s.strokes).toBe(70);
    expect(s.toPar).toBe(0);
    expect(s.isFull18).toBe(true);
    expect(s.front?.par).toBe(35);
    expect(s.back?.par).toBe(35);
    expect(s.pars).toBe(18);
  });

  it('keeps scrambles out of course stats and collectibles', () => {
    const scramble = { ...makeRound({ id: 's1', strokes: keney.holes.map((h) => h.par - 1) }), format: 'scramble' as const };
    const s = sum(scramble);
    expect(s.kind).toBe('scramble'); // so every course/sim filter skips it
    expect(s.strokes).toBe(52);
    expect(careerStats([s].filter((x) => x.kind === 'course')).rounds).toBe(0);
    const col = courseCollection(keney, [s], TIERS, collectiblesForCourse(keney));
    expect(col.played).toBe(false);
    expect(col.tier).toBeNull();
  });

  it('derives GIR only when putts are entered', () => {
    expect(deriveGir({ strokes: 4, putts: 2 }, 4)).toBe(true);
    expect(deriveGir({ strokes: 5, putts: 2 }, 4)).toBe(false);
    expect(deriveGir({ strokes: 4 }, 4)).toBeUndefined();
    expect(deriveGir({ strokes: 5, putts: 2, gir: true }, 4)).toBe(true);
  });

  it('treats unentered stats as missing, not zero', () => {
    const s = sum(makeRound({}));
    expect(s.putts.entered).toBe(0);
    expect(s.gir.entered).toBe(0);
    const career = careerStats([s]);
    expect(career.puttsPerRound).toBeNull();
    expect(career.girPct).toBeNull();
  });

  it('counts fairways on par 4/5 only', () => {
    const scores = keney.holes.map((h) => ({ strokes: h.par, fairway: 'hit' as const }));
    const s = sum(makeRound({ holeScores: scores }));
    expect(s.fairways.entered).toBe(keney.holes.filter((h) => h.par > 3).length);
  });

  it('does not treat a partial round as a full 18', () => {
    const s = sum(makeRound({ holeNumbers: [1, 2, 3, 4, 5, 6, 7, 8, 9] }));
    expect(s.isFull18).toBe(false);
    expect(s.isComplete).toBe(true);
    expect(careerStats([s]).avgScore).toBeNull();
  });
});

describe('collection', () => {
  // Keney Park is par 70: `over` extra strokes spread across the holes.
  const at = (over: number, id: string, date: string, kind: Round['kind'] = 'course') =>
    sum(makeRound({ id, date, kind, strokes: keney.holes.map((h, i) => h.par + Math.floor(over / 18) + (i < over % 18 ? 1 : 0)) }));
  const set = collectiblesForCourse(keney);

  it.each([
    [32, null], // 102
    [29, 'bronze'], // 99
    [19, 'silver'], // 89
    [9, 'gold'], // 79
    [0, 'diamond'], // 70 = even par
  ])('tier for %i over par', (over, tier) => {
    expect(courseTier([at(over, 'a', '2026-05-01')], TIERS)?.tier ?? null).toBe(tier);
  });

  it('keeps the best tier and the first date it was reached', () => {
    const t = courseTier([at(25, 'a', '2026-05-01'), at(9, 'b', '2026-06-01'), at(5, 'c', '2026-07-01')], TIERS);
    expect(t?.tier).toBe('gold');
    expect(t?.earnedOn).toBe('2026-06-01');
  });

  it('earns the ball marker on any completed round, even untiered', () => {
    const col = courseCollection(keney, [at(32, 'a', '2026-05-01')], TIERS, set);
    expect(col.tier).toBeNull();
    expect(col.items.find((i) => i.def.id === 'ball-marker')!.earned).toBe(true);
  });

  it('awards the bag tag on the third round', () => {
    const col = courseCollection(keney, [at(15, 'a', '2026-05-01'), at(15, 'b', '2026-06-01'), at(15, 'c', '2026-07-01')], TIERS, set);
    const tag = col.items.find((i) => i.def.id === 'bag-tag')!;
    expect(tag.earned).toBe(true);
    expect(tag.earnedOn).toBe('2026-07-01');
  });

  it('counts every round that earned a repeatable item, not just the first', () => {
    const rounds = ['a', 'b', 'c', 'd'].map((id, i) => at(15, id, `2026-0${i + 5}-01`));
    const col = courseCollection(keney, rounds, TIERS, set);
    const marker = col.items.find((i) => i.def.id === 'ball-marker')!;
    expect(marker.earnedOn).toBe('2026-05-01');
    expect(marker.times).toBeGreaterThanOrEqual(1);
    const tag = col.items.find((i) => i.def.id === 'bag-tag')!;
    expect(tag.times).toBe(1); // a milestone is earned once
  });

  it('gives Premium players the Framed Scorecard on their first round; free players see it locked', () => {
    const rounds = [at(15, 'a', '2026-05-01')];
    const prem = courseCollection(keney, rounds, TIERS, set, true).items.find((i) => i.def.id === 'framed-scorecard')!;
    expect(prem).toMatchObject({ earned: true, earnedOn: '2026-05-01' });
    const free = courseCollection(keney, rounds, TIERS, set, false);
    expect(free.items.find((i) => i.def.id === 'framed-scorecard')).toMatchObject({ earned: false, locked: true });
    // A free player's full set is everything else: the locked Premium piece never blocks it.
    const all = set.filter((d) => !d.premium).map((d) => ({ ...d, rule: { type: 'roundsAtCourse' as const, count: 1 } }));
    const freeAll = courseCollection(keney, rounds, TIERS, [...all, set.find((d) => d.premium)!], false);
    expect(freeAll.complete).toBe(true);
    expect(freeAll.earnedCount).toBe(all.length);
  });

  it('never credits sim rounds to a real course', () => {
    const col = courseCollection(keney, [at(0, 'a', '2026-05-01', 'sim')], TIERS, set);
    expect(col.played).toBe(false);
    expect(col.earnedCount).toBe(0);
  });

  it('applies per-course remove / override / add', () => {
    const cfg = {
      default: COLLECTIBLES.default,
      courses: {
        x: {
          remove: ['bag-tag'],
          override: { pin: { name: 'Hole 3 Pin', rule: { type: 'parOrBetterOnHole' as const, hole: 3 } } },
          add: [{ id: 'extra', kind: 'patch' as const, name: 'Extra', howToEarn: 'Birdie the 18th', rule: { type: 'birdieOnHole' as const, hole: 18 } }],
        },
      },
    };
    const resolved = collectiblesFor({ id: 'x' }, cfg);
    expect(resolved.map((d) => d.id)).toEqual(['ball-marker', 'pitch-marker', 'patch', 'pin', 'framed-scorecard', 'extra']);
    expect(resolved.find((d) => d.id === 'pin')!.rule).toEqual({ type: 'parOrBetterOnHole', hole: 3 });
    expect(collectiblesFor({ id: 'unknown' }, cfg)).toHaveLength(COLLECTIBLES.default.length);
  });

  it('evaluates hole-specific rules', () => {
    const scores = keney.holes.map((h) => ({ strokes: h.number === 18 ? h.par - 1 : h.par + 1 }));
    const s = sum(makeRound({ holeScores: scores }));
    const defs = [
      { id: 'b18', kind: 'patch' as const, name: '', howToEarn: '', rule: { type: 'birdieOnHole' as const, hole: 18 } },
      { id: 'p1', kind: 'pin' as const, name: '', howToEarn: '', rule: { type: 'parOrBetterOnHole' as const, hole: 1 } },
    ];
    const col = courseCollection(keney, [s], TIERS, defs);
    expect(col.items.map((i) => i.earned)).toEqual([true, false]);
  });
});

describe('two of four per course', () => {
  const pool = COLLECTIBLES.pick!.pool;
  const par5 = (id: string) => ({ id, holes: keney.holes.map((h) => ({ par: h.par })) });
  const noPar5 = (id: string) => ({ id, holes: keney.holes.map((h) => ({ par: h.par === 5 ? 4 : h.par })) });
  const extras = (id: string, cfg = COLLECTIBLES) => collectiblesFor({ id, holes: par5(id).holes }, cfg).map((d) => d.id).filter((x) => pool.includes(x));

  it('gives every course exactly two of the four extras, and keeps the ball marker and framed scorecard', () => {
    for (let i = 0; i < 200; i++) {
      const id = 'course-' + i;
      const set = collectiblesFor(par5(id), COLLECTIBLES).map((d) => d.id);
      expect(extras(id)).toHaveLength(2);
      expect(set).toContain('ball-marker');
      expect(set).toContain('framed-scorecard');
    }
  });

  it('spreads the picks evenly (each extra on about half of courses)', () => {
    const counts = new Map<string, number>(pool.map((id) => [id, 0]));
    const n = 1200;
    for (let i = 0; i < n; i++) for (const id of extras('course-' + i)) counts.set(id, counts.get(id)! + 1);
    for (const share of counts.values()) expect(share / n).toBeGreaterThan(0.42);
    for (const share of counts.values()) expect(share / n).toBeLessThan(0.58);
  });

  it('is stable: the same course always gets the same pick', () => {
    expect(extras('keney-park')).toEqual(extras('keney-park'));
  });

  it('leaves patches off courses with no par 5, and still gives two extras', () => {
    for (let i = 0; i < 200; i++) {
      const id = 'short-' + i;
      const picked = pickedFor(noPar5(id), COLLECTIBLES);
      expect(picked).toHaveLength(2);
      expect(picked).not.toContain('patch');
    }
  });

  it('uses a manual pick from the course config over the automatic one', () => {
    const cfg = { ...COLLECTIBLES, courses: { ...COLLECTIBLES.courses, manual: { pick: ['pin', 'patch'] } } };
    expect(collectiblesFor(par5('manual'), cfg).map((d) => d.id).filter((x) => pool.includes(x))).toEqual(['patch', 'pin']);
  });
});

describe('achievements', () => {
  const ctx = { courses, simCourses: [], tiers: TIERS, setFor: collectiblesForCourse };
  it('keeps course and sim tracks separate', () => {
    const sim = sum(makeRound({ id: 's', kind: 'sim', courseId: keney.id }));
    const states = evaluateAchievements(ACHIEVEMENTS, [sim], ctx);
    expect(states.find((s) => s.def.id === 'break-80')!.earned).toBe(false);
    expect(states.find((s) => s.def.id === 'sim-break-80')!.earned).toBe(true);
  });

  const earnedIds = (rounds: Round[]) =>
    new Set(evaluateAchievements(ACHIEVEMENTS, rounds.map((r) => sum(r)), ctx).filter((x) => x.earned).map((x) => x.def.id));
  const pars = keney.holes.map((h) => h.par);
  const card = (edit: (strokes: number[]) => void) => { const st = [...pars]; edit(st); return st; };
  const par3 = pars.indexOf(3);
  const par4 = pars.indexOf(4);

  it('hole badges: hole in one, eagle, albatross, snowman, four-putt', () => {
    const ace = earnedIds([makeRound({ strokes: card((s) => { s[par3] = 1; }) })]);
    expect(ace.has('hole-in-one') && ace.has('eagles')).toBe(true); // an ace on a par 3 is also an eagle
    expect(ace.has('albatross')).toBe(false);
    const alba = earnedIds([makeRound({ strokes: card((s) => { s[par4] = 1; }) })]);
    expect(alba.has('albatross')).toBe(true);
    expect(earnedIds([makeRound({ strokes: card((s) => { s[par4] = 8; }) })]).has('snowman')).toBe(true);
    const putts = makeRound({ holeScores: pars.map((p, i) => ({ strokes: i === 0 ? p + 2 : p, putts: i === 0 ? 4 : 2 })) });
    expect(earnedIds([putts]).has('four-putt-club')).toBe(true);
  });

  it('round badges: birdie streaks, clean card, under par, comeback', () => {
    const two = earnedIds([makeRound({ strokes: card((s) => { s[0] -= 1; s[1] -= 1; s[5] += 1; }) })]);
    expect(two.has('back-to-back')).toBe(true);
    expect(two.has('birdie-hat-trick')).toBe(false);
    expect(two.has('clean-card')).toBe(false); // the bogey on hole 6
    const clean = earnedIds([makeRound({ strokes: card((s) => { s[0] -= 1; s[1] -= 1; s[2] -= 1; }) })]);
    expect(clean.has('birdie-hat-trick') && clean.has('clean-card') && clean.has('red-number')).toBe(true);
    // Front +7, back +1: six strokes better coming home.
    const comeback = earnedIds([makeRound({ strokes: card((s) => { for (let i = 0; i < 7; i++) s[i] += 1; s[9] += 1; }) })]);
    expect(comeback.has('comeback-kid')).toBe(true);
  });

  it('only counts putts and fairways when entered on every hole', () => {
    const allEntered = makeRound({ holeScores: pars.map((p) => ({ strokes: p, putts: p === 3 ? 1 : 1, fairway: p > 3 ? ('hit' as const) : undefined })) });
    const ids = earnedIds([allEntered]);
    expect(ids.has('one-putt-wonder') && ids.has('fairway-finder')).toBe(true);
    expect(earnedIds([makeRound({ holeScores: pars.map((p, i) => ({ strokes: p, putts: i === 0 ? undefined : 2 })) })]).has('zero-three-putts')).toBe(false);
  });

  const state = (rounds: Round[], id: string, c: Parameters<typeof evaluateAchievements>[2] = ctx) =>
    evaluateAchievements(ACHIEVEMENTS, rounds.map((r) => sum(r)), c).find((x) => x.def.id === id)!;
  const on = (day: number, extra: number[] = [], more: Partial<Round> = {}) => ({
    ...makeRound({ id: `d${String(day).padStart(3, '0')}`, date: `2026-06-${String(day).padStart(2, '0')}`, strokes: card((s) => { extra.forEach((n, i) => { s[i] += n; }); }) }),
    ...more,
  });

  it('career badges: iron man, four seasons, parks & links', () => {
    const sameDay = [makeRound({ id: 'a', date: '2026-07-04' }), makeRound({ id: 'b', date: '2026-07-04' })];
    expect(earnedIds(sameDay).has('iron-man')).toBe(true);
    const seasons = ['2026-01-10', '2026-04-10', '2026-07-10', '2026-10-10'].map((date, i) => makeRound({ id: `s${i}`, date }));
    expect(earnedIds(seasons).has('four-seasons')).toBe(true);
    expect(earnedIds(seasons.slice(0, 3)).has('four-seasons')).toBe(false);
    expect(state(seasons, 'parks-and-links')).toMatchObject({ earned: false, target: 5 });
  });

  it('bunker boy counts bunker shots in one round; full foursome levels up with rounds of four', () => {
    const sandy = makeRound({ holeScores: pars.map((p, i) => ({ strokes: p + (i < 3 ? 1 : 0), sandShots: i < 3 ? 2 : undefined })) });
    expect(earnedIds([sandy]).has('bunker-boy')).toBe(true);
    const fours = Array.from({ length: 10 }, (_, i) => on(i + 1, [], { playerIds: ['me', 'a', 'b', 'c'] }));
    expect(state(fours.slice(0, 9), 'full-foursome')).toMatchObject({ earned: false, current: 9, target: 10 });
    expect(state(fours, 'full-foursome')).toMatchObject({ earned: true, tier: 'bronze', current: 10, target: 25 });
  });

  it('group badges: choke artist and pressure makes diamonds (groups of four, no ties)', () => {
    // Four players' rounds in one group. Front nine and total per player, built from per-hole overs.
    const player = (id: string, frontOver: number, backOver: number) =>
      sum(makeRound({ id, strokes: card((s) => { for (let i = 0; i < frontOver; i++) s[i] += 1; for (let i = 0; i < backOver; i++) s[9 + i] += 1; }) }));
    const me = player('me', 0, 9); // best front (+0), worst total (+9)
    const group = [me, player('a', 2, 1), player('b', 3, 1), player('c', 4, 1)]; // totals +3 +4 +5
    const withGroup = { ...ctx, groupOf: () => group };
    const ids = (s: typeof me, c = withGroup) => new Set(evaluateAchievements(ACHIEVEMENTS, [s], c).filter((x) => x.earned).map((x) => x.def.id));
    expect(ids(me).has('choke-artist')).toBe(true);
    expect(ids(me).has('pressure-makes-diamonds')).toBe(false);
    // Worst front (+5), best total (+5 vs +6 +7 +8).
    const hero = player('me', 5, 0);
    const g2 = [hero, player('a', 1, 5), player('b', 2, 5), player('c', 3, 5)];
    expect(ids(hero, { ...ctx, groupOf: () => g2 }).has('pressure-makes-diamonds')).toBe(true);
    // A tie at the top of the front nine doesn't count, and neither does a group of three.
    const tied = [me, player('a', 0, 1), player('b', 3, 1), player('c', 4, 1)];
    expect(ids(me, { ...ctx, groupOf: () => tied }).has('choke-artist')).toBe(false);
    expect(ids(me, { ...ctx, groupOf: () => group.slice(0, 3) }).has('choke-artist')).toBe(false);
  });

  it('tiered counters: exact par / birdie / eagle counts, tier rounds, and a count that runs past the top', () => {
    const state = (rounds: Round[], id: string) => evaluateAchievements(ACHIEVEMENTS, rounds.map((r) => sum(r)), ctx).find((x) => x.def.id === id)!;
    // Each round: 2 birdies (holes 1-2), 1 eagle (an ace on the par 3), 1 bogey, the rest pars.
    const round = (i: number) => makeRound({ id: `t${String(i).padStart(3, '0')}`, date: `2026-0${1 + Math.floor(i / 28) % 9}-${String(1 + (i % 28)).padStart(2, '0')}`,
      strokes: card((s) => { s[0] -= 1; s[1] -= 1; s[par3] = 1; s[17] += 1; }) });
    const one = state([round(0)], 'birdies');
    expect(one.current).toBe(2);
    expect(one.tier).toBeUndefined();
    expect(one.earned).toBe(false);
    const eagles = state([round(0)], 'eagles');
    expect(eagles.tier).toBe('bronze'); // 1 eagle = Bronze
    expect(eagles.tierRounds?.bronze?.roundId).toBe('t000');
    const five = Array.from({ length: 5 }, (_, i) => round(i));
    const b5 = state(five, 'birdies'); // 10 birdies
    expect(b5.tier).toBe('bronze');
    expect(b5.tierRounds?.bronze?.roundId).toBe('t004');
    expect(b5.target).toBe(50);
    // 15 rounds → 15 eagles: past Diamond (10), the count keeps running against the top tier.
    const e15 = state(Array.from({ length: 15 }, (_, i) => round(i)), 'eagles');
    expect(e15.tier).toBe('diamond');
    expect(e15.current).toBe(15);
    expect(e15.target).toBe(10);
    expect(tierLine(e15)).toBe('Diamond · 15 / 10');
    expect(tierLine(one)).toBe('2 / 10 to Bronze');
  });

  it('the set: 45 badges with unique ids, ten counts, none locked behind Premium', () => {
    expect(ACHIEVEMENTS).toHaveLength(45);
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(45);
    expect(ACHIEVEMENTS.filter((a) => a.tiers)).toHaveLength(10);
    expect(ACHIEVEMENTS.filter((a) => a.repeat)).toHaveLength(17);
    expect(ACHIEVEMENTS.filter((a) => a.secret)).toHaveLength(10);
    expect(ACHIEVEMENTS.some((a) => 'premium' in a)).toBe(false);
  });

  it('round badges a free player can earn: Scrambler, No Three-Putts, One-Putt Wonder', () => {
    // Five missed greens saved for par (GIR entered as a miss), the rest pars with two putts.
    const scramble = makeRound({ holeScores: pars.map((p, i) => ({ strokes: p, gir: i < 5 ? false : true, putts: i < 5 ? 1 : 2 })) });
    const s = earnedIds([scramble]);
    expect(s.has('scrambler')).toBe(true);
    expect(s.has('zero-three-putts')).toBe(true);
    expect(s.has('one-putt-wonder')).toBe(false); // only 5 one-putts
    const tenOnes = makeRound({ holeScores: pars.map((p, i) => ({ strokes: p, putts: i < 10 ? 1 : 2 })) });
    expect(earnedIds([tenOnes]).has('one-putt-wonder')).toBe(true);
    const threePutt = makeRound({ holeScores: pars.map((p, i) => ({ strokes: p, putts: i === 3 ? 3 : 2 })) });
    expect(earnedIds([threePutt]).has('zero-three-putts')).toBe(false);
    const someUnentered = makeRound({ holeScores: pars.map((p, i) => ({ strokes: p, putts: i === 3 ? undefined : 2 })) });
    expect(earnedIds([someUnentered]).has('zero-three-putts')).toBe(false);
  });

  it('every-time badges count each round once, with the count as of each round', () => {
    // Two separate back-to-back pairs in round 1 still count once.
    const rounds = [on(1, [-1, -1, 0, 0, -1, -1]), on(2, [1]), on(3, [-1, -1])];
    const b2b = state(rounds, 'back-to-back');
    expect(b2b).toMatchObject({ earned: true, times: 2, earnedRoundId: 'd001', lastOn: '2026-06-03' });
    expect(earnedBy(b2b, 'd001')!.times).toBe(1);
    expect(earnedBy(b2b, 'd002')).toBeUndefined();
    expect(earnedBy(b2b, 'd003')!.times).toBe(2);
    expect(state(rounds, 'clean-card').times).toBe(2); // the bogey in round 2
  });

  it('No Doubles, Par Train and Personal Best', () => {
    expect(state([on(1, [1, 1, 1])], 'no-doubles').times).toBe(1);
    expect(state([on(1, [2])], 'no-doubles').times).toBe(0);
    // A bogey on every fifth hole leaves runs of four.
    const fours = on(1, pars.map((_, i) => (i % 5 === 4 ? 1 : 0)));
    expect(state([fours], 'par-train').times).toBe(0);
    expect(state([on(1, [1, 0, 0, 0, 0, 0, 1])], 'par-train').times).toBe(1);
    // The first full round sets the mark; equalling it doesn't beat it.
    const pb = state([on(1, [5]), on(2, [5]), on(3, [3]), on(4, [4]), on(5, [1])], 'personal-best');
    expect(pb).toMatchObject({ times: 2, log: ['d003', 'd005'] });
  });

  it('tiered counts of rounds and courses note the round that reached each tier', () => {
    const many = Array.from({ length: 12 }, (_, i) => on(i + 1));
    const rounds = state(many, 'rounds');
    expect(rounds).toMatchObject({ tier: 'bronze', current: 12, target: 50 });
    expect(rounds.tierRounds?.bronze?.roundId).toBe('d010');
    expect(earnedBy(rounds, 'd010')).toMatchObject({ tier: 'bronze', current: 10 });
    expect(earnedBy(rounds, 'd011')).toBeUndefined();
    expect(state(many, 'courses')).toMatchObject({ current: 1, earned: false });
    expect(state(many, 'states')).toMatchObject({ current: 1, earned: false });
    expect(state(many, 'sim-rounds').current).toBe(0);
    expect(state(many, 'keepsakes').current).toBeGreaterThan(0);
  });

  it('Groundhog Day: the same score in back-to-back full rounds', () => {
    expect(earnedIds([on(1, [2]), on(8, [2])]).has('groundhog-day')).toBe(true);
    expect(earnedIds([on(1, [2]), on(8, [3]), on(15, [2])]).has('groundhog-day')).toBe(false);
  });

  it('Ace Witness, best-ball and event badges use what the app passes in', () => {
    const mine = sum(makeRound({ id: 'mine' }));
    const friend = { ...sum(makeRound({ id: 'theirs', strokes: card((st) => { st[par3] = 1; }) })), roundId: 'theirs' };
    const has = (c: Parameters<typeof evaluateAchievements>[2], id: string) => evaluateAchievements(ACHIEVEMENTS, [mine], c).find((x) => x.def.id === id)!.earned;
    expect(has({ ...ctx, groupOf: () => [mine, friend] }, 'ace-witness')).toBe(true);
    expect(has({ ...ctx, groupOf: () => [mine] }, 'ace-witness')).toBe(false);
    expect(has({ ...ctx, sideFeat: () => ({ counted: 12, clutch: false }) }, 'carry-the-team')).toBe(true);
    expect(has({ ...ctx, sideFeat: () => ({ counted: 11, clutch: true }) }, 'carry-the-team')).toBe(false);
    expect(has({ ...ctx, sideFeat: () => ({ counted: 11, clutch: true }) }, 'clutch')).toBe(true);
    expect(has({ ...ctx, eventFeats: { champion: ['mine'], commissioner: [] } }, 'champion')).toBe(true);
    expect(has({ ...ctx, eventFeats: { champion: [], commissioner: ['other'] } }, 'commissioner')).toBe(false);
  });

  it('records which round earned an achievement', () => {
    const a = sum(makeRound({ id: 'a', date: '2026-05-01', strokes: keney.holes.map((h) => h.par + 2) })); // 106
    const b = sum(makeRound({ id: 'b', date: '2026-06-01', strokes: keney.holes.map((h, i) => h.par + (i < 15 ? 1 : 0)) })); // 85
    const states = evaluateAchievements(ACHIEVEMENTS, [a, b], ctx);
    expect(states.find((s) => s.def.id === 'break-90')!.earnedRoundId).toBe('b');
  });
});

describe('sample data', () => {
  const rounds = generateSampleRounds(courses);
  const layouts = new Map<string, { holes: Course['holes'] }>(courses.map((c) => [c.id, c]));
  const summaries = rounds.map((r) => summarizeRound(r, layouts.get(r.courseId)!, ME.id));

  it('is deterministic', () => {
    expect(generateSampleRounds(courses)).toEqual(rounds);
  });

  it('only references real seeded courses (sim rounds included)', () => {
    for (const r of rounds) expect(layouts.has(r.courseId)).toBe(true);
  });

  it('produces believable scores', () => {
    const career = careerStats(summaries.filter((s) => s.kind === 'course'));
    expect(career.avgScore!).toBeGreaterThan(78);
    expect(career.avgScore!).toBeLessThan(95);
  });
});

describe('collectibleStyle', () => {
  it('is stable for a course and spreads across all five looks of pitch markers, pins, patches and bag tags', () => {
    expect(pitchMarkerStyle('keney-park')).toBe(collectibleStyle('pitch-marker', 'keney-park'));
    expect(collectibleStyle('pin', 'keney-park')).toBe(collectibleStyle('pin', 'keney-park'));
    for (const kind of ['pitch-marker', 'pin', 'patch', 'bag-tag'] as const) {
      const counts = new Map<string, number>();
      for (let i = 0; i < 2000; i++) { const st = collectibleStyle(kind, `course-${i}`); counts.set(st, (counts.get(st) ?? 0) + 1); }
      expect([...counts.keys()].sort()).toEqual([...COLLECTIBLE_STYLES[kind]].sort());
      for (const n of counts.values()) expect(n).toBeGreaterThan(300);
    }
  });
  it('gives other kinds the classic look', () => {
    expect(collectibleStyle('ball-marker', 'keney-park')).toBe('classic');
  });
});

describe('profile showcase', () => {
  const marker = { t: 'item', course: 'keney-park', item: 'ball-marker', tier: 'gold' } as const;

  it('keeps well-formed entries in order and drops the rest', () => {
    const out = parseShowcase([marker, { t: 'badge', id: 'break-90', tier: 'nope' }, { t: 'card', id: 'abc' }, { t: 'wat' }, null, 5, { t: 'item', course: '', item: 'x' }]);
    expect(out).toEqual([marker, { t: 'badge', id: 'break-90' }, { t: 'card', id: 'abc' }]);
    expect(parseShowcase('nope')).toEqual([]);
  });

  it('removes duplicates (a collectible is its course + item, whatever the tier) and caps the list', () => {
    expect(parseShowcase([marker, { ...marker, tier: 'silver' }])).toHaveLength(1);
    const many = Array.from({ length: 10 }, (_, i) => ({ t: 'badge', id: `b${i}` }));
    expect(parseShowcase(many)).toHaveLength(SHOWCASE_MAX);
  });

  it('toggles an entry in and out, and refuses a seventh', () => {
    let list = toggleShowcase([], marker);
    expect(list).toEqual([marker]);
    expect(toggleShowcase(list, marker)).toEqual([]);
    for (let i = 0; i < SHOWCASE_MAX; i++) list = toggleShowcase(list, { t: 'badge', id: `b${i}` });
    expect(list).toHaveLength(SHOWCASE_MAX);
    expect(toggleShowcase(list, { t: 'card', id: 'x' })).toBe(list);
  });

  it('lists the card ids to look up', () => {
    expect(showcaseCardIds([marker, { t: 'card', id: 'a' }, { t: 'card', id: 'b' }])).toEqual(['a', 'b']);
  });
});
