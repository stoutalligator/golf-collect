import { useMemo } from 'react';

import type { CollectibleDef, ItemState } from '@/domain/collection';
import type { CollectibleItem, Course, Tier } from '@/domain/types';
import { formatDate } from '@/lib/format';
import { TIERS } from '@/data/config/game';

import { useAppData, type PlayerData } from './app-data';

export interface ShelfEntry {
  course: Course;
  def: CollectibleDef;
  state: ItemState;
  /** Course ball-marker tier (only drawn on ball markers). */
  tier: Tier | undefined;
  played: boolean;
  /** Your completed rounds at this course. */
  rounds: number;
}

export interface Shelf {
  kind: CollectibleItem;
  title: string;
  /** Shown when nothing on the shelf is earned yet. */
  hint: string;
  earned: ShelfEntry[];
  /** Not yet earned: courses you've played first, then closest to done. */
  locked: ShelfEntry[];
  /** The piece to show on the tile: the newest earned one, else the first still to earn. */
  featured: ShelfEntry | undefined;
  /** What this player can earn (Premium pieces don't count for free players). */
  total: number;
  /** Every piece on this shelf is Premium and this player doesn't have it (shown as a teaser). */
  premiumLocked: boolean;
}

export const SHELF_ORDER: { kind: CollectibleItem; title: string; hint: string }[] = [
  { kind: 'ball-marker', title: 'Ball Markers', hint: 'Play any course to earn its ball marker. Better scores upgrade its tier.' },
  { kind: 'pitch-marker', title: 'Pitch Markers', hint: 'Make a birdie at a course to earn its pitch marker.' },
  { kind: 'bag-tag', title: 'Bag Tags', hint: 'Play a course three times to earn its bag tag.' },
  { kind: 'patch', title: 'Patches', hint: 'Birdie a par 5 at a course to earn its patch.' },
  { kind: 'pin', title: 'Pins', hint: 'Each course has its own challenge for the pin.' },
  { kind: 'framed-scorecard', title: 'Framed Scorecards', hint: 'Premium: your best score on each hole at a course, framed and dated. Earned on your first round there.' },
];

export const shelfTitle = (kind: string) => SHELF_ORDER.find((s) => s.kind === kind)?.title ?? 'Collectibles';

/** One shelf per collectible kind, built from a player's course collections. */
/** About a screenful of a shelf's list: drawn first, the rest just after. */
export const FIRST_ROWS = 8;

export function useShelves(pd: PlayerData): Shelf[] {
  const { courses, wishlist } = useAppData();
  return useMemo(() => {
    const entries: ShelfEntry[] = courses.flatMap((course) => {
      const col = pd.collections.get(course.id);
      if (!col || !(col.played || (pd.player.isMe && wishlist.includes(course.id)))) return [];
      return col.items.map((state) => ({ course, def: state.def, state, tier: col.tier?.tier, played: col.played, rounds: col.rounds }));
    });
    const progress = (e: ShelfEntry) => (e.state.progress ? e.state.progress.current / e.state.progress.target : 0);
    return SHELF_ORDER.map(({ kind, title, hint }) => {
      const mine = entries.filter((e) => e.def.kind === kind);
      const earned = mine.filter((e) => e.state.earned).sort((a, b) => (b.state.earnedOn ?? '').localeCompare(a.state.earnedOn ?? ''));
      const locked = mine.filter((e) => !e.state.earned).sort((a, b) => Number(b.played) - Number(a.played) || progress(b) - progress(a) || a.course.name.localeCompare(b.course.name));
      return {
        kind,
        title,
        hint,
        earned,
        locked,
        featured: earned[0] ?? locked.find((e) => !e.state.locked),
        total: mine.filter((e) => !e.state.locked).length,
        premiumLocked: kind === 'framed-scorecard' && !pd.player.premium && !earned.length,
      };
    });
  }, [courses, wishlist, pd]);
}

/** The line under a piece's course name on the tile list: unlocked date, progress, or how many times you missed it. */
export function entryLine(e: ShelfEntry, kind: string, rounds: number): { text: string; locked: boolean } {
  if (e.state.earned) {
    const tier = kind === 'ball-marker' && e.tier ? `${TIERS.find((x) => x.tier === e.tier)?.name ?? ''} · ` : '';
    return { text: `${tier}Unlocked ${e.state.earnedOn ? formatDate(e.state.earnedOn) : ''}`, locked: false };
  }
  if (e.state.locked) return { text: e.played ? `Ready to frame · ${rounds} ${rounds === 1 ? 'round' : 'rounds'} here` : 'Premium · play here to frame it', locked: true };
  if (!e.played) return { text: e.def.howToEarn, locked: true };
  if (e.state.progress) return { text: `${e.state.progress.current} of ${e.state.progress.target} rounds`, locked: true };
  return { text: `Missed ${rounds} ${rounds === 1 ? 'time' : 'times'}`, locked: true };
}
