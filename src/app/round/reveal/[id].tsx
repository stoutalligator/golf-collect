import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Collectible, Mark } from '@/art/components';
import { Animated, CountUp, popIn, Tap } from '@/components/motion';
import { PackReveal } from '@/components/pack-reveal';
import { Badge, badgeKind, badgeProps } from '@/components/badge';
import { RewardGrid } from '@/components/reward-grid';
import { gameName } from '@/components/side-games/board';
import { SideGameResultBlock, SideGameStandings } from '@/components/side-games/result';
import { EarnedAgainBadge, TierUpBadge, UnlockBadge } from '@/components/badge-moments';
import { CARD_SETS } from '@/data/config/cards';
import { cardSetsFor, type CourseCard } from '@/domain/cards';
import { TIERS } from '@/data/config/game';
import { ruleHole } from '@/domain/collection';
import { eclecticCard } from '@/domain/eclectic';
import { formatToPar } from '@/domain/stats';
import { tierLine, tierName, type AchievementState } from '@/domain/achievements';
import { haptics } from '@/lib/haptics';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { fonts, palettes, radius, space, themed, type } from '@/theme';
import { FadeIn, FadeInDown, FadeOutLeft, SlideInRight } from 'react-native-reanimated';


/** The reveal is an always-dark celebration: it looks the same in light and dark mode. */
const colors = palettes.light;
/** A collectible's condition with the course named instead of "here". */
const atCourse = (howToEarn: string, course: string) =>
  /here/i.test(howToEarn) ? howToEarn.replace(/here/i, `at ${course}`) : `${howToEarn} · ${course}`;

type Step =
  | { kind: 'score' }
  | { kind: 'result' }
  | { kind: 'tier'; tier: (typeof TIERS)[number] }
  | { kind: 'item'; id: string; itemKind: string; name: string; howToEarn: string; hole?: number }
  | { kind: 'pack'; card: CourseCard }
  | { kind: 'badge'; state: AchievementState; line?: string }
  | { kind: 'collectibles'; rewards: Unlock[] }
  | { kind: 'badges'; states: AchievementState[] };

/** A collectible unlocked this round: a ball marker tier, or one of the course's items. */
type Unlock = Extract<Step, { kind: 'tier' | 'item' }>;

/** How many rewards a step shows. */
const rewardsIn = (s: Step) => (s.kind === 'badges' ? s.states.length : s.kind === 'collectibles' ? s.rewards.length : s.kind === 'score' || s.kind === 'result' ? 0 : 1);

/**
 * The moment after "Finish Round": your score, how the side game finished (if there was one), then each thing the
 * round earned revealed one at a time (ball-marker tier, new collectibles, badges). The last screen leads to the
 * scorecard.
 */
