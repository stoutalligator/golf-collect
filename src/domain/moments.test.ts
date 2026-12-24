import { describe, expect, it } from 'vitest';

import { TIERS } from '@/data/config/game';

import { itemMoments, tierMoments } from './moments';
import type { RoundSummary } from './stats';

const course = { holes: [{ number: 1, par: 4, handicap: 2 }, { number: 2, par: 5, handicap: 1 }] } as never;

/** A round with these strokes on holes 1 and 2, and this total. */
const round = (roundId: string, date: string, total: number, one: number, two: number) => ({
  roundId, date, strokes: total, toPar: total - 72, isFull18: true,
  results: [
    { hole: { number: 1, par: 4 }, score: { strokes: one }, toPar: one - 4 },
    { hole: { number: 2, par: 5 }, score: { strokes: two }, toPar: two - 5 },
  ],
}) as unknown as RoundSummary;

const rounds = [round('a', '2026-06-14', 96, 5, 6), round('b', '2026-08-23', 85, 3, 5), round('c', '2026-09-20', 88, 4, 3)];

describe('itemMoments', () => {
  it('finds the hole and every round that earned it', () => {
    const list = itemMoments(course, rounds, { type: 'birdieAtCourse' }, TIERS);
    expect(list.map((m) => [m.roundId, m.hole?.number])).toEqual([['b', 1], ['c', 2]]);
  });

  it('uses the hole the rule names', () => {
    const list = itemMoments(course, rounds, { type: 'parOrBetterOnHole', hole: 2 }, TIERS);
    expect(list.map((m) => [m.roundId, m.hole?.strokes])).toEqual([['b', 5], ['c', 3]]);
  });

  it('lists the visits behind a round-count piece', () => {
    expect(itemMoments(course, rounds, { type: 'roundsAtCourse', count: 3 }, TIERS).map((m) => m.total)).toEqual([96, 85, 88]);
  });
});

describe('tierMoments', () => {
  it('gives each tier the first round that reached it', () => {
    const t = tierMoments(rounds, TIERS);
    expect([t.bronze?.roundId, t.silver?.roundId, t.gold, t.diamond]).toEqual(['a', 'b', undefined, undefined]);
  });
});
