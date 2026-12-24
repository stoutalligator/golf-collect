import { describe, expect, it } from 'vitest';

import seed from '@/data/seed/courses.ct.json';

import { allowedStatsRange, analytics, DEFAULT_STATS_RANGE, handicapHistory, handicapIndex, handicapProjection, handicapWindow, isStatsRange, pastYears, rangeAverage, rangeLabel, recentRounds, roundsInWindow, scoreDifferential, trendDelta } from './analytics';
import { summarizeRound } from './stats';
import type { Course, HoleScore, Round } from './types';

const courses = seed.courses as Course[];
const keney = courses.find((c) => c.id === 'keney-park')!;

function round(id: string, date: string, holeScores: HoleScore[]): Round {
  return {
    id, kind: 'course', courseId: keney.id, date, status: 'complete', holeNumbers: keney.holes.map((h) => h.number),
    playerIds: ['me'], scores: { me: holeScores }, createdAt: `${date}T00:00:00Z`,
  };
}
const par = (over: (par: number, i: number) => Partial<HoleScore> = () => ({})) =>
  keney.holes.map((h, i) => ({ strokes: h.par, ...over(h.par, i) }));
const sum = (r: Round) => summarizeRound(r, keney, 'me');

describe('handicap', () => {
  it('computes a score differential', () => {
    expect(scoreDifferential(85, 70.1, 120)).toBe(14);
  });

  it('needs at least 3 scores and follows the WHS table', () => {
    expect(handicapIndex([10, 12])).toBeNull();
    expect(handicapIndex([10, 12, 14])).toBe(8); // lowest 1, −2
    expect(handicapIndex([10, 12, 14, 9, 11, 13])).toBe(8.5); // avg lowest 2 (9,10), −1
  });

  it('uses only the most recent 20 (lowest 8)', () => {
    const diffs = [0, 0, 0, ...Array.from({ length: 20 }, (_, i) => 10 + i)];
    expect(handicapIndex(diffs)).toBe(13.5); // 10..17 → 13.5; the three old zeros drop off
  });
});

describe('handicap window', () => {
  it('needs 3 rounds and grows to a window of 20 with the lowest 8 counting', () => {
    expect(handicapWindow([10, 12], 1)).toBeNull();
    expect(handicapWindow([10, 12, 14], 2)).toEqual({ start: 0, size: 3, use: 1, counts: false }); // lowest 1 is the 10
    const diffs = Array.from({ length: 25 }, (_, i) => 30 - i);   // getting better every round
    expect(handicapWindow(diffs, 24)).toEqual({ start: 5, size: 20, use: 8, counts: true });  // the newest is the lowest
    expect(handicapWindow(diffs, 19)).toEqual({ start: 0, size: 20, use: 8, counts: true });
  });

  it('says whether this round counts toward the index at that point', () => {
    const diffs = [10, 12, 14, 9, 11, 13];            // lowest 2 of 6 count: 9 and 10
    expect(handicapWindow(diffs, 3)?.counts).toBe(true);   // the 9
    expect(handicapWindow(diffs, 5)?.counts).toBe(false);  // the 13
    expect(handicapWindow(diffs, 0)).toBeNull();
  });

  it('a round counts exactly when it is among the lowest in its window', () => {
    const diffs = [14, 9, 18, 11, 7, 16, 12, 10, 13, 8, 15, 6, 17, 19, 5, 20, 9.4, 11.4, 12.4, 8.4, 7.4, 10.4, 4.4, 21];
    for (let i = 2; i < diffs.length; i++) {
      const w = handicapWindow(diffs, i)!;
      const inWindow = diffs.slice(w.start, i + 1);
      const threshold = [...inWindow].sort((a, b) => a - b)[w.use - 1];   // the highest differential that still counts
      expect(w.size).toBe(inWindow.length);
      expect(w.counts, `round ${i}`).toBe(diffs[i] <= threshold);          // no ties in this data
    }
  });
});

