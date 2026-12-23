// @ts-expect-error the app's tsconfig has no Node types; vitest runs on Node
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { CARD_SETS } from '@/data/config/cards';

import { cardSetsFor, oddsTotal, rarityOdds, rollVariant, type CardVariantDef } from './cards';

const v = (id: string, odds: number, rarity: CardVariantDef['rarity'] = 'bogey'): CardVariantDef => ({ id, name: id, rarity, odds });

describe('card sets', () => {
  it('every configured set adds up to 100% and has distinct variants', () => {
    for (const set of CARD_SETS) {
      expect(oddsTotal(set.variants), set.id).toBeCloseTo(100, 6);
      expect(new Set(set.variants.map((x) => x.id)).size).toBe(set.variants.length);
      expect(set.start <= set.end).toBe(true);
    }
  });

  it('finds every set open on a date, and none outside', () => {
    const sets = [{ ...CARD_SETS[0], id: 'base', start: '2027-01-01', end: '2027-12-31' }, { ...CARD_SETS[0], id: 'event', start: '2027-06-01', end: '2027-06-30' }];
    expect(cardSetsFor('2026-12-31', sets)).toEqual([]);
    expect(cardSetsFor('2027-03-01', sets).map((s) => s.id)).toEqual(['base']);
    expect(cardSetsFor('2027-06-15', sets).map((s) => s.id)).toEqual(['base', 'event']);
  });
});

describe('rolling a variant', () => {
  const set = [v('a', 50), v('b', 30), v('c', 15), v('d', 5, 'albatross')];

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
    expect(o).toEqual({ bogey: 42, par: 28, birdie: 16, insert: expect.closeTo(7, 6), eagle: 6, albatross: 1 });
  });
});

describe('the card migration', () => {
  it('writes the same variants and odds as the config', () => {
    const sql = readFileSync('supabase/migrations/20261223000100_card_rarities.sql', 'utf8');
    const rows = [...sql.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', ([\d.]+), (\d+)\)/g)].map((m) => [m[1], m[2], m[3], m[4], Number(m[5]), Number(m[6])]);
    expect(rows).toEqual(CARD_SETS.flatMap((s) => s.variants.map((x, i) => [s.id, x.id, x.name, x.rarity, x.odds, i])));
  });
});
