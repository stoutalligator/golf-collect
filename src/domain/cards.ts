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

/** The street sign insert. A course with no street on file can't give one (the duck comes instead). */
export const SIGN_INSERT = 'insert-signage';

/** The course plan insert. Only a course with a hole map can give one (the duck comes instead). */
export const BLUEPRINT_INSERT = 'insert-blueprint';

export interface CardVariantDef {
  /** The rarity's name, or `insert-<design>`. Saved with every pull, so never rename one without a migration. */
  id: string;
  name: string;
  rarity: Rarity;
  /** Chance of this variant, in percent of all packs. A set's base variants add up to 100; its inserts are a bonus on top. */
  odds: number;
  /** Has a 1/1 per course: this percent of its pulls are it, while it's unclaimed. */
  oneOfOne?: number;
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

/**
 * What one pack holds: always a base card, and sometimes an insert as well. Each insert's odds are its percent of all
 * packs, so a roll past them means no bonus. An insert the course can't give (a sign with no street, a blueprint with no
 * map) becomes the first one it can. The server does the same (migration 20261229000300).
 */
export function rollPack(variants: CardVariantDef[], baseRoll: number, insertRoll: number, course: { street?: boolean; map?: boolean } = {}): { base: CardVariantDef; insert?: CardVariantDef } {
  const base = rollVariant(variants.filter((v) => v.rarity !== 'insert'), baseRoll);
  let at = Math.min(Math.max(insertRoll, 0), 0.999999999) * 100;
  const { street = true, map = true } = course;
  const inserts = variants.filter((x) => x.rarity === 'insert');
  const possible = (id: string) => (id !== SIGN_INSERT || street) && (id !== BLUEPRINT_INSERT || map);
  for (const v of inserts) {
    if (at < v.odds) return { base, insert: possible(v.id) ? v : inserts.find((x) => possible(x.id)) };
    at -= v.odds;
  }
  return { base };
}

/** Chance of each rarity, in percent (all of a set's inserts together). */
export function rarityOdds(variants: CardVariantDef[]): Record<Rarity, number> {
  const out: Record<Rarity, number> = { bogey: 0, par: 0, birdie: 0, insert: 0, eagle: 0, albatross: 0 };
  for (const v of variants) out[v.rarity] += v.odds;
  return out;
}

/** "Birdie", or "Insert · Postcard". */
export const variantTitle = (v: CardVariantDef) => (v.rarity === 'insert' ? `Insert · ${v.name}` : v.name);

/** A card you hold (table `course_cards`): one per course, set and variant, however often you've pulled it. */
export interface CourseCard {
  id: string;
  courseId: string;
  setId: string;
  variant: string;
  earnedAt: string;
  /** The round that first earned it (cleared if that round is deleted). */
  roundId?: string;
  /** Null until a pack holding it has been opened. */
  openedAt?: string;
  /** How many times you've pulled it. */
  copies: number;
  /** A numbered card: `serial` of `printRun` (1 of 1). Its own card, apart from the regular one. */
  serial?: number;
  printRun?: number;
}

/** How many of one card exist, across everybody (function `card_circulation`). */
export interface CardCount { variant: string; serial?: number; total: number }

/** One pack (table `card_packs`): what a round earned from a set. */
export interface CardPackRecord {
  id: string;
  courseId: string;
  setId: string;
  roundId?: string;
  cardId: string;
  insertCardId?: string;
  pulledAt: string;
  openedAt?: string;
}

/** Copies don't count until their pack is opened, so a "2×" never gives away what's still sealed. */
export function withOpenedCopies(cards: CourseCard[], packs: CardPackRecord[]): CourseCard[] {
  const sealed = new Map<string, number>();
  for (const p of packs) {
    if (p.openedAt) continue;
    for (const id of [p.cardId, p.insertCardId]) if (id) sealed.set(id, (sealed.get(id) ?? 0) + 1);
  }
  return sealed.size ? cards.map((c) => (sealed.has(c.id) ? { ...c, copies: Math.max(0, c.copies - sealed.get(c.id)!) } : c)) : cards;
}
