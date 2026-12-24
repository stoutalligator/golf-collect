import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Collectible } from '@/art/components';
import { Backdrop } from '@/components/backdrop';
import { CourseUnavailable } from '@/components/course-unavailable';
import { FramedCard } from '@/components/framed-card';
import { HoleMap } from '@/components/hole-map';
import { Icon } from '@/components/icons';
import { Animated, popIn, Tap } from '@/components/motion';
import { PremiumTag } from '@/components/premium';
import { Button, Card, Empty, IconButton, Loading, ProgressBar, SheetScreen } from '@/components/ui';
import { collectiblesForCourse, TIERS } from '@/data/config/game';
import { useHoleMap } from '@/data/hole-maps';
import { ruleHole, tierRank } from '@/domain/collection';
import { eclecticCard, eclecticRounds, type EclecticHole } from '@/domain/eclectic';
import { teeSpot } from '@/domain/holeMap';
import { itemMoments, tierMoments, type Moment } from '@/domain/moments';
import { SHOWCASE_MAX, showcaseKey, toggleShowcase, type ShowcaseItem } from '@/domain/showcase';
import type { RoundSummary } from '@/domain/stats';
import type { Tier } from '@/domain/types';
import { formatDate } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, palettes, radius, shadow, space, themed, type } from '@/theme';

const MAP_HEIGHT = 230;
const ITEM = 230;
const FRAME = 270;
const MEDAL = 58;
/** How far the figures ride up over the case. */
const OVERLAP = 34;

/** "8/23": short enough to sit under a hole's score. */
const shortDate = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/**
 * One collectible in its display case: the course name over the piece on felt (tap to turn it over), a few figures, then
 * the hole that earned it on the course map (where the course has one) and the way to that round. The Framed Scorecard
 * shows your card underneath instead of figures.
 */