export default function Reveal() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const round = data.roundById(id);
  const summary = round ? data.summaries.get(round.id) : undefined;
  const course = round?.kind === 'course' ? data.courseById(round.courseId) : undefined;

  // Freeze the rewards when the screen opens so a background refresh can't reshuffle the sequence.
  const [earnedSteps] = useState<Step[]>(() => {
    if (!round) return [];
    const earned = data.earnedInRound(round);
    const tier = earned.tier ? TIERS.find((t) => t.tier === earned.tier!.tier) : undefined;
    const unlocks: Unlock[] = [
      ...(tier ? [{ kind: 'tier' as const, tier }] : []),
      ...earned.items.map((i) => ({ kind: 'item' as const, id: i.def.id, itemKind: i.def.kind, name: i.def.name, howToEarn: i.def.howToEarn, hole: ruleHole(i.def) })),
    ];
    // One of something gets the full moment; more are laid out together, to tap through at your own pace.
    return [
      ...(unlocks.length > 1 ? [{ kind: 'collectibles' as const, rewards: unlocks }] : unlocks),
      ...(earned.badges.length > 1 ? [{ kind: 'badges' as const, states: earned.badges }] : earned.badges.map(badgeStep)),
    ];
  });

  // Trading cards: a live round at a real course may have earned a pack from each set that's open. Ask the server
  // (it also makes the draws), retrying briefly while the round uploads. A card earned offline waits at the course.
  const eligible = !!round && round.kind === 'course' && round.format !== 'scramble'
    && cardSetsFor(round.date, CARD_SETS).some((s) => !data.cards.some((c) => c.courseId === round.courseId && c.setId === s.id && c.openedAt));
  const [checked, setChecked] = useState(!eligible);
  const [cards, setCards] = useState<CourseCard[]>([]);
  useEffect(() => {
    if (!eligible || !round) return;
    let live = true;
    (async () => {
      for (let i = 0; i < 3 && live; i++) {
        try {
          const all = await data.claimCards();
          const mine = all.filter((c) => c.courseId === round.courseId && !c.openedAt && c.roundId === round.id);
          if (mine.length) { if (live) setCards(mine); break; }
          if (all.some((c) => c.roundId === round.id)) break;
        } catch { /* offline: leave it for later */ }
        await new Promise((r) => setTimeout(r, 1200));
      }
      if (live) setChecked(true);
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The side game (or the 2v2 best-ball match) gets its own screen right after the score.
  const game = round ? data.sideGameFor(round) : undefined;
  const bestBall = round ? data.sideMatchFor(round) : undefined;
  const hasResult = !!game || !!bestBall;
  const steps = useMemo<Step[]>(() => [
    { kind: 'score' },
    ...(hasResult ? [{ kind: 'result' as const }] : []),
    ...cards.map((card) => ({ kind: 'pack' as const, card })),
    ...earnedSteps,
  ], [hasResult, cards, earnedSteps]);
  const [opened, setOpenedPacks] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const step = steps[at];
  // The score's button waits for the number and its details to land, counted from when the screen opens.
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLanded(true), 2400);
    return () => clearTimeout(t);
  }, []);
  const last = at === steps.length - 1;
  // A reward opened up from a grid.
  const [zoom, setZoom] = useState<Step>();
  const rewards = steps.reduce((n, s) => n + rewardsIn(s), 0);
  const rewardNo = steps.slice(0, at + 1).reduce((n, s) => n + rewardsIn(s), 0);

  useEffect(() => {
    if (step.kind === 'tier' || step.kind === 'item' || step.kind === 'badge' || step.kind === 'badges' || step.kind === 'collectibles') {
      const t = setTimeout(() => haptics.success(), 180);
      return () => clearTimeout(t);
    }
  }, [step.kind, at]);

  const scorecard = () => router.replace(`/round/${id}`);
  if (!round || !summary) {
    return (
      <Shell insets={insets}>
        <Text style={styles.title}>Round saved</Text>
        <Footer><Primary label="See scorecard" onPress={scorecard} /></Footer>
      </Shell>
    );
  }

  const short = course ? shortCourseName(course.name) : data.roundCourseName(round);
  const next = () => setAt((i) => Math.min(i + 1, steps.length - 1));
  const shown = zoom ?? step;
  const rewardLabel = `Reveal ${rewards === 1 ? 'your reward' : `${rewards} rewards`}`;

  // Your best card here, for a Framed Scorecard earned or improved by this round.
  const card = course ? eclecticCard(course, data.meData.framedRounds) : undefined;
  const art = (u: Unlock, size: number) => (course
    ? u.kind === 'tier'
      ? <Collectible courseId={course.id} kind="ball-marker" tier={u.tier.tier} size={size} />
      : <Collectible courseId={course.id} kind={u.itemKind as never} size={size} card={u.itemKind === 'framed-scorecard' ? card : undefined} hole={u.hole} />
    : null);
  const unlockKey = (u: Unlock) => (u.kind === 'tier' ? 'tier' : u.id);
  // Short enough to sit under the art; the course is named above the grid.
  const unlockReason = (u: Unlock) => (u.kind === 'tier' ? u.tier.label : u.itemKind === 'framed-scorecard' ? 'Your first round here' : u.howToEarn);

  return (
    <Shell insets={insets}>
      <View style={styles.top}>
        <Mark size={30} onDark />
        {rewards && step.kind !== 'score' && step.kind !== 'result' && step.kind !== 'badges' && step.kind !== 'collectibles' ? <Text style={styles.counter}>{rewardNo} of {rewards}</Text> : null}
      </View>

      <Animated.View
        key={`${at}-${zoom ? 'zoom' : 'all'}`}
        entering={zoom || at === 0 ? FadeIn.duration(260) : SlideInRight.duration(380)}
        exiting={zoom ? undefined : FadeOutLeft.duration(180)}
        style={styles.stage}>
        {shown.kind === 'result' ? (
          game ? (
            <View style={styles.resultStage}>
              <SideGameResultBlock view={game} meId={data.me.id} size={84} animate />
              <SideGameStandings view={game} meId={data.me.id} />
            </View>
          ) : bestBall ? (
            <>
              <Text style={styles.kicker}>2v2 best ball{bestBall.sm.basis === 'net' ? ' · net' : ''}</Text>
              <Text style={styles.title}>{bestBall.line}</Text>
            </>
          ) : null
        ) : shown.kind === 'score' ? (
          <>
            <Text style={styles.kicker}>Round complete</Text>
            <Text style={styles.course} numberOfLines={2}>{data.roundCourseName(round)}</Text>
            <CountUp value={summary.strokes} style={styles.score} duration={1600} ticks />
            <Animated.Text entering={FadeInDown.duration(280).delay(1750)} style={styles.toPar}>{formatToPar(summary.toPar)}  ·  {summary.holesPlayed} holes</Animated.Text>
            <View style={styles.facts}>
              <Fact order={0} label="Birdies" value={String(summary.birdies + summary.eagles)} />
              <Fact order={1} label="Pars" value={String(summary.pars)} />
              <Fact order={2} label="Putts" value={summary.putts.entered ? String(summary.putts.total) : '—'} />
            </View>
            {round.format === 'scramble' ? <Text style={styles.sub}>Team scramble · just for fun</Text> : null}
          </>
        ) : shown.kind === 'tier' && course ? (
          <Reward kicker={`${shown.tier.name} tier`} title={`${shown.tier.name} ball marker`} sub={`${shown.tier.label} at ${short}`}>
            {art(shown, 190)}
          </Reward>
        ) : shown.kind === 'item' && course ? (
          // What unlocked it, with the course named: "Make a birdie here" → "Make a birdie at Keney Park".
          <Reward kicker="New collectible" title={shown.name} sub={atCourse(shown.howToEarn, short)}>
            {art(shown, 190)}
          </Reward>
        ) : shown.kind === 'pack' && course ? (
          <PackReveal course={course} setId={shown.card.setId} variantId={shown.card.variant} date={round.date} roundId={round.id}
            onRevealed={() => { setOpenedPacks((o) => [...o, shown.card.id]); void data.openCard(shown.card.id).catch(() => {}); }} />
        ) : shown.kind === 'badge' ? (
          <BadgeReward state={shown.state} line={shown.line} roundId={round.id} />
        ) : shown.kind === 'collectibles' ? (
          <RewardGrid
            kicker={short}
            title={`You unlocked ${shown.rewards.length} collectibles`}
            rewards={shown.rewards.map((u) => ({ key: unlockKey(u), label: u.kind === 'tier' ? `${u.tier.name} marker` : u.name, reason: unlockReason(u), art: (size) => art(u, size) }))}
            onPick={(key) => setZoom(shown.rewards.find((u) => unlockKey(u) === key))}
          />
        ) : shown.kind === 'badges' ? (
          <RewardGrid
            kicker="Badges"
            title={`You earned ${shown.states.length} badges`}
            rewards={shown.states.map((s) => ({ key: s.def.id, label: s.def.name, art: (size) => <Badge {...badgeProps(s)} size={size} onDark /> }))}
            onPick={(key) => { const s = shown.states.find((x) => x.def.id === key); if (s) setZoom(badgeStep(s)); }}
          />
        ) : null}
      </Animated.View>

      <Footer>
        {zoom ? (
          <Primary label="Back to all" onPress={() => setZoom(undefined)} />
        ) : step.kind === 'score' && !landed ? (
          <View style={{ height: 54 }} />
        ) : step.kind === 'score' && !checked ? (
          <Primary label="One moment…" onPress={() => {}} />
        ) : (
          <Animated.View key={step.kind} entering={step.kind === 'score' ? FadeInDown.duration(300) : step.kind === 'result' ? FadeInDown.duration(300).delay(1700) : undefined} style={{ gap: space.sm }}>
            {step.kind === 'pack' && !opened.includes(step.card.id) ? (
              <Text style={styles.sub}> </Text>
            ) : last ? (
              <>
                <Primary label="See scorecard" onPress={scorecard} />
                <Secondary label="Done" onPress={() => router.replace('/')} />
              </>
            ) : step.kind === 'score' ? (
              <Primary label={hasResult ? `${game ? gameName(game.sg.game) : 'Best Ball'} Results` : rewardLabel} onPress={next} />
            ) : step.kind === 'result' ? (
              <Primary label={rewardLabel} onPress={next} />
            ) : (
              <>
                <Primary label={step.kind === 'badges' || step.kind === 'collectibles' || rewardNo === rewards ? 'Continue' : 'Next'} onPress={next} />
                {step.kind === 'badges' || step.kind === 'collectibles' || step.kind === 'pack' ? null : <Secondary label="Skip" onPress={() => setAt(steps.length - 1)} />}
              </>
            )}
          </Animated.View>
        )}
      </Footer>
    </Shell>
  );
}

