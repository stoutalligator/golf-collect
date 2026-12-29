// Pushes the trading card sets and their odds (src/data/config/cards.ts, the source of truth) to Supabase.
// Idempotent. Odds changes only affect future pulls: saved cards keep their variant.
//
//   npm run db:sync-cards
import { createClient } from '@supabase/supabase-js';

import { CARD_SETS } from '../../src/data/config/cards';
import { oddsTotal } from '../../src/domain/cards';

const db = createClient(process.env.EXPO_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const must = (res: { error: { message: string } | null }, what: string) => {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
};

for (const set of CARD_SETS) {
  const base = oddsTotal(set.variants.filter((v) => v.rarity !== 'insert'));
  if (Math.abs(base - 100) > 0.001) throw new Error(`${set.id}: base odds add up to ${base}, not 100`);
  must(await db.from('card_sets').upsert({ id: set.id, name: set.name, starts_on: set.start, ends_on: set.end }), `set ${set.id}`);
  const rows = set.variants.map((v, i) => ({ set_id: set.id, id: v.id, name: v.name, rarity: v.rarity, odds: v.odds, one_of_one_pct: v.oneOfOne ?? null, sort_order: i }));
  must(await db.from('card_variants').upsert(rows), `variants ${set.id}`);
  // Variants dropped from the config go too, unless a saved card already uses them (those stay, and are reported).
  const { data: have } = await db.from('card_variants').select('id').eq('set_id', set.id);
  for (const { id } of (have ?? []) as { id: string }[]) {
    if (set.variants.some((v) => v.id === id)) continue;
    const { count } = await db.from('course_cards').select('id', { count: 'exact', head: true }).eq('set_id', set.id).eq('variant', id);
    if (count) console.warn(`${set.id}/${id}: no longer in the config but ${count} saved card(s) use it, so it stays`);
    else must(await db.from('card_variants').delete().eq('set_id', set.id).eq('id', id), `remove ${id}`);
  }
  console.log(`${set.id}: ${set.name}, ${rows.length} variants, ${set.start} to ${set.end}`);
}