export default function CollectibleDetail() {
  const { courseId, item, player } = useLocalSearchParams<{ courseId: string; item: string; player?: string }>();
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const { width } = useWindowDimensions();
  const { course, loading, missing, retry } = useCourse(courseId);
  // What the player tapped: a tier, a visit or a hole. Nothing tapped shows the latest.
  const [tierPick, setTierPick] = useState<Tier>();
  const [visitPick, setVisitPick] = useState<number>();
  const [holePick, setHolePick] = useState<number>();
  const [pastCase, setPastCase] = useState(false);
  const [caseHeight, setCaseHeight] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Yours, or with `player` a friend's: the same case, drawn from their rounds, with nothing to change.
  const theirs = !!player && player !== data.me.id;
  const pd = (theirs ? data.playerData(player) : undefined) ?? data.meData;
  const first = theirs ? pd.player.name.split(' ')[0] : '';
  const col = course ? pd.collections.get(course.id) : undefined;
  const state = col?.items.find((i) => i.def.id === item);
  const def = state?.def ?? (course ? collectiblesForCourse(course).find((d) => d.id === item) : undefined);
  if (loading) return <Loading />;
  if (!course) return <CourseUnavailable missing={missing} onRetry={retry} />;
  if (!def) return <SheetScreen title="Collectible" back><Empty title="Collectible not found" body="" /></SheetScreen>;

  const tier = col?.tier;
  const short = shortCourseName(course.name);
  const isMarker = def.kind === 'ball-marker';
  const framed = def.kind === 'framed-scorecard';
  const isTag = !isMarker && !framed && def.rule.type === 'roundsAtCourse';
  const premiumLocked = !!state?.locked;
  const earned = !!state?.earned;

  const mine = eclecticRounds(course.id, pd.rounds.map((r) => data.summaries.get(r.id)).filter((x): x is RoundSummary => !!x));
  // Your eclectic card here (your own rounds only), for the Framed Scorecard.
  const eclectic = framed && earned ? eclecticCard(course, pd.framedRounds) : null;
  const played = eclectic?.holes.filter((h) => h.best !== null) ?? [];
  const frameHole: EclecticHole | undefined = played.find((h) => h.number === holePick)
    ?? [...played].sort((a, b) => a.best! - a.par - (b.best! - b.par) || a.number - b.number)[0];

  const tiers = isMarker ? tierMoments(mine, TIERS) : {};
  const shownTier = (tierPick && tiers[tierPick] ? tierPick : tier?.tier) as Tier | undefined;
  const moments = !framed && !isMarker && earned ? itemMoments(course, mine, def.rule, TIERS) : [];
  // A visit list opens on the one that earned the piece; a repeatable piece shows the first time.
  const visit = isTag ? (visitPick ?? moments.length - 1) : 0;
  const moment: Moment | undefined = isMarker ? (shownTier ? tiers[shownTier] : undefined) : moments[visit];
  const tierName = TIERS.find((t) => t.tier === shownTier)?.name;
  const caption = isMarker ? `The ${tierName?.toLowerCase()} round`
    : isTag ? (visit < moments.length - 1 ? `Visit ${visit + 1}` : 'The round that earned it')
    : def.rule.type.startsWith('birdie') ? 'The birdie that earned it'
    : def.rule.type.startsWith('parOrBetter') ? 'The hole that earned it'
    : 'The round that earned it';
  // A nine-hole course played twice folds back onto 1-9 on the map.
  const onCard = (n: number) => (course.holes.length === 9 && n > 9 ? n - 9 : n);

  const when = !earned ? undefined : isMarker ? tier?.earnedOn : state?.earnedOn;
  const roundId = framed ? frameHole?.roundId : moment?.roundId;

  // Three figures under the case.
  const figures = ((): [string, string][] => {
    // The framed card says it all itself.
    if (!earned || framed) return [];
    if (isMarker) {
      const full = mine.filter((r) => r.isFull18);
      const next = TIERS.find((t) => !tier || tierRank(t.tier) > tierRank(tier.tier));
      return [
        [full.length ? String(Math.min(...full.map((r) => r.strokes))) : '—', 'Best round'],
        [TIERS.find((t) => t.tier === tier?.tier)?.name ?? '—', 'Tier'],
        [next?.name ?? 'Top', next ? next.label : 'Tier reached'],
      ];
    }
    const times = state?.times ?? 1;
    if (isTag) {
      const full = mine.filter((r) => r.isFull18);
      return [[String(col?.rounds ?? 0), 'Rounds here'], [full.length ? String(Math.min(...full.map((r) => r.strokes))) : '—', 'Best round'], [mine.length ? shortDate(mine[0].date) : '—', 'First visit']];
    }
    const count: [string, string] = [String(times), times === 1 ? 'Time' : 'Times'];
    return moment?.hole ? [[String(moment.hole.number), 'Hole'], [String(moment.hole.strokes), theirs ? 'Score' : 'Your score'], count] : [count];
  })();

  // The Trophy Case on your profile.
  const entry: ShowcaseItem = { t: 'item', course: course.id, item: def.id, ...(isMarker && tier ? { tier: tier.tier } : {}) };
  const picked = theirs ? [] : data.me.showcase ?? [];
  const onShow = picked.some((p) => showcaseKey(p) === showcaseKey(entry));
  const toggleOnShow = async () => {
    // A full case: choose what makes way on the showcase screen.
    if (!onShow && picked.length >= SHOWCASE_MAX) return router.push('/showcase');
    setSaving(true);
    setError(null);
    try {
      await data.updateProfile({ showcase: toggleShowcase(picked, entry) });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Couldn’t save your showcase.');
    } finally {
      setSaving(false);
    }
  };

  const art = (size: number, back?: ReactNode) => (
    <Collectible courseId={course.id} kind={def.kind} tier={tier?.tier} size={size} back={!!back} dim={!earned} card={eclectic ?? undefined} hole={ruleHole(def)}>
      {back}
    </Collectible>
  );

  return (
    <View style={styles.root}>
      <Backdrop />
      {!pastCase ? <StatusBar style="light" /> : null}
      <ScrollView
        contentContainerStyle={styles.content}
        scrollEventThrottle={32}
        onScroll={(e) => setPastCase(e.nativeEvent.contentOffset.y > caseHeight - insets.top - space.xl)}>
        <View
          style={[styles.case, { paddingTop: insets.top + space.sm, paddingBottom: figures.length ? OVERLAP + space.lg : space.lg }]}
          onLayout={(e) => setCaseHeight(e.nativeEvent.layout.height)}>
          <Felt />
          <View style={styles.lines} pointerEvents="none"><Backdrop color={palettes.light.paper} /></View>
          <View style={styles.bar}>
            <IconButton name="chevron-left" label="Back" onPress={() => router.back()} />
            <View style={styles.titles}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>{short}</Text>
              <Text style={styles.subtitle}>{(theirs ? `${first}’s ${def.name}` : def.name).toUpperCase()}</Text>
            </View>
            {earned && !theirs ? (
              <Tap haptic="select" scaleTo={0.9} disabled={saving} onPress={toggleOnShow} hitSlop={6} style={styles.star} accessibilityRole="button" accessibilityLabel={onShow ? 'Take out of showcase' : 'Add to showcase'} accessibilityState={{ selected: onShow }}>
                <Icon name={onShow ? 'star-filled' : 'star'} size={20} color={onShow ? colors.gold : colors.fairway} strokeWidth={1.8} />
              </Tap>
            ) : <View style={styles.star0} />}
          </View>
          <Animated.View entering={popIn(0, { from: 0.92, duration: 420 })}>
            {framed ? art(Math.min(FRAME, width - space.lg * 2))
              : earned ? (
                <Flip
                  label={`${short} ${def.name}`}
                  front={art(ITEM)}
                  back={art(ITEM, (
                    <>
                      <Text style={styles.backTitle} numberOfLines={2}>{short}</Text>
                      <Text style={styles.backText}>{def.howToEarn.replace(/ here$/, '')}</Text>
                      {when ? <Text style={styles.backText}>{formatDate(when)}</Text> : null}
                    </>
                  ))}
                />
              ) : art(ITEM)}
          </Animated.View>
          {when ? (
            <View style={styles.hintPill}>
              <Text style={styles.hint}>Earned {formatDate(when)}{framed ? '' : '  ·  Tap to turn it over'}</Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.body, figures.length > 0 && { paddingTop: 0 }]}>
          {figures.length ? (
            <View style={styles.figures}>
              {figures.map(([value, label], i) => (
                <View key={label} style={[styles.figure, i > 0 && styles.figureDivider]}>
                  <Text style={styles.figureValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
                  <Text style={styles.figureLabel}>{label}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {premiumLocked && !theirs ? (
            <Card style={styles.locked}>
              <View style={{ alignItems: 'center' }}><PremiumTag /></View>
              <Text style={styles.bodyText}>Your best score on each hole at {course.name}, with the date you made it.</Text>
              <Text style={styles.progressText}>{col?.played ? 'You’ve played here: Premium frames your card straight away.' : 'Play here with Premium to frame your card.'}</Text>
              <Button label="See Premium" onPress={() => router.push('/premium?feature=framed-scorecard')} />
            </Card>
          ) : !earned ? (
            <Card style={styles.locked}>
              <Text style={styles.lockedTitle}>Not yet earned</Text>
              <Text style={styles.bodyText}>{def.howToEarn.replace(/ here$/, '')} at {course.name}.</Text>
              {state?.progress && !theirs ? (
                <View style={{ gap: 6 }}>
                  <ProgressBar value={state.progress.current} max={state.progress.target} />
                  <Text style={styles.progressText}>{state.progress.current} / {state.progress.target}</Text>
                </View>
              ) : null}
            </Card>
          ) : null}

          {/* What you pick from comes first, so the map under it changes where you can see it. */}
          {isMarker ? (
            <View style={styles.tiers}>
              {TIERS.map((t) => {
                const reached = !!tier && tierRank(tier.tier) >= tierRank(t.tier);
                const current = shownTier === t.tier;
                const got = tiers[t.tier];
                return (
                  <Tap key={t.tier} haptic="select" scaleTo={0.94} disabled={!got} onPress={() => setTierPick(t.tier)} style={styles.tier} accessibilityRole="button" accessibilityLabel={got ? `${t.name}, ${got.total} on ${formatDate(got.date)}` : `${t.name}, ${t.label} to earn`} accessibilityState={{ selected: current }}>
                    {/* Faded on a child: the tap's own press animation owns the button's opacity. */}
                    <View style={[styles.tierBody, !!shownTier && !current && styles.unpicked]}>
                      <Medal selected={current}>
                        <Collectible courseId={course.id} kind="ball-marker" tier={t.tier} size={MEDAL} dim={!reached} />
                      </Medal>
                      <Text style={[styles.tierName, current && { color: colors.goldText }]}>{t.name}</Text>
                      <Text style={styles.tierRule}>{got ? `${got.total} · ${shortDate(got.date)}` : t.label}</Text>
                    </View>
                  </Tap>
                );
              })}
            </View>
          ) : null}

          {eclectic && frameHole ? (
            <FramedCard
              course={course}
              card={{ ...eclectic, name: short }}
              heading={theirs ? `${first.toUpperCase()}’S BEST CARD` : undefined}
              selected={frameHole.number}
              onSelect={setHolePick}
              note={[
                eclectic.firstTotal !== null && eclectic.total !== null && eclectic.total < eclectic.firstTotal ? `Down ${eclectic.firstTotal - eclectic.total} since ${theirs ? 'their' : 'your'} first` : null,
                eclectic.improvements ? `${eclectic.improvements} ${eclectic.improvements === 1 ? 'hole' : 'holes'} improved` : theirs ? null : 'Beat any hole to improve it',
              ].filter(Boolean).join('  ·  ')}
            />
          ) : null}

          {isTag && moments.length > 1 ? (
            <Card style={styles.visits}>
              {moments.map((m, i) => (
                <Tap key={m.roundId} haptic="select" scaleTo={0.98} onPress={() => setVisitPick(i)} style={[styles.visit, i === visit && styles.picked]} accessibilityRole="button" accessibilityState={{ selected: i === visit }}>
                  <Text style={styles.visitDate}>{formatDate(m.date)}</Text>
                  <Text style={styles.visitNote}>{i === moments.length - 1 ? `${def.name} earned` : `Visit ${i + 1}`}</Text>
                  <Text style={styles.visitScore}>{m.total}</Text>
                </Tap>
              ))}
            </Card>
          ) : null}

          {eclectic && frameHole ? (
            <MomentCard
              courseId={course.id}
              hole={{ number: frameHole.number, par: frameHole.par, strokes: frameHole.best! }}
              title={`${theirs ? `${first}’s` : 'Your'} best on hole ${frameHole.number}`}
              sub={`Par ${frameHole.par}${frameHole.date ? ` · ${formatDate(frameHole.date)}` : ''}`}
              width={width - space.lg * 2}
              onRound={roundId ? () => router.push(`/round/${roundId}`) : undefined}
            />
          ) : moment ? (
            <MomentCard
              courseId={course.id}
              hole={moment.hole ? { ...moment.hole, number: onCard(moment.hole.number) } : undefined}
              title={isMarker || isTag ? `${caption} · ${moment.total}` : caption}
              sub={[
                moment.hole ? `${isMarker || isTag ? 'Best hole: ' : 'Hole '}${moment.hole.number} · par ${moment.hole.par}` : null,
                formatDate(moment.date),
              ].filter(Boolean).join(' · ')}
              width={width - space.lg * 2}
              onRound={roundId ? () => router.push(`/round/${roundId}`) : undefined}
            />
          ) : null}

          {error ? <Text style={[styles.progressText, { color: colors.danger }]}>{error}</Text> : null}
        </View>
      </ScrollView>
      {/* Keeps what scrolls up from showing under the clock. */}
      {pastCase ? <View pointerEvents="none" style={[styles.statusStrip, { height: insets.top }]} /> : null}
    </View>
  );
}

/** A tier's medal: the one you're looking at lifts and glows. */
function Medal({ selected, children }: { selected: boolean; children: ReactNode }) {
  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: withTiming(selected ? -3 : 0) }, { scale: withTiming(selected ? 1.1 : 1) }] }), [selected]);
  return (
    <Reanimated.View style={[styles.medal, lift, selected && { boxShadow: `0 0 14px 3px ${colors.gold}AA` }]}>
      {children}
    </Reanimated.View>
  );
}

/** The case's lining: green felt, lit from above. Always dark, like a real one. */
function Felt() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id="felt" cx="0.5" cy="0.36" rx="0.85" ry="0.65">
          <Stop offset="0" stopColor={palettes.light.fairway} />
          <Stop offset="1" stopColor={palettes.light.fairwayDeep} />
        </RadialGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#felt)" />
    </Svg>
  );
}

