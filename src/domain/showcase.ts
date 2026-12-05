/**
 * Profile showcase: the few collectibles, badges and trading cards a player picks to show on their profile
 * (profiles.showcase, see supabase/migrations/…_profile_showcase.sql). A list of references, in the order chosen;
 * the app draws each from what it already knows about the player.
 */
import type { Tier } from './types';

export const SHOWCASE_MAX = 6;

export type ShowcaseItem =
  /** A course collectible (`tier` set for a ball marker). */
  | { t: 'item'; course: string; item: string; tier?: Tier }
  /** A badge (`tier` for tiered ones). */
  | { t: 'badge'; id: string; tier?: Tier }
  /** A trading card by its id: shown to friends only through the card's real, opened row. */
  | { t: 'card'; id: string };

const TIERS = ['bronze', 'silver', 'gold', 'diamond'];
const tierOf = (v: unknown): Tier | undefined => (typeof v === 'string' && TIERS.includes(v) ? (v as Tier) : undefined);
const text = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 80;

/** The showcase from whatever the database holds: unknown shapes are dropped, duplicates removed, at most SHOWCASE_MAX. */
export function parseShowcase(raw: unknown): ShowcaseItem[] {
  if (!Array.isArray(raw)) return [];
  const out: ShowcaseItem[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== 'object') continue;
    let item: ShowcaseItem | undefined;
    if (r.t === 'item' && text(r.course) && text(r.item)) item = { t: 'item', course: r.course, item: r.item, ...(tierOf(r.tier) ? { tier: tierOf(r.tier) } : {}) };
    else if (r.t === 'badge' && text(r.id)) item = { t: 'badge', id: r.id, ...(tierOf(r.tier) ? { tier: tierOf(r.tier) } : {}) };
    else if (r.t === 'card' && text(r.id)) item = { t: 'card', id: r.id };
    if (item && !out.some((o) => showcaseKey(o) === showcaseKey(item!))) out.push(item);
    if (out.length === SHOWCASE_MAX) break;
  }
  return out;
}

/** Identity of an entry (a collectible is its course + item; the tier doesn't make it a different one). */
export function showcaseKey(i: ShowcaseItem): string {
  return i.t === 'item' ? `item:${i.course}:${i.item}` : `${i.t}:${i.id}`;
}

/** Add the entry if it isn't in the list (and there's room), or take it out if it is. A full list is returned unchanged. */
export function toggleShowcase(list: ShowcaseItem[], item: ShowcaseItem): ShowcaseItem[] {
  const key = showcaseKey(item);
  if (list.some((i) => showcaseKey(i) === key)) return list.filter((i) => showcaseKey(i) !== key);
  return list.length >= SHOWCASE_MAX ? list : [...list, item];
}

/** Ids of the trading cards in a showcase. */
export const showcaseCardIds = (list: ShowcaseItem[]): string[] => list.flatMap((i) => (i.t === 'card' ? [i.id] : []));
