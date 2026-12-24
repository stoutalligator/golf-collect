import type { Round } from './types';

/**
 * The course played most this calendar year. Counts finished on-course rounds (no simulator or scramble rounds, like
 * the other stats). A tie goes to the one played most recently. `today` is an ISO date.
 */
export function mostPlayedCourse(rounds: Round[], today: string): { courseId: string; rounds: number } | null {
  const year = today.slice(0, 4);
  const tally = new Map<string, { courseId: string; rounds: number; last: string }>();
  for (const r of rounds) {
    if (r.status !== 'complete' || r.kind !== 'course' || r.format === 'scramble' || !r.date.startsWith(year)) continue;
    const t = tally.get(r.courseId) ?? { courseId: r.courseId, rounds: 0, last: '' };
    t.rounds += 1;
    if (r.date > t.last) t.last = r.date;
    tally.set(r.courseId, t);
  }
  const top = [...tally.values()].sort((a, b) => b.rounds - a.rounds || b.last.localeCompare(a.last))[0];
  return top ? { courseId: top.courseId, rounds: top.rounds } : null;
}
