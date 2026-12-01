import { describe, expect, it } from 'vitest';

import { CARD_SETS } from '@/data/config/cards';

import { cardSetFor, oddsTotal, rarityOdds, rollVariant, type CardVariantDef } from './cards';

const v = (id: string, odds: number, rarity: CardVariantDef['rarity'] = 'common'): CardVariantDef => ({ id, name: id, rarity, odds });

describe('card sets', () => {
  it('every configured set adds up to 100% and has distinct variants', () => {
    for (const set of CARD_SETS) {
      expect(oddsTotal(set.variants), set.id).toBeCloseTo(100, 6);
      expect(new Set(set.variants.map((x) => x.id)).size).toBe(set.variants.length);
      expect(set.start <= set.end).toBe(true);
    }
  });

  it('finds the set open on a date, and none outside', () => {
    const sets = [{ ...CARD_SETS[0], id: '2027', start: '2027-01-01', end: '2027-12-31' }, { ...CARD_SETS[0], id: '2028', start: '2028-01-01', end: '2028-12-31' }];
    expect(cardSetFor('2026-12-31', sets)).toBeUndefined();
    expect(cardSetFor('2027-01-01', sets)?.id).toBe('2027');
    expect(cardSetFor('2027-12-31', sets)?.id).toBe('2027');
    expect(cardSetFor('2028-01-01', sets)?.id).toBe('2028');
    expect(cardSetFor('2029-06-01', sets)).toBeUndefined();
  });
});

describe('rolling a variant', () => {
  const set = [v('a', 50), v('b', 30), v('c', 15), v('d', 5, 'legendary')];

  it('walks the odds in order', () => {
    expect(rollVariant(set, 0).id).toBe('a');
    expect(rollVariant(set, 0.4999).id).toBe('a');
    expect(rollVariant(set, 0.5).id).toBe('b');
    expect(rollVariant(set, 0.7999).id).toBe('b');
    expect(rollVariant(set, 0.8).id).toBe('c');
    expect(rollVariant(set, 0.95).id).toBe('d');
    expect(rollVariant(set, 0.99999).id).toBe('d');
  });

  it('stays in range for odd rolls', () => {
    expect(rollVariant(set, -1).id).toBe('a');
    expect(rollVariant(set, 1).id).toBe('d');
    expect(rollVariant(set, 7).id).toBe('d');
  });

  it('gives each variant its share over many rolls, in the real 2027 set', () => {
    const variants = CARD_SETS[0].variants;
    const N = 100000;
    const counts = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const id = rollVariant(variants, (i + 0.5) / N).id;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    for (const x of variants) expect((counts.get(x.id) ?? 0) / N, x.id).toBeCloseTo(x.odds / 100, 2);
  });

  it('adds up odds by rarity', () => {
    const o = rarityOdds(CARD_SETS[0].variants);
    expect(o).toEqual({ common: 45, uncommon: 30, rare: 16, epic: 8, legendary: 1 });
  });
});
