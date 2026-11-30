/**
 * Eclectic card (pure): your best score on each hole of a course across every round you've played there, with the
 * date you made it. It's the Framed Scorecard (Premium collectible, docs/plan/premium.md): earned on your first round
 * at the course, then it only gets better. No target and no handicap: an 8 on hole 1 is your hole 1 until you make a 6.
 *
 * Real-course, completed, non-scramble rounds only (like every collectible). A 9-hole course played twice folds holes
 * 10-18 back onto 1-9, so its card has nine holes.
 */
import type { RoundSummary } from './stats';
import type { Course } from './types';

export interface EclecticHole {
  number: number;
  par: number;
  /** Best strokes on this hole so far (null until you've played it). */
  best: number | null;
  /** When the best was made, and in which round (the first time, on a tie). */
  date?: string;
  roundId?: string;
  /** Times this hole's best got better after you first played it. */
  improvements: number;
}

export interface EclecticCard {
  courseId: string;
  holes: EclecticHole[];
  /** Sum of the bests, once every hole has one; null before that. */
  total: number | null;
  /** total − par of the holes. */
  toPar: number | null;
  /** Total after your first round here (to show "down 7 since May"), once that round covered every hole. */
  firstTotal: number | null;
  /** Times any hole's best got better (Card Sharp counts these across all your cards). */
  improvements: number;
  rounds: number;
}

/** Rounds that count toward eclectic cards, oldest first. */
export const eclecticRounds = (courseId: string, summaries: RoundSummary[]) =>
  summaries
    .filter((s) => s.kind === 'course' && s.courseId === courseId && s.isComplete)
    .sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId));

export function eclecticCard(course: Pick<Course, 'id' | 'holes'>, summaries: RoundSummary[]): EclecticCard {
  const n = course.holes.length;
  const holes: EclecticHole[] = course.holes.map((h) => ({ number: h.number, par: h.par, best: null, improvements: 0 }));
  const rounds = eclecticRounds(course.id, summaries);
  let firstTotal: number | null = null;
  rounds.forEach((s, i) => {
    for (const r of s.results) {
      const strokes = r.score.strokes;
      if (typeof strokes !== 'number') continue;
      const number = n === 9 && r.hole.number > 9 ? r.hole.number - 9 : r.hole.number;
      const h = holes.find((x) => x.number === number);
      if (!h) continue;
      if (h.best === null) Object.assign(h, { best: strokes, date: s.date, roundId: s.roundId });
      else if (strokes < h.best) Object.assign(h, { best: strokes, date: s.date, roundId: s.roundId, improvements: h.improvements + 1 });
    }
    if (i === 0 && holes.every((h) => h.best !== null)) firstTotal = holes.reduce((t, h) => t + h.best!, 0);
  });
  const complete = holes.every((h) => h.best !== null);
  const total = complete ? holes.reduce((t, h) => t + h.best!, 0) : null;
  return {
    courseId: course.id,
    holes,
    total,
    toPar: total === null ? null : total - holes.reduce((t, h) => t + h.par, 0),
    firstTotal,
    improvements: holes.reduce((t, h) => t + h.improvements, 0),
    rounds: rounds.length,
  };
}

/** Hole improvements across every course you've returned to (Card Sharp: 100). */
export function totalEclecticImprovements(courses: Pick<Course, 'id' | 'holes'>[], summaries: RoundSummary[]): number {
  return courses.reduce((t, c) => t + eclecticCard(c, summaries).improvements, 0);
}

/** What this round changed on the card: holes whose best it set or beat (for the round-complete screen). */
export function eclecticChanges(course: Pick<Course, 'id' | 'holes'>, summaries: RoundSummary[], roundId: string): { number: number; was: number | null; now: number }[] {
  const before = eclecticCard(course, summaries.filter((s) => s.roundId !== roundId));
  const after = eclecticCard(course, summaries);
  return after.holes
    .filter((h) => h.roundId === roundId && h.best !== null)
    .map((h) => ({ number: h.number, was: before.holes.find((b) => b.number === h.number)?.best ?? null, now: h.best! }))
    .filter((c) => c.was === null || c.now < c.was);
}
