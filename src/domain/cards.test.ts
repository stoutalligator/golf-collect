// @ts-expect-error the app's tsconfig has no Node types; vitest runs on Node
import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { CARD_SETS } from '@/data/config/cards';

import { cardSetsFor, oddsTotal, rarityOdds, rollPack, rollVariant, withOpenedCopies, type CardVariantDef } from './cards';

const v = (id: string, odds: number, rarity: CardVariantDef['rarity'] = 'bogey'): CardVariantDef => ({ id, name: id, rarity, odds });

describe('card sets', () => {
  it('every configured set has base cards adding up to 100%, any bonus inserts, and distinct variants', () => {
    for (const set of CARD_SETS) {
      expect(oddsTotal(set.variants.filter((x) => x.rarity !== 'insert')), set.id).toBeCloseTo(100, 6);
      expect([0, 50], set.id).toContain(oddsTotal(set.variants.filter((x) => x.rarity === 'insert')));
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

  it('gives each base variant its share over many rolls, in the real 2027 set', () => {
    const variants = CARD_SETS[0].variants.filter((x) => x.rarity !== 'insert');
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
    expect(o).toEqual({ bogey: 49, par: 28, birdie: 16, insert: 50, eagle: 6, albatross: 1 });
  });
});

describe('a pack', () => {
  const variants = CARD_SETS[0].variants;

  it('always has a base card, and an insert half the time', () => {
    const N = 1000;
    const counts = new Map<string, number>();
    for (let i = 0; i < N; i++) {
      const p = rollPack(variants, 0, (i + 0.5) / N);
      expect(p.base.rarity).not.toBe('insert');
      const id = p.insert?.id ?? 'none';
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    expect(Object.fromEntries(counts)).toEqual({ 'insert-ducks': 170, 'insert-signage': 170, 'insert-blueprint': 160, none: 500 });
  });

  it("gives the duck where there's no street for a sign", () => {
    expect(rollPack(variants, 0, 0.3).insert?.id).toBe('insert-signage');
    expect(rollPack(variants, 0, 0.3, { street: false }).insert?.id).toBe('insert-ducks');
  });

  it("gives another insert where there's no map for a blueprint", () => {
    expect(rollPack(variants, 0, 0.4).insert?.id).toBe('insert-blueprint');
    expect(rollPack(variants, 0, 0.4, { map: false }).insert?.id).toBe('insert-ducks');
    expect(rollPack(variants, 0, 0.6, { map: false }).insert).toBeUndefined();
  });

  it('has no bonus in a set without inserts', () => {
    expect(rollPack(CARD_SETS[1].variants, 0.5, 0).insert).toBeUndefined();
  });

  it('counts only copies from opened packs', () => {
    const card = { id: 'a', courseId: 'x', setId: '2027', variant: 'bogey', earnedAt: '2027-01-02', copies: 3 };
    const pack = { id: 'p', courseId: 'x', setId: '2027', cardId: 'a', pulledAt: '2027-01-02' };
    expect(withOpenedCopies([card], [pack])[0].copies).toBe(2);
    expect(withOpenedCopies([card], [{ ...pack, openedAt: '2027-01-03' }])[0].copies).toBe(3);
  });
});

describe('the card migrations', () => {
  it('give the same inserts a 1/1, at the same chance, as the config', () => {
    const sql = readFileSync('supabase/migrations/20261229000100_one_of_ones.sql', 'utf8');
    const [, pct, set, ids] = sql.match(/set one_of_one_pct = ([\d.]+) where set_id = '([^']+)' and id in \(([^)]+)\)/)!;
    const want = CARD_SETS.flatMap((s) => s.variants.filter((v) => v.oneOfOne).map((v) => [s.id, v.id, v.oneOfOne]));
    const blueprint = readFileSync('supabase/migrations/20261229000300_blueprint_insert.sql', 'utf8');
    const added = [...blueprint.matchAll(/\('([^']+)', '([^']+)', '[^']+', 'insert', [\d.]+, \d+, ([\d.]+)\)/g)].map((m) => [m[1], m[2], Number(m[3])]);
    expect([...ids.split(',').map((id: string) => [set, id.trim().replace(/'/g, ''), Number(pct)]), ...added]).toEqual(want);
  });

  it('write the same variants and odds as the config', () => {
    const sql = readFileSync('supabase/migrations/20261223000100_card_rarities.sql', 'utf8');
    const rows = [...sql.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', ([\d.]+), (\d+)\)/g)].map((m) => [m[1], m[2], m[3], m[4], Number(m[5]), Number(m[6])]);
    // Later migrations move odds, then swap the three first inserts for one.
    const later = readFileSync('supabase/migrations/20261224000300_card_packs.sql', 'utf8');
    for (const [, odds, set, id] of later.matchAll(/set odds = ([\d.]+) where set_id = '([^']+)' and id = '([^']+)'/g)) {
      rows.find((r) => r[0] === set && r[1] === id)![4] = Number(odds);
    }
    const ducks = readFileSync('supabase/migrations/20261224000500_duck_insert.sql', 'utf8');
    const gone = [...ducks.matchAll(/'(insert-(?:yardage|postcard|scorecard))'/g)].map((m) => m[1]);
    const now = rows.filter((r) => !gone.includes(r[1] as string));
    for (const m of ducks.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', ([\d.]+), (\d+)\)/g)) {
      now.push([m[1], m[2], m[3], m[4], Number(m[5]), Number(m[6])]);
    }
    for (const [, at, set, id] of ducks.matchAll(/set sort_order = (\d+) where set_id = '([^']+)' and id = '([^']+)'/g)) {
      now.find((r) => r[0] === set && r[1] === id)![5] = Number(at);
    }
    const sign = readFileSync('supabase/migrations/20261224000600_signage_insert.sql', 'utf8');
    for (const [, odds, set, id] of sign.matchAll(/set odds = ([\d.]+) where set_id = '([^']+)' and id = '([^']+)'/g)) {
      now.find((r) => r[0] === set && r[1] === id)![4] = Number(odds);
    }
    for (const m of sign.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', ([\d.]+), (\d+)\)/g)) {
      now.push([m[1], m[2], m[3], m[4], Number(m[5]), Number(m[6])]);
    }
    for (const [, at, set, id] of sign.matchAll(/set sort_order = (\d+) where set_id = '([^']+)' and id = '([^']+)'/g)) {
      now.find((r) => r[0] === set && r[1] === id)![5] = Number(at);
    }
    const blueprint = readFileSync('supabase/migrations/20261229000300_blueprint_insert.sql', 'utf8');
    for (const [, odds, set, ids] of blueprint.matchAll(/set odds = ([\d.]+) where set_id = '([^']+)' and id in \(([^)]+)\)/g)) {
      for (const [, id] of ids.matchAll(/'([^']+)'/g)) now.find((r) => r[0] === set && r[1] === id)![4] = Number(odds);
    }
    for (const [, at, set, id] of blueprint.matchAll(/set sort_order = (\d+) where set_id = '([^']+)' and id = '([^']+)'/g)) {
      now.find((r) => r[0] === set && r[1] === id)![5] = Number(at);
    }
    for (const m of blueprint.matchAll(/\('([^']+)', '([^']+)', '([^']+)', '([^']+)', ([\d.]+), (\d+), [\d.]+\)/g)) {
      now.push([m[1], m[2], m[3], m[4], Number(m[5]), Number(m[6])]);
    }
    const setAt = (r: (string | number)[]) => CARD_SETS.findIndex((s) => s.id === r[0]);
    now.sort((a, b) => setAt(a) - setAt(b) || (a[5] as number) - (b[5] as number));
    expect(now).toEqual(CARD_SETS.flatMap((s) => s.variants.map((x, i) => [s.id, x.id, x.name, x.rarity, x.odds, i])));
  });
});
