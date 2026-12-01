/**
 * Course trading cards (docs/plan/trading-cards.md): a card per course per year (a "set"), whose variant is rolled
 * once, with odds. Pure rules here; the sets themselves (variants, odds, dates) are config in data/config/cards.ts.
 */
import type { ISODate } from './types';

export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
export const RARITY_LABEL: Record<Rarity, string> = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary' };

export interface CardVariantDef {
  /** Also the name of the frame art (`cards/<set>/frames/<id>`). */
  id: string;
  name: string;
  rarity: Rarity;
  /** Chance of this variant, in percent. A set's variants add up to 100. */
  odds: number;
}

export interface CardSetDef {
  /** The year, e.g. '2027': also the art folder (`cards/2027/…`). */
  id: string;
  name: string;
  /** Cards from this set can be earned from `start` to `end` (inclusive). */
  start: ISODate;
  end: ISODate;
  variants: CardVariantDef[];
}

/** The set that is open on a date (by the round's play date), if any. */
export function cardSetFor(date: ISODate, sets: CardSetDef[]): CardSetDef | undefined {
  return sets.find((s) => date >= s.start && date <= s.end);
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

/** Chance of each rarity, in percent. */
export function rarityOdds(variants: CardVariantDef[]): Record<Rarity, number> {
  const out: Record<Rarity, number> = { common: 0, uncommon: 0, rare: 0, epic: 0, legendary: 0 };
  for (const v of variants) out[v.rarity] += v.odds;
  return out;
}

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
