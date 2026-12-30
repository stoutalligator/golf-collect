/**
 * Trading card sets: which variants exist, their odds and when each set can be earned. Tune the odds here after
 * play-testing, never in code, then `npm run db:sync-cards`. The drawing is in components/cards.
 */
import type { CardAwardDef } from '@/domain/awards';
import { BLUEPRINT_INSERT, SIGN_INSERT, type CardSetDef, type CardVariantDef, type Rarity } from '@/domain/cards';

const ladder = (bogey: number, par: number, birdie: number, eagle: number, albatross: number, inserts: CardVariantDef[] = []): CardVariantDef[] => [
  // Most common first (the roll walks this order).
  { id: 'bogey', name: 'Bogey', rarity: 'bogey', odds: bogey },
  { id: 'par', name: 'Par', rarity: 'par', odds: par },
  { id: 'birdie', name: 'Birdie', rarity: 'birdie', odds: birdie },
  ...inserts,
  { id: 'eagle', name: 'Eagle', rarity: 'eagle', odds: eagle },
  { id: 'albatross', name: 'Albatross', rarity: 'albatross', odds: albatross },
];

export const CARD_SETS: CardSetDef[] = [
  {
    id: '2027',
    name: '2027 Base Set',
    design: 'poster',
    start: '2027-01-01',
    end: '2027-12-31',
    // Half of packs have a bonus insert as well, split between the inserts.
    variants: ladder(49, 28, 16, 6, 1, [
      { id: 'insert-ducks', name: 'Ducks All Day', rarity: 'insert', odds: 17, oneOfOne: 1 },
      { id: SIGN_INSERT, name: 'Signage Series', rarity: 'insert', odds: 17, oneOfOne: 1 },
      { id: BLUEPRINT_INSERT, name: 'Course Blueprint', rarity: 'insert', odds: 16, oneOfOne: 1 },
    ]),
  },
  // Event set: the December 2026 Winter Classic. Sets that are open at the same time each give their own card.
  {
    id: '2026-winter-classic',
    name: 'Winter Classic 2026',
    design: 'winter',
    start: '2026-12-01',
    end: '2026-12-31',
    variants: ladder(45, 30, 17, 7, 1),
  },
];

/** Set awards. The server's list is the `card_awards` table: add one there (a migration) and here together. */
export const CARD_AWARDS: CardAwardDef[] = [
  { id: '2027-ducks', name: 'Ducks All Day', setId: '2027', variant: 'insert-ducks', courses: 5 },
  { id: '2027-signage', name: 'Signage Series', setId: '2027', variant: SIGN_INSERT, courses: 5 },
];

export const cardAward = (id: string) => CARD_AWARDS.find((a) => a.id === id);

export const cardSet = (id: string) => CARD_SETS.find((s) => s.id === id);

/** Winter cards pulled before the redesign, until their reroll (migration 20261223000100) has run. */
const LEGACY_VARIANTS: Record<string, string> = { 'winter-classic': 'par', 'winter-classic-chase': 'eagle' };

export const cardVariant = (setId: string, variant: string) =>
  cardSet(setId)?.variants.find((v) => v.id === (LEGACY_VARIANTS[variant] ?? variant));

/** The flash when a card appears from its pack, by rarity (the sealed packs themselves all look the same). */
export const RARITY_STYLE: Record<Rarity, { flash: string }> = {
  bogey: { flash: '#D8D2C2' },
  par: { flash: '#F4EFE6' },
  birdie: { flash: '#CFE4EA' },
  insert: { flash: '#9FE0C0' },
  eagle: { flash: '#C8A2FF' },
  albatross: { flash: '#FFD75E' },
};
