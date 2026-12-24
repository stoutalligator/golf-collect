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
import { EarnedAgainBadge, TierUpBadge, UnlockBadge } from '@/components/badge-moments';
import { CARD_SETS } from '@/data/config/cards';
import { cardSetsFor, type CourseCard } from '@/domain/cards';
import { Avatar } from '@/components/social';
import { TIERS } from '@/data/config/game';
import { tierRank, ruleHole } from '@/domain/collection';
import { eclecticCard, eclecticChanges } from '@/domain/eclectic';
import { formatToPar } from '@/domain/stats';
import type { Round } from '@/domain/types';
import { tierLine, tierName, type AchievementState } from '@/domain/achievements';
import { haptics } from '@/lib/haptics';
import { shortCourseName } from '@/lib/names';
import { matchLine, matchStatus, teamNumbers } from '@/domain/teams';
import { useAppData } from '@/state/app-data';
import { fonts, palettes, radius, space, themed, type } from '@/theme';
import { FadeIn } from 'react-native-reanimated';


/** The reveal is an always-dark celebration: it looks the same in light and dark mode. */
const colors = palettes.light;
/** A collectible's condition with the course named instead of "here". */
const atCourse = (howToEarn: string, course: string) =>
  /here/i.test(howToEarn) ? howToEarn.replace(/here/i, `at ${course}`) : `${howToEarn} · ${course}`;

type Step =
  | { kind: 'score' }
  | { kind: 'tier'; tier: (typeof TIERS)[number] }
  | { kind: 'item'; id: string; itemKind: string; name: string; howToEarn: string; hole?: number }
  | { kind: 'pack'; card: CourseCard }
  | { kind: 'badge'; state: AchievementState; line?: string }
  | { kind: 'collectibles'; rewards: Unlock[] }
  | { kind: 'badges'; states: AchievementState[] }
  | { kind: 'done' };

/** A collectible unlocked this round: a ball marker tier, or one of the course's items. */
type Unlock = Extract<Step, { kind: 'tier' | 'item' }>;

/** How many rewards a step shows. */
const rewardsIn = (s: Step) => (s.kind === 'badges' ? s.states.length : s.kind === 'collectibles' ? s.rewards.length : s.kind === 'score' || s.kind === 'done' ? 0 : 1);

