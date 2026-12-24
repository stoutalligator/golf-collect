import { describe, expect, it } from 'vitest';

import { segmentText, sideGameResult, sideGamesFor, sideLeaders, sideStandings } from './sideGames';

const card = (playerId: string, scores: (number | null)[], strokes?: number[]) => ({ playerId, scores, strokes });
const par4 = (n: number) => Array<number>(n).fill(4);

describe('sideGamesFor', () => {
  it('offers only games that fit the group', () => {
    expect(sideGamesFor(1, 18)).toEqual([]);
    expect(sideGamesFor(2, 18)).toEqual(['skins', 'stableford', 'match', 'nassau']);
    expect(sideGamesFor(3, 18)).toEqual(['skins', 'stableford', 'nines']);
    expect(sideGamesFor(4, 18)).toEqual(['skins', 'stableford', 'nassau']);
    expect(sideGamesFor(2, 9)).toEqual(['skins', 'stableford', 'match']);
  });
});

describe('skins', () => {
  it('carries tied holes to the next outright winner', () => {
    const r = sideGameResult({ game: 'skins', basis: 'gross', players: ['a', 'b'] }, [card('a', [4, 4, 3, 5]), card('b', [4, 4, 4, 5])], par4(4));
    expect(r.skinWinners).toEqual(['tie', 'tie', 'a', 'tie']);
    expect(r.totals).toEqual({ a: 3, b: 0 });
    expect(r.carry).toBe(1);
  });

  it('waits for everyone, unless the round is over', () => {
    const cards = [card('a', [4, 3]), card('b', [5, null])];
    const sg = { game: 'skins' as const, basis: 'gross' as const, players: ['a', 'b'] };
    expect(sideGameResult(sg, cards, par4(2)).thru).toBe(1);
    expect(sideGameResult(sg, cards, par4(2), true).totals.a).toBe(2);
  });

  it('uses strokes only when net', () => {
    const cards = [card('a', [5], [1]), card('b', [5])];
    expect(sideGameResult({ game: 'skins', basis: 'gross', players: ['a', 'b'] }, cards, par4(1)).skinWinners).toEqual(['tie']);
    expect(sideGameResult({ game: 'skins', basis: 'net', players: ['a', 'b'] }, cards, par4(1)).skinWinners).toEqual(['a']);
  });
});

describe('stableford', () => {
  it('scores eagle 4, birdie 3, par 2, bogey 1, worse 0', () => {
    const r = sideGameResult({ game: 'stableford', basis: 'gross', players: ['a'] }, [card('a', [2, 3, 4, 5, 7])], par4(5));
    expect(r.totals.a).toBe(10);
  });
});

describe('nines', () => {
  const nines = (a: number, b: number, c: number) =>
    sideGameResult({ game: 'nines', basis: 'gross', players: ['a', 'b', 'c'] }, [card('a', [a]), card('b', [b]), card('c', [c])], par4(1)).totals;

  it('splits nine points, sharing tied places', () => {
    expect(nines(3, 4, 5)).toEqual({ a: 5, b: 3, c: 1 });
    expect(nines(4, 4, 5)).toEqual({ a: 4, b: 4, c: 1 });
    expect(nines(4, 5, 5)).toEqual({ a: 5, b: 2, c: 2 });
    expect(nines(4, 4, 4)).toEqual({ a: 3, b: 3, c: 3 });
  });
});

describe('match and Nassau', () => {
  it('ends a match once it is out of reach', () => {
    const r = sideGameResult({ game: 'match', basis: 'gross', players: ['a', 'b'] }, [card('a', [3, 3, null]), card('b', [4, 4, null])], par4(3));
    expect(r.segments[0]).toMatchObject({ up: 2, left: 1, decided: true, over: true });
    expect(segmentText(r.segments[0])).toBe('2 & 1');
    expect(sideLeaders(r)).toEqual({ ids: ['a'], margin: 2 });
  });

  it('scores front, back and 18 separately, best ball for two-player sides', () => {
    const scores = (front: number, back: number) => [...Array(9).fill(front), ...Array(9).fill(back)];
    const r = sideGameResult(
      { game: 'nassau', basis: 'gross', players: ['a', 'b', 'c', 'd'] },
      [card('a', scores(3, 5)), card('b', scores(6, 6)), card('c', scores(4, 4)), card('d', scores(7, 7))],
      par4(18),
    );
    expect(r.sides).toEqual([['a', 'b'], ['c', 'd']]);
    expect(r.segments.map((s) => s.up)).toEqual([9, -9, 0]);
    expect(segmentText(r.segments[2])).toBe('Halved');
  });
});

describe('sideStandings', () => {
  it('shares places on a tie', () => {
    const r = sideGameResult({ game: 'skins', basis: 'gross', players: ['a', 'b', 'c'] }, [card('a', [3, 4]), card('b', [4, 3]), card('c', [5, 5])], par4(2));
    expect(sideStandings(r).map((x) => x.place)).toEqual([1, 1, 3]);
    expect(sideLeaders(r)).toEqual({ ids: ['a', 'b'], margin: 0 });
  });
});
