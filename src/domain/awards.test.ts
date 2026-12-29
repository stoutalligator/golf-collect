import { describe, expect, it } from 'vitest';

import { awardExtras, awardProgress, type CardAwardDef } from './awards';
import type { CourseCard } from './cards';

const award: CardAwardDef = { id: '2027-ducks', name: 'Ducks All Day', setId: '2027', variant: 'insert-ducks', courses: 2 };
const card = (id: string, courseId: string, day: string, extra: Partial<CourseCard> = {}): CourseCard => ({
  id, courseId, setId: '2027', variant: 'insert-ducks', earnedAt: `2027-05-${day}`, openedAt: `2027-05-${day}`, copies: 1, ...extra,
});

describe('awardProgress', () => {
  it('counts each course once, by its first card, oldest first', () => {
    const steps = awardProgress(award, [card('c', 'b', '09'), card('a', 'a', '02'), card('b', 'a', '05', { serial: 1, printRun: 1 })]);
    expect(steps.map((s) => s.cardId)).toEqual(['a', 'c']);
  });

  it('ignores sealed cards, other variants and other sets', () => {
    const cards = [card('a', 'a', '01', { openedAt: undefined }), card('b', 'b', '02', { variant: 'birdie' }), card('c', 'c', '03', { setId: '2028' })];
    expect(awardProgress(award, cards)).toEqual([]);
  });

  it('stops at the number needed', () => {
    expect(awardProgress(award, [card('a', 'a', '01'), card('b', 'b', '02'), card('c', 'c', '03')])).toHaveLength(2);
  });
});

describe('awardExtras', () => {
  it('is every duplicate and every card past what counts', () => {
    const cards = [card('a', 'a', '01', { copies: 3 }), card('b', 'b', '02'), card('c', 'c', '03')];
    expect(awardExtras(award, cards).map((e) => [e.card.id, e.spare])).toEqual([['a', 2], ['c', 1]]);
  });

  it('leaves out sealed cards', () => {
    expect(awardExtras(award, [card('a', 'a', '01', { openedAt: undefined })])).toEqual([]);
  });
});
