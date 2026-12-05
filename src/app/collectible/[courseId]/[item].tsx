import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Collectible } from '@/art/components';
import { Icon } from '@/components/icons';
import { PremiumTag } from '@/components/premium';
import { Button, Card, Empty, IconButton, Loading, ProgressBar } from '@/components/ui';
import { collectiblesForCourse, TIERS } from '@/data/config/game';
import { tierRank } from '@/domain/collection';
import { eclecticCard } from '@/domain/eclectic';
import type { RoundSummary } from '@/domain/stats';
import { formatDate } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';
import { Animated, popIn } from '@/components/motion';

/** Background circle and the collectible drawn inside it (~76%, so the ball marker's rim and wide patches keep a margin). */
const DISC = 250;
const ART = 190;


export default function CollectibleDetail() {
  const { courseId, item } = useLocalSearchParams<{ courseId: string; item: string }>();
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const { width } = useWindowDimensions();
  const { course, loading } = useCourse(courseId);
  const col = course ? data.collections.get(course.id) : undefined;
  const state = col?.items.find((i) => i.def.id === item);
  const def = state?.def ?? (course ? collectiblesForCourse(course).find((d) => d.id === item) : undefined);
  if (loading) return <Loading />;
  if (!course || !def) return <Empty title="Collectible not found" body="" />;

  const tier = col?.tier;
  const short = shortCourseName(course.name);
  const isMarker = def.kind === 'ball-marker';
  const nextTier = TIERS.find((t) => !tier || tierRank(t.tier) > tierRank(tier.tier));
  const framed = def.kind === 'framed-scorecard';
  const premiumLocked = !!state?.locked;
  // Your eclectic card here (your own rounds only), for the Framed Scorecard.
  const mine = data.roundsByDate.map((r) => data.summaries.get(r.id)).filter((s): s is RoundSummary => !!s);
  const eclectic = framed && state?.earned ? eclecticCard(course, mine) : null;
  const frameSize = Math.min(width - space.lg * 2, 420);
  const signed = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`);

  return (
    <View style={styles.root}>
      <View style={[styles.stage, { paddingTop: insets.top + space.sm }]}>
        <View style={[styles.topRow, { top: insets.top + space.sm }]}>
          <IconButton name="chevron-left" label="Back" onPress={() => router.back()} />
        </View>
        {framed ? (
          // Landscape keepsake: shown large, without the disc, with your scores written in.
          <Animated.View entering={popIn(0, { from: 0.94, duration: 420 })}>
            <Collectible courseId={course.id} region={course.region} kind={def.kind} id={def.id} label={short} size={frameSize} dim={!state?.earned} card={eclectic ?? undefined} />
          </Animated.View>
        ) : (
          /* The circle and the art share one box, so the art is always centered in it with an even margin. */
          <View style={styles.disc}>
            <Animated.View entering={popIn(0, { from: 0.9, duration: 420 })}>
              <Collectible courseId={course.id} region={course.region} sublabel={`${course.city} · ${course.state}`} kind={def.kind} id={def.id} tier={tier?.tier} label={short} size={ART} dim={!state?.earned} />
            </Animated.View>
          </View>
        )}
      </View>

      <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetContent}>
        {/* The art already carries the course name, so the title is just the item. */}
        <Text style={styles.title} accessibilityLabel={`${short} ${def.name}`}>{def.name}</Text>
        <Text style={styles.subtitle}>{framed ? 'Premium collectible' : isMarker ? 'Course collectible' : 'Course achievement'}</Text>
        <Text style={styles.body}>
          {framed ? `Your best score on each hole at ${course.name}, with the date you made it. Earned on your first round here; it gets better every time you come back.` : `${def.howToEarn.replace(/ here$/, '')} at ${course.name}.`}
        </Text>

        {premiumLocked ? (
          <Card style={styles.locked}>
            <View style={{ alignItems: 'center' }}><PremiumTag /></View>
            <Text style={styles.progressText}>{col?.played ? 'You’ve played here: Premium frames your card straight away.' : 'Play here with Premium to frame your card.'}</Text>
            <Button label="See Premium" onPress={() => router.push('/premium?feature=framed-scorecard')} />
          </Card>
        ) : eclectic ? (
          <Card style={styles.locked}>
            <Text style={styles.cardTotal}>{eclectic.total !== null ? `${eclectic.total} (${signed(eclectic.toPar!)})` : 'Card filling in'}</Text>
            <Text style={styles.progressText}>
              {[
                `${eclectic.rounds} ${eclectic.rounds === 1 ? 'round' : 'rounds'} here`,
                eclectic.firstTotal !== null && eclectic.total !== null && eclectic.total < eclectic.firstTotal ? `down ${eclectic.firstTotal - eclectic.total} since your first` : null,
                eclectic.improvements ? `${eclectic.improvements} ${eclectic.improvements === 1 ? 'hole' : 'holes'} improved` : 'beat any hole to improve it',
              ].filter(Boolean).join('  ·  ')}
            </Text>
            {state?.earnedOn ? <Text style={styles.progressText}>Framed {formatDate(state.earnedOn)}</Text> : null}
          </Card>
        ) : state?.earned ? (
          <Card style={styles.earned} onPress={state.roundId ? () => router.push(`/round/${state.roundId}`) : undefined}>
            <Icon name="check" size={18} color={colors.fairway} strokeWidth={2.2} />
            <View style={{ flex: 1 }}>
              <Text style={styles.earnedText}>Earned {state.earnedOn ? formatDate(state.earnedOn) : ''}</Text>
              {(state.times ?? 1) > 1 ? (
                <Text style={styles.timesText}>{state.times} times here{state.lastEarnedOn ? `  ·  latest ${formatDate(state.lastEarnedOn)}` : ''}</Text>
              ) : null}
            </View>
            {state.roundId ? <Icon name="chevron-right" size={16} color={colors.inkMuted} /> : null}
          </Card>
        ) : (
          <Card style={styles.locked}>
            <Text style={styles.lockedTitle}>Not yet earned</Text>
            {state?.progress ? (
              <View style={{ gap: 6 }}>
                <ProgressBar value={state.progress.current} max={state.progress.target} />
                <Text style={styles.progressText}>{state.progress.current} / {state.progress.target}</Text>
              </View>
            ) : null}
          </Card>
        )}

        {isMarker ? (
        <>
        <Text style={styles.section}>Your Tier</Text>
        <Text style={styles.tierStatus}>
          {tier ? `${TIERS.find((t) => t.tier === tier.tier)?.name} since ${formatDate(tier.earnedOn)}` : col?.played ? 'No tier yet' : 'Play here to start'}
          {nextTier ? `  ·  Next: ${nextTier.name} (${nextTier.label.toLowerCase()})` : '  ·  Top tier reached'}
        </Text>
        <View style={styles.tiers}>
          {TIERS.map((t) => {
            const reached = !!tier && tierRank(tier.tier) >= tierRank(t.tier);
            const current = tier?.tier === t.tier;
            return (
              <View key={t.tier} style={[styles.tier, current && styles.tierCurrent]}>
                <Collectible courseId={course.id} region={course.region} sublabel={`${course.city} · ${course.state}`} kind="ball-marker" tier={t.tier} label={short} size={58} dim={!reached} />
                <Text style={styles.tierName}>{t.name}</Text>
                <Text style={styles.tierRule}>{t.label}</Text>
              </View>
            );
          })}
        </View>
        <Text style={styles.tierNote}>The ball marker’s finish is set by your best 18 here.</Text>
        </>
        ) : framed ? (
          eclectic ? (
            <View style={styles.holeList}>
              {eclectic.holes.map((h) => (
                <View key={h.number} style={styles.holeRow}>
                  <Text style={styles.holeNo}>{h.number}</Text>
                  <Text style={styles.holePar}>Par {h.par}</Text>
                  <Text style={[styles.holeBest, h.best !== null && h.best < h.par && styles.holeUnder]}>{h.best ?? '—'}</Text>
                  <Text style={styles.holeDate}>{h.date ? formatDate(h.date) : 'Not played yet'}</Text>
                </View>
              ))}
            </View>
          ) : null
        ) : (
          <Text style={styles.tierNote}>Course achievements have one finish; only the ball marker is tiered by your score.</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  stage: { height: 340, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  topRow: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', zIndex: 2 },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, backgroundColor: colors.cream },
  sheetContent: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2 },
  title: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.fairway, textAlign: 'center' },
  subtitle: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center' },
  body: { ...type.body, color: colors.ink, textAlign: 'center' },
  earned: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.md },
  earnedText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  timesText: { ...type.caption, color: colors.inkMuted },
  locked: { padding: space.lg, gap: space.sm },
  lockedTitle: { ...type.label, color: colors.gold, textAlign: 'center' },
  progressText: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  section: { ...type.displayS, color: colors.ink, marginTop: space.sm },
  tierStatus: { ...type.caption, fontSize: 13, color: colors.inkMuted, marginTop: -space.sm },
  tiers: { flexDirection: 'row', gap: space.xs },
  tier: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.md, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
  tierCurrent: { backgroundColor: colors.goldSoft + '88', borderColor: colors.gold },
  tierName: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  tierRule: { ...type.caption, fontSize: 10, color: colors.inkMuted, textAlign: 'center' },
  tierNote: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  cardTotal: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.fairway, textAlign: 'center' },
  holeList: { borderRadius: radius.md, backgroundColor: colors.paper, paddingVertical: space.xs },
  holeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 7 },
  holeNo: { width: 22, fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  holePar: { width: 48, ...type.caption, color: colors.inkMuted },
  holeBest: { width: 28, fontFamily: fonts.displayBold, fontSize: 18, color: colors.fairway, textAlign: 'center' },
  holeUnder: { color: colors.danger },
  holeDate: { flex: 1, ...type.caption, color: colors.inkMuted, textAlign: 'right' },
}));
