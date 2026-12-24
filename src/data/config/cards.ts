/**
 * Trading card sets: which variants exist, their odds and when each set can be earned. Tune the odds here after
 * play-testing, never in code, then `npm run db:sync-cards`. The drawing is in components/cards.
 */
import type { CardSetDef, CardVariantDef, Rarity } from '@/domain/cards';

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
    // One pack in five has a bonus insert as well, split 50 / 35 / 15 between the three.
    variants: ladder(49, 28, 16, 6, 1, [
      { id: 'insert-yardage', name: 'Yardage page', rarity: 'insert', odds: 10 },
      { id: 'insert-postcard', name: 'Postcard', rarity: 'insert', odds: 7 },
      { id: 'insert-scorecard', name: 'Scorecard', rarity: 'insert', odds: 3 },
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