/**
 * Turns over on tap: the piece on the front, what it's for on the back, in the piece's own outline. It narrows to an edge
 * and widens again as the other side. A flat turn, because a 3D one slices into the layers behind it on iPhone.
 */
function Flip({ front, back, label }: { front: ReactNode; back: ReactNode; label: string }) {
  const turn = useSharedValue(0);
  const [flipped, setFlipped] = useState(false);
  const near = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ scaleX: Math.max(0.01, 1 - turn.value * 2) }] }));
  const far = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ scaleX: Math.max(0.01, turn.value * 2 - 1) }] }));
  return (
    <Tap
      haptic="select"
      scaleTo={0.96}
      onPress={() => {
        turn.value = withTiming(flipped ? 0 : 1, { duration: 420, easing: Easing.inOut(Easing.cubic) });
        setFlipped(!flipped);
      }}
      accessibilityRole="button"
      accessibilityLabel={flipped ? `${label}, turn back` : `${label}, turn over`}>
      <Reanimated.View style={near}>{front}</Reanimated.View>
      <Reanimated.View style={[styles.flipBack, far]}>{back}</Reanimated.View>
    </Tap>
  );
}

/** The hole on the course map (where the course has one) with the score made there. */
function MomentCard({ courseId, hole, title, sub, width, onRound }: {
  courseId: string; hole?: { number: number; par: number; strokes: number }; title: string; sub: string; width: number; onRound?: () => void;
}) {
  const { map, loading } = useHoleMap(courseId);
  const shape = hole ? map?.holes.find((h) => h.number === hole.number) : undefined;
  return (
    <Card style={styles.moment}>
      {shape ? (
        <View style={styles.map} pointerEvents="none">
          {/* The map keeps room for live overlays; there are none here, so give the hole that space back. */}
          <HoleMap hole={shape} tee={teeSpot(shape)} teeColor={colors.teeWhite} width={width} height={MAP_HEIGHT} insetTop={-32} insetBottom={-24} corner={0} />
        </View>
      ) : hole && loading ? <View style={styles.map} /> : null}
      <View style={styles.momentRow}>
        {hole ? (
          <View style={[styles.ring, hole.strokes < hole.par && { borderColor: colors.danger }]}>
            <Text style={[styles.ringText, hole.strokes < hole.par && styles.under]}>{hole.strokes}</Text>
          </View>
        ) : null}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.momentTitle}>{title}</Text>
          <Text style={styles.momentSub}>{sub}</Text>
        </View>
      </View>
      {onRound ? (
        <Tap haptic="tap" scaleTo={0.98} onPress={onRound} style={styles.see} accessibilityRole="button">
          <Text style={styles.seeText}>See the round</Text>
          <Icon name="chevron-right" size={16} color={colors.fairway} />
        </Tap>
      ) : null}
    </Card>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  content: { paddingBottom: space.xxl * 2 },
  case: { alignItems: 'center', gap: space.md, overflow: 'hidden', backgroundColor: palettes.light.fairwayDeep },
  lines: { ...StyleSheet.absoluteFill, opacity: 0.13 },
  bar: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg },
  titles: { flex: 1, alignItems: 'center' },
  title: { fontFamily: fonts.displayBold, fontSize: 21, color: colors.onDark, textAlign: 'center' },
  subtitle: { ...type.label, fontSize: 11, color: palettes.light.gold },
  star: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.paper },
  star0: { width: 40 },
  statusStrip: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: colors.cream },
  flipBack: { position: 'absolute', left: 0, top: 0, width: ITEM, height: ITEM },
  backTitle: { fontFamily: fonts.displayBold, fontSize: 18, color: palettes.light.ink, textAlign: 'center' },
  backText: { ...type.caption, fontSize: 12, color: palettes.light.ink, textAlign: 'center' },
  hintPill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4, backgroundColor: palettes.light.fairwayDeep },
  hint: { ...type.caption, color: palettes.light.cream },
  body: { padding: space.lg, gap: space.md },
  bodyText: { ...type.body, color: colors.ink, textAlign: 'center' },
  locked: { padding: space.lg, gap: space.sm },
  lockedTitle: { ...type.label, color: colors.goldText, textAlign: 'center' },
  progressText: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  figures: { flexDirection: 'row', marginTop: -OVERLAP, borderRadius: radius.lg, backgroundColor: colors.creamLight, ...shadow.card },
  figure: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: space.md, paddingHorizontal: space.xs },
  figureDivider: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.rule },
  figureValue: { fontFamily: fonts.displayBold, fontSize: 23, color: colors.fairway, fontVariant: ['lining-nums'] },
  figureLabel: { ...type.label, fontSize: 9, color: colors.inkMuted, textAlign: 'center' },
  moment: { overflow: 'hidden' },
  map: { height: MAP_HEIGHT },
  momentRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  ring: { width: 46, height: 46, borderRadius: 23, borderWidth: 2, borderColor: colors.fairway, alignItems: 'center', justifyContent: 'center' },
  // Full-height figures: the display face's old-style 3, 4 and 5 hang low and look off-centre in the circle.
  ringText: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 26, color: colors.fairway, textAlign: 'center', fontVariant: ['lining-nums'], includeFontPadding: false },
  momentTitle: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  momentSub: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  see: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  seeText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  under: { color: colors.danger },
  picked: { borderColor: colors.gold, backgroundColor: colors.goldSoft + '88' },
  visits: { padding: space.xs, gap: 2 },
  visit: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
  visitDate: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  visitNote: { flex: 1, ...type.caption, color: colors.inkMuted },
  visitScore: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.fairway },
  tiers: { flexDirection: 'row', gap: space.xs },
  tier: { flex: 1, paddingVertical: space.md },
  tierBody: { alignItems: 'center', gap: 2 },
  unpicked: { opacity: 0.62 },
  medal: { width: MEDAL, height: MEDAL, borderRadius: MEDAL / 2, marginBottom: 4 },
  tierName: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  tierRule: { ...type.caption, fontSize: 10, color: colors.inkMuted, textAlign: 'center' },
}));
