/**
 * Trading card sets: which variants exist, their odds and when each set can be earned. Tune the odds here after
 * play-testing, never in code. Art: assets/art/cards/<set id>/…; layout: src/art/cards.json.
 */
import type { CardSetDef, Rarity } from '@/domain/cards';

export const CARD_SETS: CardSetDef[] = [
  {
    id: '2027',
    name: '2027 Base Set',
    start: '2027-01-01',
    end: '2027-12-31',
    // Odds in percent, most common first (the roll walks this order).
    variants: [
      { id: 'base', name: 'Base', rarity: 'common', odds: 45 },
      { id: 'postcard', name: 'Postcard', rarity: 'uncommon', odds: 17 },
      { id: 'scorecard', name: 'Scorecard', rarity: 'uncommon', odds: 13 },
      { id: 'golden-hour', name: 'Golden Hour', rarity: 'rare', odds: 9 },
      { id: 'silver-foil', name: 'Silver Foil', rarity: 'rare', odds: 7 },
      { id: 'holo', name: 'Holo', rarity: 'epic', odds: 5 },
      { id: 'night-round', name: 'Night Round', rarity: 'epic', odds: 3 },
      { id: 'chase', name: 'The Chase', rarity: 'legendary', odds: 1 },
    ],
  },
  // Event set: the December 2026 Winter Classic. One card per course, on your first qualifying round there that month
  // (the same rule as a year's set). Only December 2026, so it never overlaps the 2027 set.
  {
    id: '2026-winter-classic',
    name: 'Winter Classic 2026',
    start: '2026-12-01',
    end: '2026-12-31',
    variants: [
      { id: 'winter-classic', name: 'Winter Classic', rarity: 'common', odds: 74 },
      { id: 'winter-classic-chase', name: 'Winter Classic Chase', rarity: 'rare', odds: 26 },
    ],
  },
];

export const cardSet =(id: string) => CARD_SETS.find((s) => s.id === id);

/** The flash when a card appears from its pack, by rarity (the sealed packs themselves all look the same). */
export const RARITY_STYLE: Record<Rarity, { flash: string }> = {
  common: { flash: '#F2E6CF' },
  uncommon: { flash: '#C9D2B0' },
  rare: { flash: '#F6D98A' },
  epic: { flash: '#E4D0FF' },
  legendary: { flash: '#FFF0B8' },
};
