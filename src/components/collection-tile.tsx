import { router } from 'expo-router';
import { View } from 'react-native';

import { Collectible } from '@/art/components';
import { Badge, badgeProps } from '@/components/badge';
import { CourseCard } from '@/components/course-card';
import { ruleHole } from '@/domain/collection';
import type { CourseCard as Card } from '@/domain/cards';
import type { CollectionItem } from '@/state/collection-items';
import { useCourse } from '@/state/app-data';

/** One collected thing's art, in a box `size` wide and high. */
export function CollectionArt({ item, size }: { item: CollectionItem; size: number }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {'entry' in item ? <Collectible courseId={item.entry.course.id} kind={item.entry.def.kind} tier={item.entry.tier} size={size} hole={ruleHole(item.entry.def)} />
        : 'card' in item ? <CardArt card={item.card} width={Math.round(size * 0.66)} />
          : <Badge {...badgeProps(item.badge)} size={Math.round(size * 0.92)} />}
    </View>
  );
}

function CardArt({ card, width }: { card: Card; width: number }) {
  const { course } = useCourse(card.courseId);
  return course ? <CourseCard course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} width={width} interactive={false} copies={card.copies} printRun={card.printRun} /> : <View style={{ width, height: width * 1.5 }} />;
}

/** Opens the thing: yours, or with `owner` a friend's, showing when and how they earned it. */
export function openCollectionItem(item: CollectionItem, owner?: string) {
  const who = owner ? `?player=${owner}` : '';
  if ('entry' in item) router.push(`/collectible/${item.entry.course.id}/${item.entry.def.id}${who}`);
  else if ('card' in item) router.push(`/pack/${item.card.id}`);
  else router.push(`/achievement/${item.badge.def.id}${who}`);
}
