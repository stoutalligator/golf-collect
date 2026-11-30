import { describe, expect, it } from 'vitest';

import { eclecticCard, eclecticChanges, totalEclecticImprovements } from './eclectic';
import type { RoundSummary } from './stats';
import type { Course } from './types';

const pars = [4, 4, 3, 5, 4, 4, 3, 5, 4, 4, 4, 3, 5, 4, 4, 3, 5, 4];
const course18 = { id: 'c18', holes: pars.map((par, i) => ({ number: i + 1, par, handicap: i + 1 })) } as Pick<Course, 'id' | 'holes'>;
const course9 = { id: 'c9', holes: pars.slice(0, 9).map((par, i) => ({ number: i + 1, par, handicap: i + 1 })) } as Pick<Course, 'id' | 'holes'>;

const round = (roundId: string, date: string, courseId: string, scores: (number | undefined)[], extra: Partial<RoundSummary> = {}): RoundSummary =>
  ({
    roundId, date, courseId, kind: 'course', isComplete: true,
    results: scores.map((strokes, i) => ({ hole: { number: i + 1, par: pars[i % 18], handicap: i + 1 }, score: { strokes }, toPar: (strokes ?? 0) - pars[i % 18], gir: undefined })),
    ...extra,
  }) as unknown as RoundSummary;

describe('eclectic card', () => {
  it('keeps your best on each hole with the date, and counts improvements', () => {
    const first = round('r1', '2026-05-12', 'c18', [8, 5, 4, 6, 5, 5, 4, 6, 5, 5, 5, 4, 6, 5, 5, 4, 6, 5]);
    const second = round('r2', '2026-08-21', 'c18', [6, 6, 3, 6, 5, 4, 4, 7, 5, 5, 5, 4, 6, 5, 5, 4, 6, 5]);
    const card = eclecticCard(course18, [second, first]);
    expect(card.holes[0]).toMatchObject({ best: 6, date: '2026-08-21', roundId: 'r2', improvements: 1 });
    expect(card.holes[1]).toMatchObject({ best: 5, date: '2026-05-12' }); // a worse score later doesn't replace it
    expect(card.holes[3]).toMatchObject({ best: 6, date: '2026-05-12', improvements: 0 }); // a tie keeps the first date
    expect(card.firstTotal).toBe(93);
    expect(card.total).toBe(89); // 8→6, 4→3, 5→4
    expect(card.toPar).toBe(89 - pars.reduce((a, b) => a + b, 0));
    expect(card.improvements).toBe(3);
    expect(card.rounds).toBe(2);
    expect(eclecticChanges(course18, [first, second], 'r2').map((c) => [c.number, c.was, c.now])).toEqual([[1, 8, 6], [3, 4, 3], [6, 5, 4]]);
  });

  it('ignores sims, scrambles, unfinished rounds and other courses; total waits for every hole', () => {
    const nine = round('r1', '2026-05-01', 'c18', [4, 4, 3, 5, 4, 4, 3, 5, 4]); // front nine only
    const sim = round('s', '2026-05-02', 'c18', Array(18).fill(3), { kind: 'sim' });
    const scramble = round('t', '2026-05-03', 'c18', Array(18).fill(3), { kind: 'scramble' });
    const live = round('a', '2026-05-04', 'c18', Array(18).fill(3), { isComplete: false });
    const elsewhere = round('o', '2026-05-05', 'other', Array(18).fill(3));
    const card = eclecticCard(course18, [nine, sim, scramble, live, elsewhere]);
    expect(card.rounds).toBe(1);
    expect(card.holes[0].best).toBe(4);
    expect(card.holes[9].best).toBeNull();
    expect(card.total).toBeNull();
    expect(card.firstTotal).toBeNull();
  });

  it('folds a 9-hole course played twice onto its nine holes; unentered holes are skipped', () => {
    const twice = round('r1', '2026-06-01', 'c9', [5, 5, 4, 6, 5, 5, 4, 6, 5, 4, 5, 3, 6, 5, 5, undefined, 6, 5]);
    const card = eclecticCard(course9, [twice]);
    expect(card.holes).toHaveLength(9);
    expect(card.holes[0].best).toBe(4); // 10th = hole 1 again
    expect(card.holes[2].best).toBe(3);
    expect(card.holes[6].best).toBe(4); // 16th not entered: hole 7 keeps its first score
    expect(card.improvements).toBe(2); // within one round, the second pass beat the first on holes 1 and 3
  });

  it('adds improvements across courses (Card Sharp)', () => {
    const a1 = round('a1', '2026-05-01', 'c18', Array(18).fill(6));
    const a2 = round('a2', '2026-06-01', 'c18', [5, 5, ...Array(16).fill(6)]);
    const b1 = round('b1', '2026-05-01', 'c9', Array(9).fill(6));
    const b2 = round('b2', '2026-06-01', 'c9', [5, ...Array(8).fill(6)]);
    expect(totalEclecticImprovements([course18, course9], [a1, a2, b1, b2])).toBe(3);
  });
});
