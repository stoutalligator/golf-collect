/** Everything a player has collected, as one list: course pieces, trading cards and badges, newest first. */
import { useMemo } from 'react';

import { cardVariant } from '@/data/config/cards';
import type { AchievementState } from '@/domain/achievements';
import { variantTitle, type CourseCard } from '@/domain/cards';
import { shortCourseName } from '@/lib/names';

import { useAppData, type PlayerData } from './app-data';
import { useShelves, type ShelfEntry } from './collection-view';

export type CollectionType = ShelfEntry['def']['kind'] | 'cards' | 'badges';

export type CollectionItem = {
  key: string;
  type: CollectionType;
  /** The course, or the badge's name. */
  name: string;
  /** What it is: "Ball Marker", "Birdie", "Badge". */
  kind: string;
  date: string;
} & ({ entry: ShelfEntry } | { card: CourseCard } | { badge: AchievementState });

export function useCollectionItems(pd: PlayerData): CollectionItem[] {
  const data = useAppData();
  const shelves = useShelves(pd);
  const isMe = pd.player.id === data.me.id;
  const cards = isMe ? data.cards.filter((c) => c.openedAt) : data.playerCards(pd.player.id);
  const { courseSummary } = data;

  return useMemo(() => {
    const pieces: CollectionItem[] = shelves.flatMap((s) => s.earned.map((e) => ({
      key: `${e.course.id}-${e.def.id}`,
      type: s.kind,
      name: shortCourseName(e.course.name),
      kind: e.def.name,
      date: e.state.earnedOn ?? '',
      entry: e,
    })));
    const pulls: CollectionItem[] = (cards ?? []).map((c) => {
      const def = cardVariant(c.setId, c.variant);
      const course = courseSummary(c.courseId);
      return { key: c.id, type: 'cards', name: course ? shortCourseName(course.name) : '', kind: def ? variantTitle(def) : 'Card', date: c.earnedAt.slice(0, 10), card: c };
    });
    const badges: CollectionItem[] = pd.achievements.filter((a) => a.earned).map((a) => ({
      key: `badge-${a.def.id}`, type: 'badges', name: a.def.name, kind: 'Badge', date: (a.def.repeat ? a.lastOn : a.earnedOn) ?? '', badge: a,
    }));
    return [...pieces, ...pulls, ...badges].sort((a, b) => b.date.localeCompare(a.date));
  }, [shelves, cards, pd, courseSummary]);
}