const badgeStep = (b: AchievementState) => ({ kind: 'badge' as const, state: b, line: b.def.tiers ? tierLine(b) : undefined });

/** A badge's reward screen: a new tier, another time, or unlocked for the first time. */
function BadgeReward({ state, line, roundId }: { state: AchievementState; line?: string; roundId: string }) {
  const { def, tier, times } = state;
  const at = def.tiers?.findIndex((t) => t.tier === tier) ?? -1;
  const [reached, setReached] = useState(false);
  if (def.tiers && tier && at > 0) {
    // The count before this round is everything logged ahead of it. The new tier is named once the badge changes.
    const from = Math.max(0, state.log?.indexOf(roundId) ?? 0);
    return (
      <Reward
        kicker={reached ? 'Tier up' : 'Almost there'}
        title={reached ? `${def.name} · ${tierName(tier)}` : def.name}
        sub={reached ? line ?? def.description : `${from.toLocaleString('en-US')} before this round`}>
        <TierUpBadge id={def.id} size={170} previous={def.tiers[at - 1].tier} tier={tier} from={from} to={state.current} at={def.tiers[at].at} onReached={() => setReached(true)} />
      </Reward>
    );
  }
  const again = (times ?? 0) > 1;
  return (
    <Reward kicker={again ? 'Earned again' : 'Badge unlocked'} title={tier ? `${def.name} · ${tierName(tier)}` : def.name} sub={line ?? def.description}>
      {again ? <EarnedAgainBadge {...badgeProps(state)} size={170} times={times!} /> : <UnlockBadge {...badgeProps(state)} kind={badgeKind(def)} size={170} />}
    </Reward>
  );
}

