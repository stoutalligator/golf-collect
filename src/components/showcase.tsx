/**
 * The profile showcase: the collectibles, badges and trading cards a player chose to show off (profiles.showcase,
 * src/domain/showcase.ts). Drawn the same on your own profile and on a friend's. Each entry is a reference; what it
 * looks like comes from the course, badge or card it points at.
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Collectible } from '@/art/components';
import { Badge } from '@/components/badge';
import { CourseCard as CardArt } from '@/components/course-card';
import { Tap } from '@/components/motion';
import { SectionHeader } from '@/components/ui';
import { ACHIEVEMENTS, collectiblesForCourse } from '@/data/config/game';
import type { CourseCard } from '@/domain/cards';
import { tierRank } from '@/domain/collection';
import { showcaseCardIds, showcaseKey, type ShowcaseItem } from '@/domain/showcase';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse, type PlayerData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

/** Cell height shared by every kind of entry, so a row of mixed entries lines up. */
export const CELL = 100;

/** A trading card by id: yours from your own list, a friend's from what the server lets you read. */
export function useShowcaseCards(items: ShowcaseItem[]): Map<string, CourseCard> {
  const data = useAppData();
  const ids = showcaseCardIds(items);
  const key = ids.join(',');
  const [fetched, setFetched] = useState<CourseCard[]>([]);
  useEffect(() => {
    const missing = ids.filter((id) => !data.cards.some((c) => c.id === id));
    if (!missing.length) return;
    let live = true;
    data.showcaseCards(missing).then((c) => live && setFetched(c)).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, data.cards.length]);
  return new Map([...fetched, ...data.cards].map((c) => [c.id, c]));
}

/** Drops badges that no longer exist, so a saved showcase has no empty places. */
export const showable = (items: ShowcaseItem[]) => items.filter((i) => i.t !== 'badge' || ACHIEVEMENTS.some((a) => a.id === i.id));

/** One showcase entry. Renders nothing for an entry that can't be drawn (a card that's gone, an unknown badge). */
export function ShowcaseTile({ item, cards, size = 72, onPress, width = '33.33%', shelf = false }: { item: ShowcaseItem; cards: Map<string, CourseCard>; size?: number; onPress?: () => void; width?: `${number}%`; shelf?: boolean }) {
  const data = useAppData();
  const courseId = item.t === 'item' ? item.course : item.t === 'card' ? cards.get(item.id)?.courseId : undefined;
  const { course } = useCourse(courseId);

  let art: React.ReactNode = null;
  let label = '';
  let go: (() => void) | undefined;
  if (item.t === 'item') {
    if (!course) return <View style={[styles.cell, { width }]} />;
    const kind = collectiblesForCourse(course).find((d) => d.id === item.item)?.kind ?? (item.item as never);
    art = <Collectible courseId={course.id} region={course.region} sublabel={`${course.city} · ${course.state}`} kind={kind} id={item.item} tier={item.tier} label={shortCourseName(course.name)} size={size} />;
    label = shortCourseName(course.name);
    go = () => router.push(`/course/${course.id}`);
  } else if (item.t === 'badge') {
    const def = data.achievements.find((a) => a.def.id === item.id)?.def;
    if (!def) return <View style={[styles.cell, { width }]} />;
    art = <Badge id={def.id} tier={item.tier} size={size} />;
    label = def.name;
    go = () => router.push(`/achievement/${def.id}`);
  } else {
    const card = cards.get(item.id);
    if (!card || !course) return <View style={[styles.cell, { width }]} />;
    art = <CardArt course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} width={Math.round(size * 0.78)} interactive={false} />;
    label = shortCourseName(course.name);
    go = () => router.push(`/pack/${card.id}`);
  }
  return (
    <Tap onPress={onPress ?? go} scaleTo={0.92} accessibilityRole="button" accessibilityLabel={label} style={[styles.cell, { width }]}>
      <View style={{ height: size, justifyContent: shelf ? 'flex-end' : 'center', alignItems: 'center' }}>{art}</View>
      {shelf ? <View style={styles.ledge} /> : null}
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
    </Tap>
  );
}

/**
 * A player's Trophy Case: what they chose, in rows of three on shelves. Until they choose, their best ball markers and
 * newest badges stand in. Shown on profiles and at the top of the Trophy Room.
 */
export function TrophyCase({ pd }: { pd: PlayerData }) {
  const data = useAppData();
  const isMe = pd.player.id === data.me.id;
  const chosen = showable(pd.player.showcase ?? []);
  const markers: ShowcaseItem[] = data.courses
    .map((c) => ({ c, col: pd.collections.get(c.id) }))
    .filter((x) => x.col?.played)
    .sort((a, b) => (b.col!.tier ? tierRank(b.col!.tier.tier) : -1) - (a.col!.tier ? tierRank(a.col!.tier.tier) : -1))
    .slice(0, 3)
    .map(({ c, col }) => ({ t: 'item', course: c.id, item: 'ball-marker', ...(col!.tier ? { tier: col!.tier.tier } : {}) }));
  const badges: ShowcaseItem[] = pd.achievements
    .filter((a) => a.earned)
    .sort((a, b) => (b.earnedOn ?? '').localeCompare(a.earnedOn ?? ''))
    .slice(0, 3)
    .map((a) => ({ t: 'badge', id: a.def.id, ...(a.tier ? { tier: a.tier } : {}) }));
  const items = chosen.length ? chosen : [...markers, ...badges];
  const cards = useShowcaseCards(items);
  // Rows of three, the last one filled out so its shelf runs the full width.
  const rows = Array.from({ length: Math.ceil(items.length / 3) }, (_, i) => items.slice(i * 3, i * 3 + 3));

  return (
    <View style={styles.section}>
      <SectionHeader title="Trophy Case" action={isMe ? 'Choose' : undefined} onAction={isMe ? () => router.push('/showcase') : undefined} />
      <View style={styles.case}>
        {rows.map((row) => (
          <View key={row.map(showcaseKey).join()} style={styles.row}>
            {row.map((i) => <ShowcaseTile key={showcaseKey(i)} item={i} cards={cards} size={76} shelf />)}
            {Array.from({ length: 3 - row.length }, (_, i) => (
              <View key={i} style={[styles.cell, styles.empty]}>
                <View style={styles.ledge} />
              </View>
            ))}
          </View>
        ))}
        {!items.length ? <Text style={styles.hint}>No courses played yet.</Text> : null}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  section: { gap: space.md },
  case: { backgroundColor: colors.creamLight, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.gold, paddingVertical: space.lg, paddingHorizontal: space.sm, gap: space.lg, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  ledge: { alignSelf: 'stretch', height: 6, marginTop: 4, marginBottom: 2, backgroundColor: colors.goldSoft, boxShadow: '0 4px 6px rgba(0,0,0,0.16)' },
  empty: { width: '33.33%', paddingTop: 76 },
  hint: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center', paddingVertical: space.sm },
  cell: { minHeight: CELL, alignItems: 'center', gap: 2 },
  label: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.inkMuted, textAlign: 'center', paddingHorizontal: 4 },
}));
