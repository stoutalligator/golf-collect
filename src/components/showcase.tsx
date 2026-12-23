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
import { ACHIEVEMENTS, collectiblesForCourse } from '@/data/config/game';
import type { CourseCard } from '@/domain/cards';
import { showcaseCardIds, showcaseKey, type ShowcaseItem } from '@/domain/showcase';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, space, themed } from '@/theme';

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
export function ShowcaseTile({ item, cards, size = 72, onPress, width = '33.33%' }: { item: ShowcaseItem; cards: Map<string, CourseCard>; size?: number; onPress?: () => void; width?: `${number}%` }) {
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
      <View style={{ height: size, justifyContent: 'center', alignItems: 'center' }}>{art}</View>
      <Text style={styles.label} numberOfLines={1}>{label}</Text>
    </Tap>
  );
}

/** The chosen entries in rows of three. */
export function ShowcaseGrid({ items: saved }: { items: ShowcaseItem[] }) {
  const items = showable(saved);
  const cards = useShowcaseCards(items);
  return (
    <View style={styles.grid}>
      {items.map((i) => <ShowcaseTile key={showcaseKey(i)} item={i} cards={cards} />)}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  cell: { minHeight: CELL, alignItems: 'center', gap: 2 },
  label: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.inkMuted, textAlign: 'center', paddingHorizontal: 4 },
}));
