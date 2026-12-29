/**
 * Set awards: a special card for holding one card of a set from enough different courses. The server grants them
 * (migration 20261229000200) by the same rule `awardProgress` shows: only opened cards count, and a 1/1 counts.
 */
import type { CourseCard } from './cards';

export interface CardAwardDef {
  id: string;
  name: string;
  setId: string;
  /** The card to collect, e.g. 'insert-ducks'. */
  variant: string;
  /** How many different courses it takes. */
  courses: number;
}

/** An award you've earned (table `set_awards`). */
export interface SetAward {
  awardId: string;
  earnedAt: string;
  /** Null until the award pack is opened. */
  openedAt?: string;
}

/** One course that counts toward an award. */
export interface AwardStep {
  courseId: string;
  /** The card that counts there (the first you got). */
  cardId: string;
  earnedAt: string;
}

/** The courses that count so far, in the order collected, no more than the award needs. */
export function awardProgress(award: CardAwardDef, cards: CourseCard[]): AwardStep[] {
  const steps = new Map<string, AwardStep>();
  const mine = cards
    .filter((c) => c.setId === award.setId && c.variant === award.variant && c.openedAt)
    .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt));
  for (const c of mine) if (!steps.has(c.courseId)) steps.set(c.courseId, { courseId: c.courseId, cardId: c.id, earnedAt: c.earnedAt });
  return [...steps.values()].slice(0, award.courses);
}

/** A card you hold beyond what counts: `spare` of them. */
export interface AwardExtra {
  card: CourseCard;
  spare: number;
}

/** Everything the award doesn't use: other courses past the number needed, 1/1s beside a counted card, and duplicates. */
export function awardExtras(award: CardAwardDef, cards: CourseCard[]): AwardExtra[] {
  const counted = new Set(awardProgress(award, cards).map((s) => s.cardId));
  return cards
    .filter((c) => c.setId === award.setId && c.variant === award.variant && c.openedAt)
    .sort((a, b) => a.earnedAt.localeCompare(b.earnedAt))
    .map((card) => ({ card, spare: card.copies - (counted.has(card.id) ? 1 : 0) }))
    .filter((e) => e.spare > 0);
}
