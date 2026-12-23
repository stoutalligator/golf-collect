import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Badge, badgeBack, badgeProps, FlipBadge } from '@/components/badge';
import { Animated, enterItem, Tap } from '@/components/motion';
import { ProgressBar, SheetScreen } from '@/components/ui';
import { tierLine, type AchievementCategory, type AchievementState } from '@/domain/achievements';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

const SECTIONS: { id: AchievementCategory; title: string; blurb: string }[] = [
  { id: 'scoring', title: 'Scoring', blurb: 'What you shoot.' },
  { id: 'green', title: 'Tee to green', blurb: 'How you get there.' },
  { id: 'courses', title: 'Rounds and courses', blurb: 'Where and how often you play.' },
  { id: 'friends', title: 'Friends and tournaments', blurb: 'Playing with other people.' },
  { id: 'sim', title: 'Simulator', blurb: 'A separate track for sim rounds.' },
];

/** Unearned secret badges show a lock: no name, description or progress. */
const isHidden = (a: AchievementState) => !!a.def.secret && !a.earned;

/** Badge wall: "Next up" (closest to done), then a grid per topic. Tap an earned badge to turn it over. */
export default function Achievements() {
  const data = useAppData();
  const all = data.achievements;
  const earned = all.filter((a) => a.earned).length;
  const next = all
    // Unearned badges with progress, and tiered counters heading for their next tier.
    .filter((a) => !a.def.secret && a.current > 0 && (a.def.tiers ? a.current < a.target : !a.earned && a.target > 1))
    .sort((a, b) => b.current / b.target - a.current / a.target)
    .slice(0, 3);

  return (
    <SheetScreen title="Badges" back>
      <View style={styles.summary}>
        <Text style={styles.summaryValue}>{earned}<Text style={styles.summaryOf}> of {all.length} earned</Text></Text>
        <ProgressBar variant="fairway" value={earned} max={all.length} />
      </View>

      {next.length ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.sectionTitle}>Next up</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.nextScroll} contentContainerStyle={styles.nextRow}>
            {next.map((a, i) => (
              <Animated.View key={a.def.id} entering={enterItem(i)}>
                <Tap onPress={() => router.push(`/achievement/${a.def.id}`)} scaleTo={0.96} accessibilityRole="button" style={styles.nextCard}>
                  <Badge {...badgeProps(a)} size={60} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.nextName} numberOfLines={1}>{a.def.name}</Text>
                    <Text style={styles.nextDesc} numberOfLines={2}>{a.def.description}</Text>
                    <ProgressBar value={a.current} max={a.target} />
                    <Text style={styles.nextCount} numberOfLines={1}>{a.def.tiers ? tierLine(a) : `${a.current} / ${a.target}`}</Text>
                  </View>
                </Tap>
              </Animated.View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {SECTIONS.map((s) => {
        // Config order, so each badge keeps its place on the wall.
        const list = all.filter((a) => a.def.category === s.id);
        if (!list.length) return null;
        return (
          <View key={s.id} style={{ gap: space.sm }}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>{s.title}</Text>
              <Text style={styles.sectionCount}>{list.filter((a) => a.earned).length}/{list.length}</Text>
            </View>
            <Text style={styles.blurb}>{s.blurb}</Text>
            <View style={styles.grid}>
              {list.map((a) => <BadgeCell key={a.def.id} a={a} />)}
            </View>
          </View>
        );
      })}
    </SheetScreen>
  );
}

function BadgeCell({ a }: { a: AchievementState }) {
  const hidden = isHidden(a);
  const open = () => router.push(`/achievement/${a.def.id}`);
  // Three to a row, filling the width: the badge takes what a column allows.
  const size = Math.min(108, Math.floor((useWindowDimensions().width - space.lg * 2) / 3) - 12);
  const back = badgeBack(a);
  const name = hidden ? 'Secret badge' : a.def.name;
  const status = a.def.tiers ? tierLine(a) : a.def.repeat ? (a.times ? `×${a.times}` : 'Not yet') : a.earned ? 'Earned' : 'Not yet';
  return (
    <View style={styles.cell}>
      {back ? (
        <FlipBadge {...badgeProps(a)} size={size} back={back} label={name} />
      ) : (
        <Tap onPress={open} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={hidden ? 'Secret badge, not yet earned' : `${name}, ${status}`}>
          <Badge {...badgeProps(a)} size={size} />
        </Tap>
      )}
      <Tap onPress={open} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`${name} details`} style={styles.caption}>
        <Text style={[styles.cellName, !a.earned && { color: colors.inkMuted }]} numberOfLines={2}>{name}</Text>
        {a.def.tiers ? (
          // Tiered counter: always shows the running count against the next tier (or the top tier once past it).
          <View style={styles.cellTierWrap}>
            <ProgressBar variant="thin" value={Math.min(a.current, a.target)} max={a.target} />
            <Text style={styles.cellTier} numberOfLines={1}>{tierLine(a)}</Text>
          </View>
        ) : !a.earned && !hidden && a.target > 1 ? (
          <View style={styles.cellProgress}>
            <ProgressBar variant="thin" value={a.current} max={a.target} />
          </View>
        ) : null}
      </Tap>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  summary: { gap: space.sm },
  summaryValue: { fontFamily: fonts.bodySemibold, fontSize: 28, color: colors.ink },
  summaryOf: { fontFamily: fonts.body, fontSize: 15, color: colors.inkMuted },
  cellTier: { ...type.caption, fontSize: 11, color: colors.inkMuted, textAlign: 'center', marginTop: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  sectionTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.fairway },
  sectionCount: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.inkMuted },
  blurb: { ...type.caption, color: colors.inkMuted, marginTop: -6 },
  // A horizontal ScrollView clips at its edges: pad inside for the card shadow, and pull the same back outside.
  nextScroll: { marginHorizontal: -space.lg, marginTop: -space.sm, marginBottom: -space.xxl },
  nextRow: { gap: space.md, paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.xxl + space.sm },
  nextCard: { width: 268, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.md, ...shadow.card },
  nextName: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  // Always two lines tall, so every card is the same height.
  nextDesc: { ...type.caption, fontSize: 11, lineHeight: 15, height: 30, color: colors.inkMuted },
  nextCount: { ...type.caption, fontSize: 11, color: colors.ink, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', rowGap: space.sm },
  cell: { width: '33.33%', paddingHorizontal: 4, alignItems: 'center', gap: 4, paddingVertical: space.sm },
  caption: { alignSelf: 'stretch', alignItems: 'center', gap: 4 },
  cellName: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink, textAlign: 'center' },
  cellProgress: { width: 72 },
  cellTierWrap: { alignSelf: 'stretch', paddingHorizontal: 4 },
}));
