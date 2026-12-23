/**
 * Course trading cards (docs/plan/trading-cards.md): one card per course in each open set, whose variant is rolled
 * once, with odds. A set decides how a card looks; its rarity decides the finish. Pure rules here; the sets themselves
 * (variants, odds, dates) are config in data/config/cards.ts.
 */
import type { ISODate } from './types';

/** `insert` sits outside the ladder: a different design altogether. */
export type Rarity = 'bogey' | 'par' | 'birdie' | 'insert' | 'eagle' | 'albatross';
export const RARITIES: Rarity[] = ['bogey', 'par', 'birdie', 'insert', 'eagle', 'albatross'];
export const RARITY_LABEL: Record<Rarity, string> = { bogey: 'Bogey', par: 'Par', birdie: 'Birdie', insert: 'Insert', eagle: 'Eagle', albatross: 'Albatross' };

/** The look of a set's cards. */
export type CardDesign = 'poster' | 'winter';
/** The designs an insert can be. */
export type InsertDesign = 'yardage' | 'postcard' | 'scorecard';

export interface CardVariantDef {
  /** The rarity's name, or `insert-<design>`. Saved with every pull, so never rename one without a migration. */
  id: string;
  name: string;
  rarity: Rarity;
  /** Chance of this variant, in percent of all packs. A set's variants add up to 100. */
  odds: number;
}

export interface CardSetDef {
  id: string;
  name: string;
  design: CardDesign;
  /** Cards from this set can be earned from `start` to `end` (inclusive). */
  start: ISODate;
  end: ISODate;
  variants: CardVariantDef[];
}

/** Every set open on a date (by the round's play date): each one earns its own card. */
export function cardSetsFor(date: ISODate, sets: CardSetDef[]): CardSetDef[] {
  return sets.filter((s) => date >= s.start && date <= s.end);
}

export const oddsTotal = (variants: CardVariantDef[]): number => variants.reduce((a, v) => a + v.odds, 0);

/** The variant for a roll in [0, 1): walks the odds in order, so the rarest variants sit at the end. */
export function rollVariant(variants: CardVariantDef[], roll: number): CardVariantDef {
  const total = oddsTotal(variants);
  let at = Math.min(Math.max(roll, 0), 0.999999999) * total;
  for (const v of variants) {
    if (at < v.odds) return v;
    at -= v.odds;
  }
  return variants[variants.length - 1];
}

/** Chance of each rarity, in percent (all of a set's inserts together). */
export function rarityOdds(variants: CardVariantDef[]): Record<Rarity, number> {
  const out: Record<Rarity, number> = { bogey: 0, par: 0, birdie: 0, insert: 0, eagle: 0, albatross: 0 };
  for (const v of variants) out[v.rarity] += v.odds;
  return out;
}

/** "Birdie", or "Insert · Postcard". */
export const variantTitle = (v: CardVariantDef) => (v.rarity === 'insert' ? `Insert · ${v.name}` : v.name);

/** A saved trading card pull (table `course_cards`): the variant is rolled once by the server and never changes. */
export interface CourseCard {
  id: string;
  courseId: string;
  setId: string;
  variant: string;
  earnedAt: string;
  /** The round that earned it (cleared if that round is deleted). */
  roundId?: string;
  /** Null until the pack has been opened. */
  openedAt?: string;
}
