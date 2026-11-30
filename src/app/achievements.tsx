import { router } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Badge } from '@/art/components';
import { Icon } from '@/components/icons';
import { Animated, enterItem, Tap } from '@/components/motion';
import { PremiumMark } from '@/components/premium';
import { ProgressBar, SheetScreen } from '@/components/ui';
import { tierLine, type AchievementCategory, type AchievementState } from '@/domain/achievements';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

const SECTIONS: { id: AchievementCategory; title: string; blurb: string }[] = [
  { id: 'career', title: 'Career', blurb: 'Running counts that level up: Bronze, Silver, Gold, Diamond.' },
  { id: 'game', title: 'Scoring', blurb: 'Milestones for how you play.' },
  { id: 'courses', title: 'Travel', blurb: 'Where your game has taken you.' },
  { id: 'collection', title: 'Collecting', blurb: 'Rewards for filling the Trophy Room.' },
  { id: 'sim', title: 'Simulator', blurb: 'A separate track for sim rounds.' },
  { id: 'secret', title: 'Secret', blurb: 'Hidden until you earn them. Keep playing.' },
];

/** Unearned secret badges show as a sealed envelope: no name, description or progress. */
const isHidden = (a: AchievementState) => !!a.def.secret && !a.earned;

/** Badge wall: "Next up" (closest to done), then a grid per category. */
export default function Achievements() {
  const data = useAppData();
  const all = data.achievements;
  // Premium badges a free player can't see yet don't count toward their totals.
  const counted = all.filter((a) => !a.locked);
  const earned = counted.filter((a) => a.earned).length;
  const waiting = all.filter((a) => a.earnedSilently).length;
  const next = all
    // Unearned badges with progress, and tiered counters heading for their next tier.
    .filter((a) => !a.def.secret && a.current > 0 && (a.def.tiers ? a.current < a.target : !a.earned))
    .sort((a, b) => b.current / b.target - a.current / a.target)
    .slice(0, 3);

  return (
    <SheetScreen title="Badges" back>
      <View style={styles.summary}>
        <Text style={styles.summaryValue}>{earned}<Text style={styles.summaryOf}> of {counted.length} earned</Text></Text>
        <ProgressBar value={earned} max={counted.length} />
        {waiting ? (
          <Tap onPress={() => router.push('/premium?feature=badges')} haptic="tap" scaleTo={0.98} accessibilityRole="button" style={styles.waiting}>
            <PremiumMark size={16} />
            <Text style={styles.waitingText}>You’ve already earned {waiting} Premium {waiting === 1 ? 'badge' : 'badges'}. Premium reveals {waiting === 1 ? 'it' : 'them'}.</Text>
          </Tap>
        ) : null}
      </View>

      {next.length ? (
        <View style={{ gap: space.sm }}>
          <Text style={styles.sectionTitle}>Next up</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md }}>
            {next.map((a, i) => (
              <Animated.View key={a.def.id} entering={enterItem(i)}>
                <Tap onPress={() => router.push(`/achievement/${a.def.id}`)} scaleTo={0.96} accessibilityRole="button" style={styles.nextCard}>
                  <Badge id={a.def.id} name={a.def.name} sim={a.def.track === 'sim'} earned={!!a.tier} tier={a.tier} size={60} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.nextName} numberOfLines={1}>{a.def.name}</Text>
                    <Text style={styles.nextDesc} numberOfLines={2}>{a.def.description}</Text>
                    <ProgressBar value={a.current} max={a.target} />
                    <Text style={styles.nextCount}>{a.def.tiers ? tierLine(a) : `${a.current} / ${a.target}`}</Text>
                  </View>
                </Tap>
              </Animated.View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {SECTIONS.map((s) => {
        // Earned first, then the rest; Premium badges a free player can't see yet go last.
        const list = all.filter((a) => a.def.category === s.id).sort((a, b) => Number(!!a.locked) - Number(!!b.locked) || Number(b.earned) - Number(a.earned));
        if (!list.length) return null;
        const open = list.filter((a) => !a.locked);
        return (
          <View key={s.id} style={{ gap: space.sm }}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>{s.title}</Text>
              <Text style={styles.sectionCount}>{open.filter((a) => a.earned).length}/{open.length}</Text>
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
  if (a.locked) {
    return (
      <Tap onPress={() => router.push('/premium?feature=badges')} scaleTo={0.94} accessibilityRole="button" accessibilityLabel="Premium badge" style={styles.cell}>
        {/* Faded like any badge you don't have yet; full strength if you've earned it already (upgrading reveals it). */}
        <Badge id="premium-locked" name="Premium" earned={!!a.earnedSilently} size={80} />
        <Text style={[styles.cellName, { color: colors.inkMuted }]}>{a.earnedSilently ? 'Earned · Premium' : 'Premium badge'}</Text>
      </Tap>
    );
  }
  if (isHidden(a)) {
    return (
      <Tap onPress={() => router.push(`/achievement/${a.def.id}`)} scaleTo={0.94} accessibilityRole="button" accessibilityLabel="Secret badge, not yet earned" style={styles.cell}>
        <Badge id="secret" name="?" earned={false} size={80} />
        <Text style={[styles.cellName, { color: colors.inkMuted }]}>Secret badge</Text>
      </Tap>
    );
  }
  return (
    <Tap onPress={() => router.push(`/achievement/${a.def.id}`)} scaleTo={0.94} accessibilityRole="button" accessibilityLabel={`${a.def.name}, ${a.def.tiers ? tierLine(a) : a.earned ? 'earned' : `${a.current} of ${a.target}`}`} style={styles.cell}>
      <View>
        <Badge id={a.def.id} name={a.def.name} sim={a.def.track === 'sim'} earned={a.earned} tier={a.tier} size={80} />
        {a.earned && !a.def.tiers ? <View style={styles.check}><Icon name="check" size={11} color={colors.cream} strokeWidth={2.6} /></View> : null}
      </View>
      <View style={styles.cellNameRow}>
        <Text style={[styles.cellName, !a.earned && { color: colors.inkMuted }, { flexShrink: 1 }]} numberOfLines={2}>{a.def.name}</Text>
        {a.def.premium ? <PremiumMark size={11} /> : null}
      </View>
      {a.def.tiers ? (
        // Tiered counter: always shows the running count against the next tier (or the top tier once past it).
        <View style={styles.cellTierWrap}>
          <ProgressBar value={Math.min(a.current, a.target)} max={a.target} />
          <Text style={styles.cellTier} numberOfLines={1}>{tierLine(a)}</Text>
        </View>
      ) : !a.earned ? (
        <View style={styles.cellProgress}>
          <ProgressBar value={a.current} max={a.target} />
        </View>
      ) : null}
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  summary: { gap: space.sm },
  summaryValue: { fontFamily: fonts.bodySemibold, fontSize: 28, color: colors.ink },
  summaryOf: { fontFamily: fonts.body, fontSize: 15, color: colors.inkMuted },
  cellTier: { ...type.caption, fontSize: 10, color: colors.inkMuted, textAlign: 'center', marginTop: 3 },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  sectionTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.fairway },
  sectionCount: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.inkMuted },
  blurb: { ...type.caption, color: colors.inkMuted, marginTop: -6 },
  nextCard: { width: 268, flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.md, marginVertical: space.sm, ...shadow.card },
  nextName: { fontFamily: fonts.display, fontSize: 15, color: colors.ink },
  nextDesc: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  nextCount: { ...type.caption, fontSize: 11, color: colors.ink, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: { width: 104, alignItems: 'center', gap: 4, paddingVertical: space.sm },
  cellNameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3 },
  waiting: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.sm },
  waitingText: { flex: 1, ...type.caption, color: colors.gold },
  cellName: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, textAlign: 'center' },
  cellProgress: { width: 64 },
  cellTierWrap: { alignSelf: 'stretch', paddingHorizontal: 4 },
  check: { position: 'absolute', right: 4, bottom: 4, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.cream },
}));