function Reward({ kicker, title, sub, children }: { kicker: string; title: string; sub: string; children: ReactNode }) {
  return (
    <>
      <Text style={styles.kicker}>{kicker}</Text>
      <View style={styles.art}>
        <Animated.View entering={FadeIn.duration(700).delay(60)} style={styles.halo} />
        <Animated.View entering={popIn(120, { from: 0.88, duration: 520 })}>{children}</Animated.View>
      </View>
      <Animated.View entering={FadeIn.duration(360).delay(380)} style={{ alignItems: 'center', gap: 4 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </Animated.View>
    </>
  );
}

function Shell({ insets, children }: { insets: { top: number; bottom: number }; children: ReactNode }) {
  return (
    <View style={[styles.root, { paddingTop: insets.top + space.md, paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>{children}</ScrollView>
    </View>
  );
}

const Footer = ({ children }: { children: ReactNode }) => <View style={styles.footer}>{children}</View>;

function Primary({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tap haptic="press" scaleTo={0.97} onPress={onPress} accessibilityRole="button" style={styles.primary}>
      <Text style={styles.primaryText}>{label}</Text>
    </Tap>
  );
}

function Secondary({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tap haptic="tap" scaleTo={0.97} onPress={onPress} accessibilityRole="button" style={styles.secondary}>
      <Text style={styles.secondaryText}>{label}</Text>
    </Tap>
  );
}

function Fact({ label, value, order }: { label: string; value: string; order: number }) {
  return (
    <Animated.View entering={popIn(1900 + order * 170)} style={styles.fact}>
      <Text style={styles.factValue}>{value}</Text>
      <Text style={styles.factLabel}>{label}</Text>
    </Animated.View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.fairwayDeep, paddingHorizontal: space.lg },
  scroll: { flexGrow: 1, gap: space.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 32 },
  counter: { ...type.label, color: colors.goldSoft },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, paddingVertical: space.lg },
  kicker: { ...type.label, color: colors.gold, textAlign: 'center' },
  course: { fontFamily: fonts.displayItalic, fontSize: 26, lineHeight: 32, color: colors.cream, textAlign: 'center' },
  score: { fontFamily: fonts.displayBold, fontSize: 112, lineHeight: 124, color: colors.cream, fontVariant: ['tabular-nums'] },
  toPar: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.goldSoft },
  facts: { flexDirection: 'row', gap: space.md, marginTop: space.md },
  fact: { minWidth: 84, alignItems: 'center', paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(233,220,190,0.35)' },
  factValue: { fontFamily: fonts.bodyBold, fontSize: 22, color: colors.cream, fontVariant: ['tabular-nums'] },
  factLabel: { ...type.caption, color: colors.goldSoft },
  art: { width: 260, height: 260, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 250, height: 250, borderRadius: 125, backgroundColor: 'rgba(179,149,86,0.16)', borderWidth: 1, borderColor: 'rgba(179,149,86,0.35)' },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.cream, textAlign: 'center' },
  sub: { ...type.body, fontSize: 15, color: colors.goldSoft, textAlign: 'center', maxWidth: 300 },
  resultStage: { alignSelf: 'stretch', gap: space.lg },
  footer: { gap: space.sm, paddingTop: space.md },
  primary: { minHeight: 54, borderRadius: radius.pill, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.fairway },
  secondary: { minHeight: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.goldSoft },
}));
