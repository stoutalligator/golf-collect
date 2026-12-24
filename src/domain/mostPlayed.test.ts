import { describe, expect, it } from 'vitest';

import { mostPlayedCourse } from './mostPlayed';
import type { Round } from './types';

const round = (courseId: string, date: string, more: Partial<Round> = {}): Round => ({
  id: `${courseId}-${date}`, kind: 'course', courseId, date, status: 'complete', holeNumbers: [1], playerIds: ['me'], scores: {}, createdAt: `${date}T12:00:00Z`, ...more,
});

describe('mostPlayedCourse', () => {
  it('counts this year only', () => {
    expect(mostPlayedCourse([round('a', '2025-05-01'), round('a', '2025-05-02'), round('b', '2026-05-01')], '2026-12-24'))
      .toEqual({ courseId: 'b', rounds: 1 });
  });
  it('breaks a tie with the most recent', () => {
    expect(mostPlayedCourse([round('a', '2026-05-01'), round('b', '2026-06-01')], '2026-12-24')?.courseId).toBe('b');
  });
  it('ignores sim, scramble and unfinished rounds', () => {
    const rounds = [round('a', '2026-05-01', { kind: 'sim' }), round('b', '2026-05-01', { format: 'scramble' }), round('c', '2026-05-01', { status: 'active' })];
    expect(mostPlayedCourse(rounds, '2026-12-24')).toBeNull();
  });
});