describe('analytics', () => {
  it('par-type averages and scoring use every hole', () => {
    const a = analytics([sum(round('a', '2026-06-01', par((p) => ({ strokes: p === 3 ? 4 : p }))))]);
    const p3 = a.parTypes.find((t) => t.par === 3)!;
    expect(p3.avgToPar).toBe(1);
    expect(a.parTypes.find((t) => t.par === 4)!.avgToPar).toBe(0);
    expect(a.scoring.bogeys).toBe(p3.holes);
  });

  it('leaves optional stats null when never entered', () => {
    const a = analytics([sum(round('a', '2026-06-01', par()))]);
    expect(a.putting.perRound).toBeNull();
    expect(a.driving.pct).toBeNull();
    expect(a.scrambling.pct).toBeNull();
    expect(a.penaltiesPer18).toBeNull();
  });

  it('putting, GIR and scrambling', () => {
    // Every hole: par with 2 putts (GIR) except hole 1: par with 1 putt after missing the green (a save).
    const a = analytics([sum(round('a', '2026-06-01', par((_, i) => ({ putts: i === 0 ? 1 : 2 }))))]);
    expect(a.putting.perRound).toBeCloseTo(35);
    expect(a.approach.hit).toBe(17);
    expect(a.scrambling).toEqual({ chances: 1, saves: 1, pct: 1 });
    expect(a.putting.perGir).toBe(2);
  });

  it('keeps the trend in date order and picks the best', () => {
    const r1 = sum(round('a', '2026-07-01', par((p, i) => ({ strokes: p + (i < 10 ? 1 : 0) }))));
    const r2 = sum(round('b', '2026-06-01', par((p, i) => ({ strokes: p + (i < 5 ? 1 : 0) }))));
    const a = analytics([r1, r2]);
    expect(a.trend.map((t) => t.roundId)).toEqual(['b', 'a']);
    expect(a.best?.roundId).toBe('b');
    expect(recentRounds([r1, r2], 1).map((s) => s.roundId)).toEqual(['a']);
  });

  it('takes GIR from the green result and counts green misses by direction', () => {
    const r = sum(round('g', '2026-07-01', par((p, i) => ({
      // Hole 1 hit, 2 short, 3 short, 4 left; hole 5 has 2 putts on par (derived GIR); the green result wins over putts.
      ...(i === 0 ? { green: 'hit' as const } : i < 3 ? { green: 'short' as const } : i === 3 ? { green: 'left' as const, putts: 1, strokes: p - 1 } : i === 4 ? { putts: 2 } : {}),
    }))));
    const a = analytics([r]);
    expect(a.approach.entered).toBe(5);
    expect(a.approach.hit).toBe(2); // hole 1 (green hit) + hole 5 (derived from putts); hole 4's birdie is still a missed green
    expect(a.approach.misses).toEqual({ entered: 3, recorded: 4, left: 1, right: 0, short: 2, long: 0 });
  });

  it('filters rounds to a stats window', () => {
    const today = '2026-11-27';
    const rs = [['a', '2024-05-01'], ['b', '2025-11-27'], ['c', '2025-11-28'], ['d', '2026-01-02'], ['e', '2026-11-20']]
      .map(([id, d]) => sum(round(id, d, par())));
    const ids = (w: Parameters<typeof roundsInWindow>[1]) => roundsInWindow(rs, w, today).map((s) => s.roundId);
    expect(ids({ kind: 'last', n: 2 })).toEqual(['d', 'e']);
    expect(ids({ kind: 'ytd' })).toEqual(['d', 'e']);
    expect(ids({ kind: '12m' })).toEqual(['c', 'd', 'e']); // a year ago today is outside
    expect(ids({ kind: 'year', year: 2025 })).toEqual(['b', 'c']);
    expect(ids({ kind: 'all' })).toHaveLength(5);
    expect(pastYears(rs, today)).toEqual([2025, 2024]);
  });

  it('one shared average per Stats range', () => {
    const r = (id: string, d: string, over: number) => sum(round(id, d, par((p, i) => ({ strokes: p + (i < over ? 1 : 0) }))));
    const rs = [r('a', '2025-06-01', 10), r('b', '2026-03-01', 4), r('c', '2026-11-01', 2)]; // 80, 74, 72 on a par-70
    const today = '2026-11-27';
    expect(rangeAverage(rs, 'all', today)).toBeCloseTo(75.33, 1);
    expect(rangeAverage(rs, 'ytd', today)).toBe(73);
    expect(rangeAverage(rs, 'y2025', today)).toBe(80);
    expect(rangeAverage(rs, 'last10', today)).toBeCloseTo(75.33, 1);
    expect(rangeLabel('12m')).toBe('Last 12 months');
    expect(rangeLabel('y2025')).toBe('2025');
    expect(isStatsRange('y2025') && isStatsRange('last20') && !isStatsRange('last5')).toBe(true);
  });

  it('free players get All time only; a saved Premium range falls back and returns on upgrade', () => {
    expect(DEFAULT_STATS_RANGE).toBe('all');
    expect(allowedStatsRange('all', false)).toBe('all');
    expect(allowedStatsRange('ytd', false)).toBe('all');
    expect(allowedStatsRange('last20', false)).toBe('all');
    expect(allowedStatsRange('y2025', false)).toBe('all');
    expect(allowedStatsRange('last20', true)).toBe('last20');
  });

  it('trend delta compares the newer half to the older half', () => {
    expect(trendDelta([90, 90, 80, 80])).toBe(-10);
    expect(trendDelta([90, 80])).toBeNull();
  });
});

describe('handicap history and projection', () => {
  it('records the index after each rated round, from the third', () => {
    const diffs = [20, 18, 16, 15, 14].map((value, i) => ({ roundId: `r${i}`, date: `2026-05-0${i + 1}`, value }));
    const h = handicapHistory(diffs);
    expect(h.map((p) => p.roundId)).toEqual(['r2', 'r3', 'r4']);
    expect(h[0].index).toBe(handicapIndex([20, 18, 16]));
  });

  it('projects a falling index downwards, with a range around it', () => {
    const falling = [16, 15.6, 15.1, 14.8, 14.2, 13.9, 13.5, 13.0];
    const p = handicapProjection(falling, 5)!;
    expect(p.perRound).toBeLessThan(0);
    expect(p.index).toBeLessThan(13.0);
    expect(p.low).toBeLessThanOrEqual(p.index);
    expect(p.high).toBeGreaterThanOrEqual(p.index);
  });

  it('a flat index stays put; too little history gives no projection', () => {
    const p = handicapProjection([10, 10, 10, 10, 10, 10], 5)!;
    expect(p.index).toBe(10);
    expect(p.high - p.low).toBeCloseTo(0.6, 5); // minimum range ±0.3
    expect(handicapProjection([10, 9, 8, 7, 6])).toBeNull();
  });
});