/**
 * The moment after "Finish Round": your score, then each thing the round earned revealed one at a time
 * (ball-marker tier, new collectibles, badges), then a wrap-up with the group's scores and what's next.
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

  const hasRound = !!round;
  const steps = useMemo<Step[]>(() => {
    if (!hasRound) return [{ kind: 'done' }];
    const rest = [...cards.map((card) => ({ kind: 'pack' as const, card })), ...earnedSteps];
    // Nothing earned: the score screen carries the wrap-up itself (one screen, not three).
    return [{ kind: 'score' }, ...rest, ...(rest.length ? [{ kind: 'done' as const }] : [])];
  }, [hasRound, cards, earnedSteps]);
  const [opened, setOpenedPacks] = useState<string[]>([]);
  const [at, setAt] = useState(0);
  const step = steps[at];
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
        {rewards && step.kind !== 'score' && step.kind !== 'done' && step.kind !== 'badges' && step.kind !== 'collectibles' ? <Text style={styles.counter}>{rewardNo} of {rewards}</Text> : null}
      </View>

      <Animated.View key={`${at}-${zoom ? 'zoom' : 'all'}`} entering={FadeIn.duration(260)} style={styles.stage}>
        {shown.kind === 'score' ? (
          <>
            <Text style={styles.kicker}>Round complete</Text>
            <Text style={styles.course} numberOfLines={2}>{data.roundCourseName(round)}</Text>
            <CountUp value={summary.strokes} style={styles.score} duration={900} />
            <Text style={styles.toPar}>{formatToPar(summary.toPar)}  ·  {summary.holesPlayed} holes</Text>
            <View style={styles.facts}>
              <Fact label="Birdies" value={String(summary.birdies + summary.eagles)} />
              <Fact label="Pars" value={String(summary.pars)} />
              <Fact label="Putts" value={summary.putts.entered ? String(summary.putts.total) : '—'} />
            </View>
            {rewards || !checked ? null : <WrapUp round={round} rewards={0} compact />}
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
        ) : (
          <WrapUp round={round} rewards={rewards} />
        )}
      </Animated.View>

      <Footer>
        {zoom ? (
          <Primary label="Back to all" onPress={() => setZoom(undefined)} />
        ) : step.kind === 'score' && !checked ? (
          <Primary label="One moment…" onPress={() => {}} />
        ) : step.kind === 'done' ? (
          <>
            <Primary label="See scorecard" onPress={scorecard} />
            <Secondary label="Done" onPress={() => router.replace('/')} />
          </>
        ) : step.kind === 'score' && !rewards ? (
          <>
            <Primary label="See scorecard" onPress={scorecard} />
            <Secondary label="Done" onPress={() => router.replace('/')} />
          </>
        ) : step.kind === 'score' ? (
          <Primary label={`Reveal ${rewards === 1 ? 'your reward' : `${rewards} rewards`}`} onPress={next} />
        ) : step.kind === 'pack' ? (
          opened.includes((step as { card?: CourseCard }).card?.id ?? '') ? <Primary label={rewardNo === rewards ? 'Continue' : 'Next'} onPress={next} /> : <Text style={styles.sub}> </Text>
        ) : step.kind === 'badges' || step.kind === 'collectibles' ? (
          <Primary label="Continue" onPress={next} />
        ) : (
          <>
            <Primary label={rewardNo === rewards ? 'Continue' : 'Next'} onPress={next} />
            <Secondary label="Skip" onPress={() => setAt(steps.length - 1)} />
          </>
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

/** Last step: everything earned, the group's scores, and what to chase next at this course. */
/** Group leaderboard and "next here". `compact` = shown under the score (no rewards), without its own heading. */
function WrapUp({ round, rewards, compact = false }: { round: Round; rewards: number; compact?: boolean }) {
  const data = useAppData();
  const course = round.kind === 'course' ? data.courseById(round.courseId) : undefined;
  const col = course ? data.collections.get(course.id) : undefined;
  const current = col?.tier?.tier;
  const nextTier = TIERS.find((t) => !current || tierRank(t.tier) > tierRank(current));
  const group = useMemo(() => {
    const all = data.roundGroup(round);
    const teams = teamNumbers(all);
    return all
      .map((r) => ({
        r, s: data.summaries.get(r.id), p: data.playerById(r.ownerId ?? data.me.id),
        // Scramble teams read "Team 2 · Mike, Dana"; individual rounds the player's first name.
        label: teams.get(r.id) ? `Team ${teams.get(r.id)}` : undefined,
        members: r.playerIds.map((pid) => data.playerById(pid)).filter((x): x is NonNullable<typeof x> => !!x),
      }))
      .filter((x) => x.s && x.p)
      .sort((a, b) => a.s!.strokes - b.s!.strokes);
  }, [data, round]);
  const side = data.sideMatchFor(round);
  // Framed Scorecard (Premium): holes this round improved, once the card already existed (the first round frames it).
  const framed = col?.items.find((i) => i.def.kind === 'framed-scorecard');
  const better = course && data.premium && framed?.earned && framed.roundId !== round.id
    ? eclecticChanges(course, data.meData.framedRounds, round.id)
    : [];
  const versus = group.length === 2 && group.every((g) => g.s!.isComplete)
    ? matchLine(matchStatus(group[0].r.scores[group[0].r.ownerId ?? data.me.id] ?? [], group[1].r.scores[group[1].r.ownerId ?? data.me.id] ?? [], round.holeNumbers.length),
      group[0].label ?? (group[0].p!.id === data.me.id ? 'You' : group[0].p!.name.split(' ')[0]),
      group[1].label ?? (group[1].p!.id === data.me.id ? 'You' : group[1].p!.name.split(' ')[0]))
    : undefined;

  return (
    <View style={{ gap: space.lg, alignSelf: 'stretch' }}>
      {compact ? null : (
        <>
          <Text style={styles.kicker}>{round.format === 'scramble' ? 'Scramble saved · just for fun' : rewards ? `${rewards} earned this round` : 'Round saved'}</Text>
          <Text style={styles.course}>{course ? shortCourseName(course.name) : data.roundCourseName(round)}</Text>
        </>
      )}
      {better.length ? (
        <Text style={styles.versus}>
          Framed Scorecard · {better.length} {better.length === 1 ? 'hole' : 'holes'} better: {better.slice(0, 3).map((c) => `${c.number} (${c.was}→${c.now})`).join(', ')}{better.length > 3 ? '…' : ''}
        </Text>
      ) : null}
      {group.length > 1 ? (
        <View style={styles.board}>
          {side ? <Text style={styles.versus}>Best ball{side.sm.basis === 'net' ? ' (net)' : ''}: {side.line}</Text> : versus ? <Text style={styles.versus}>{versus} · match play</Text> : null}
          {group.map(({ r, s, p, label, members }, i) => (
            <Animated.View key={r.id} entering={popIn(80 + i * 70, { from: 0.96 })} style={[styles.boardRow, i > 0 && styles.boardRule]}>
              <Text style={styles.boardPos}>{i + 1}</Text>
              <View style={styles.ring}><Avatar player={p!} size={30} /></View>
              <Text style={styles.boardName} numberOfLines={1}>{label ? `${label} · ${members.map((m) => (m.id === data.me.id ? 'You' : m.name.split(' ')[0])).join(', ')}` : p!.id === data.me.id ? 'You' : p!.name.split(' ')[0]}</Text>
              <Text style={styles.boardScore}>{s!.strokes}</Text>
              <Text style={styles.boardToPar}>{formatToPar(s!.toPar)}</Text>
            </Animated.View>
          ))}
        </View>
      ) : null}
      {round.kind === 'course' && round.format !== 'scramble' && nextTier ? (
        <View style={styles.nextUp}>
          <Text style={styles.nextLabel}>Next here</Text>
          <Text style={styles.nextText}>{nextTier.label} for the {nextTier.name} ball marker</Text>
        </View>
      ) : null}
    </View>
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

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factValue}>{value}</Text>
      <Text style={styles.factLabel}>{label}</Text>
    </View>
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
  board: { borderRadius: radius.lg, backgroundColor: 'rgba(246,239,227,0.06)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(233,220,190,0.25)', paddingHorizontal: space.md },
  versus: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.gold, textAlign: 'center', paddingVertical: space.sm },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2 },
  boardRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(233,220,190,0.2)' },
  boardPos: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.goldSoft, width: 14 },
  ring: { borderRadius: 17, borderWidth: 1.5, borderColor: 'rgba(233,220,190,0.55)', padding: 1 },
  boardName: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.cream },
  boardScore: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.cream, fontVariant: ['tabular-nums'] },
  boardToPar: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.goldSoft, minWidth: 36, textAlign: 'right' },
  nextUp: { alignItems: 'center', gap: 4, paddingVertical: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: 'rgba(179,149,86,0.4)', borderStyle: 'dashed' },
  nextLabel: { ...type.label, color: colors.gold },
  nextText: { ...type.body, fontSize: 15, color: colors.cream, textAlign: 'center', paddingHorizontal: space.md },
  footer: { gap: space.sm, paddingTop: space.md },
  primary: { minHeight: 54, borderRadius: radius.pill, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.fairway },
  secondary: { minHeight: 46, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.goldSoft },
}));
