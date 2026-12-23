import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Collectible } from '@/art/components';
import { Badge, badgeProps } from '@/components/badge';
import { Animated, popIn, Tap } from '@/components/motion';
import { TIERS } from '@/data/config/game';
import type { Round } from '@/domain/types';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';
import { tierLine, tierName } from '@/domain/achievements';

/**
 * Everything a round earned: new collectibles, a ball-marker tier upgrade and achievements.
 * Derived from the data (earned roundId), so it works for any round, not just the one you just finished.
 * Items fade in one after another; `celebrate` adds a short lead-in and a slightly slower entrance.
 */
export function EarnedThisRound({ round, celebrate = false }: { round: Round; celebrate?: boolean }) {
  const data = useAppData();
  const course = round.kind === 'course' ? data.courseById(round.courseId) : undefined;
  const earned = data.earnedInRound(round);
  const items = earned.items;
  const tierUp = earned.tier ? TIERS.find((t) => t.tier === earned.tier!.tier) : undefined;
  const badges = earned.badges;
  const total = earned.total;
  if (total === 0) return null;

  const short = course ? shortCourseName(course.name) : '';
  let n = 0;
  const enter = () => popIn((celebrate ? 250 : 0) + n++ * 90, { duration: celebrate ? 420 : 320 });

  return (
    <View style={styles.wrap}>
      <Text style={styles.kicker}>Earned this round</Text>
      <View style={styles.grid}>
        {tierUp && course ? (
          <Animated.View entering={enter()} style={styles.cell}>
            <Tap scaleTo={0.92} onPress={() => router.push(`/collectible/${course.id}/ball-marker`)} style={styles.tap}>
              <Collectible courseId={course.id} region={course.region} sublabel={`${course.city} · ${course.state}`} kind="ball-marker" tier={tierUp.tier} label={short} size={76} />
              <Text style={styles.name}>{tierUp.name} tier</Text>
              <Text style={styles.sub} numberOfLines={2}>{tierUp.label}</Text>
            </Tap>
          </Animated.View>
        ) : null}
        {course && items.map((i) => (
          <Animated.View key={i.def.id} entering={enter()} style={styles.cell}>
            <Tap scaleTo={0.92} onPress={() => router.push(`/collectible/${course.id}/${i.def.id}`)} style={styles.tap}>
              <Collectible courseId={course.id} region={course.region} sublabel={`${course.city} · ${course.state}`} kind={i.def.kind} id={i.def.id} tier={null} label={short} size={76} />
              <Text style={styles.name} numberOfLines={1}>{i.def.name}</Text>
              <Text style={styles.sub} numberOfLines={2}>{i.def.howToEarn}</Text>
            </Tap>
          </Animated.View>
        ))}
        {badges.map((b) => (
          <Animated.View key={b.def.id} entering={enter()} style={styles.cell}>
            <Tap scaleTo={0.92} onPress={() => router.push('/achievements')} style={styles.tap}>
              <Badge {...badgeProps(b)} size={84} />
              <Text style={styles.name} numberOfLines={1}>{b.tier ? `${b.def.name} · ${tierName(b.tier)}` : b.def.name}</Text>
              <Text style={styles.sub} numberOfLines={2}>{b.def.tiers ? tierLine(b) : (b.times ?? 0) > 1 ? `Earned ${b.times} times` : b.def.description}</Text>
            </Tap>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.lg, gap: space.md, ...shadow.card },
  kicker: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.md },
  cell: { width: 96 },
  tap: { alignItems: 'center', gap: 2 },
  name: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, textAlign: 'center' },
  sub: { ...type.caption, fontSize: 10, color: colors.inkMuted, textAlign: 'center' },
}));
