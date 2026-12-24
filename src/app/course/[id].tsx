import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { ruleHole } from '@/domain/collection';
import { CoursePageSkeleton } from '@/components/skeletons';
import { courseHeroKeys, firstArt, useArtRevision } from '@/art';
import { Collectible, CourseScene } from '@/art/components';
import { CardPack } from '@/components/cards/card-pack';
import { CourseUnavailable } from '@/components/course-unavailable';
import { CourseCard } from '@/components/course-card';
import { CARD_SETS, cardSet, cardVariant } from '@/data/config/cards';
import { cardSetsFor } from '@/domain/cards';
import { Icon } from '@/components/icons';
import { Animated, enterItem, popIn, Tap } from '@/components/motion';
import { RoundRow } from '@/components/round-card';
import { Avatar } from '@/components/social';
import { PremiumTag } from '@/components/premium';
import { Button, Group, IconButton, SectionHeader, StatStrip, usePullToRefresh } from '@/components/ui';
import { TIERS } from '@/data/config/game';
import { formatToPar } from '@/domain/stats';
import { countsForStats, roundOwner, type Course } from '@/domain/types';
import { ACCESS_LABEL, formatDate, todayISO } from '@/lib/format';
import { useHasHoleMap } from '@/data/hole-maps';
import { COURSE_DATA_CREDIT } from '@/lib/credits';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

/** Painting fades into the cream page so the title sits on a clean surface. */
function HeroFade() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
        <Defs>
          <LinearGradient id="courseFade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.62" stopColor={colors.cream} stopOpacity="0" />
            <Stop offset="1" stopColor={colors.cream} stopOpacity="1" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="1" height="1" fill="url(#courseFade)" />
      </Svg>
    </View>
  );
}

/**
 * Soft shade behind the status bar so the time and battery stay readable over any painting (pale skies included).
 * Paired with light status-bar icons on this screen.
 */
function HeroTopShade({ height }: { height: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { height }]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
        <Defs>
          <LinearGradient id="courseTopShade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.fairwayDeep} stopOpacity="0.45" />
            <Stop offset="1" stopColor={colors.fairwayDeep} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="1" height="1" fill="url(#courseTopShade)" />
      </Svg>
    </View>
  );
}

const HERO_HEIGHT = 300;

export default function CourseDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const data = useAppData();
  const pull = usePullToRefresh();
  const { course, loading, missing, retry } = useCourse(id);
  useArtRevision(); // re-render when uploaded heroes arrive (the hero lookup below)
  const mapped = useHasHoleMap(id);
  const [under, setUnder] = useState(false);
  if (loading) return <CoursePageSkeleton />;
  if (!course) return <CourseUnavailable missing={missing} onRetry={retry} />;

  const col = data.collections.get(course.id);
  const saved = data.wishlist.includes(course.id);
  const rounds = data.roundsByDate.filter((r) => r.kind === 'course' && r.courseId === course.id);
  const best = rounds.filter(countsForStats).map((r) => data.summaries.get(r.id)).filter((s) => s?.isFull18).sort((a, b) => a!.strokes - b!.strokes)[0];
  const par = course.holes.reduce((s, h) => s + h.par, 0);
  const tierName = col?.tier ? TIERS.find((t) => t.tier === col.tier!.tier)?.name : null;
  // Shared regional painting (not a depiction of this course) unless a course-specific override exists.
  const regional = !firstArt(courseHeroKeys(course))?.key.startsWith('courses/');
  // Best 18 here for you and each friend who has played it.
  const board = [data.me, ...data.friends]
    .map((p) => {
      const pd = data.playerData(p.id);
      const scores = (pd?.rounds ?? [])
        .filter((r) => r.kind === 'course' && countsForStats(r) && r.courseId === course.id && roundOwner(r) === p.id)
        .map((r) => data.summaries.get(r.id))
        .filter((s) => s?.isFull18);
      const top = scores.sort((a, b) => a!.strokes - b!.strokes)[0];
      return top ? { p, best: top, rounds: scores.length } : null;
    })
    .filter((x) => !!x)
    .sort((a, b) => a!.best!.strokes - b!.best!.strokes);

  return (
    <View style={styles.root}>
      {/* Light icons over the hero, only while this screen is in front (screens opened on top keep their own). */}
      {focused && !under ? <StatusBar style="light" /> : null}
      <ScrollView
        {...pull.scroll}
        onScroll={(e) => {
          pull.scroll.onScroll(e);
          setUnder(e.nativeEvent.contentOffset.y > HERO_HEIGHT - insets.top - space.xl);
        }}
        contentContainerStyle={{ paddingBottom: space.xxl * 3 }}>
        {pull.loader}
        <View style={styles.hero}>
          <CourseScene course={course} style={StyleSheet.absoluteFill} />
          <HeroFade />
          <HeroTopShade height={insets.top + 56} />
          <View style={[styles.heroButtons, { top: insets.top + space.xs }]}>
            <IconButton name="chevron-left" label="Back" onArt onPress={() => router.back()} />
            <SaveButton saved={saved} onPress={() => { data.toggleWishlist(course.id).catch(() => {}); }} />
          </View>
          {regional ? <Text style={styles.artNote}>Regional illustration</Text> : null}
        </View>

        <View style={styles.body}>
          <View style={{ gap: space.sm }}>
            <Text style={styles.title}>{course.name}</Text>
            <View style={styles.inline}>
              <Icon name="pin" size={15} color={colors.inkMuted} />
              <Text style={styles.meta}>{course.city}, {course.state}  ·  {ACCESS_LABEL[course.access]}{course.architect ? `  ·  ${course.architect}` : ''}</Text>
            </View>
            <Text style={styles.description}>{course.description}</Text>
          </View>

          <StatStrip
            compact
            items={[
              { label: course.holes.length === 9 ? 'Par · 9 holes' : 'Par', value: String(par) },
              { label: 'Tees', value: String(course.tees.length) },
              { label: 'Played', value: String(rounds.filter(countsForStats).length) },
              { label: 'Best', value: best ? String(best.strokes) : '—', sub: best ? formatToPar(best.toPar) : undefined },
            ]}
          />

          <View style={styles.actions}>
            <Button label="Log a Round" icon="flag" onPress={() => router.push(`/round/new?courseId=${course.id}`)} style={{ flex: 1.2 }} />
            <Button label="Schedule" icon="calendar" variant="secondary" onPress={() => router.push(`/schedule?courseId=${course.id}`)} style={{ flex: 1 }} />
          </View>
          {/* Every course can be played on a simulator: a sim round (sim stats and badges only, no real-course credit). */}
          <Button label="Play on the Simulator" variant="secondary" onPress={() => router.push(`/round/new?courseId=${course.id}&sim=1`)} />
          {mapped ? <Button label="Hole maps" icon="pin" variant="secondary" onPress={() => router.push(`/map/${course.id}?preview=1`)} /> : null}
          {rounds.length ? (
            <Button label={`Your rounds here (${rounds.length})`} variant="secondary" onPress={() => router.navigate(`/stats?view=rounds&courseId=${course.id}`)} />
          ) : null}

          <View style={{ gap: space.md }}>
            <SectionHeader title="Collectibles" count={`${col?.earnedCount ?? 0}/${col?.items.filter((i) => !i.locked).length ?? 0}`} action={tierName ? `${tierName} marker` : undefined} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectRow} style={styles.collectScroll}>
              {(col?.items ?? []).map(({ def, earned, locked }) => (
                <Tap key={def.id} scaleTo={0.94} onPress={() => router.push(`/collectible/${course.id}/${def.id}`)} style={styles.collectible} accessibilityRole="button" accessibilityLabel={`${def.name}${earned ? ', earned' : locked ? ', Premium' : ', not yet earned'}`}>
                  <Collectible courseId={course.id} kind={def.kind} tier={col?.tier?.tier} size={80} dim={!earned} hole={ruleHole(def)} />
                  <Text style={styles.collectibleLabel} numberOfLines={1}>{def.name}</Text>
                  {locked ? <PremiumTag style={{ alignSelf: 'center' }} /> : <Text style={styles.collectibleState}>{earned ? 'Collected' : def.howToEarn}</Text>}
                </Tap>
              ))}
            </ScrollView>
          </View>

          <CourseCards course={course} />

          {board.length ? (
            <View style={{ gap: space.md }}>
              <SectionHeader title="Leaderboard" action="Best 18 · you & friends" />
              <Group>
                {board.map((row, i) => (
                  <Tap key={row!.p.id} scaleTo={0.985} onPress={() => (row!.p.id === data.me.id ? router.push(`/round/${row!.best!.roundId}`) : router.push(`/player/${row!.p.id}`))} accessibilityRole="button" accessibilityLabel={`${i + 1}. ${row!.p.name}, ${row!.best!.strokes}`} style={styles.boardRow}>
                    <Text style={styles.boardPos}>{i + 1}</Text>
                    <Avatar player={row!.p} size={34} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.boardName}>{row!.p.id === data.me.id ? 'You' : row!.p.name}</Text>
                      <Text style={styles.boardMeta}>{row!.rounds} {row!.rounds === 1 ? 'round' : 'rounds'} here</Text>
                    </View>
                    <Text style={styles.boardScore}>{row!.best!.strokes}</Text>
                    <Text style={styles.boardToPar}>{formatToPar(row!.best!.toPar)}</Text>
                  </Tap>
                ))}
              </Group>
            </View>
          ) : null}

          {rounds.length > 0 ? (
            <View style={{ gap: space.md }}>
              <SectionHeader title="Your Rounds Here" action={rounds.length > 3 ? 'See All' : undefined} onAction={rounds.length > 3 ? () => router.navigate(`/stats?view=rounds&courseId=${course.id}`) : undefined} />
              <Animated.View entering={enterItem(0)}>
                <Group inset={space.md}>
                  {rounds.slice(0, 3).map((r) => <RoundRow key={r.id} round={r} summary={data.summaries.get(r.id)} name={course.name} />)}
                </Group>
              </Animated.View>
            </View>
          ) : null}

          <Tap onPress={() => router.push(`/data-sources?course=${course.id}`)} haptic="tap" scaleTo={0.98} accessibilityRole="link" accessibilityLabel="Course data sources and license" style={styles.sourceTap}>
            <Text style={styles.source}>
              Course data: {course.verification.sources.map((s) => s.name).join(' · ')} · {course.verification.status}
            </Text>
            <Text style={[styles.source, styles.sourceLink]}>{COURSE_DATA_CREDIT}</Text>
          </Tap>
          <Tap onPress={() => router.push(`/report-course?courseId=${course.id}`)} haptic="tap" scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Report a problem with this course's data" style={styles.reportTap}>
            <Icon name="flag" size={14} color={colors.fairway} />
            <Text style={styles.reportText}>Something off? Report it</Text>
          </Tap>
        </View>
      </ScrollView>
      {under ? <View pointerEvents="none" style={[styles.statusBacking, { height: insets.top }]} /> : null}
    </View>
  );
}

function SaveButton({ saved, onPress }: { saved: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} scaleTo={0.9} haptic="press" accessibilityRole="button" accessibilityLabel={saved ? 'Remove from wishlist' : 'Add to wishlist'} accessibilityState={{ selected: saved }} style={styles.saveButton}>
      {/* Remount on toggle so the icon eases in */}
      <Animated.View key={String(saved)} entering={popIn(0, { from: 0.7, duration: 220 })}>
        <Icon name={saved ? 'bookmark-filled' : 'bookmark'} size={20} color={colors.fairway} strokeWidth={1.8} />
      </Animated.View>
    </Tap>
  );
}

/** Trading cards earned at this course: sealed packs to open, and the cards already opened. */
function CourseCards({ course }: { course: Course }) {
  const data = useAppData();
  const mine = data.cards.filter((c) => c.courseId === course.id).sort((a, b) => (a.openedAt ? 1 : 0) - (b.openedAt ? 1 : 0) || b.earnedAt.localeCompare(a.earnedAt));
  const open = cardSetsFor(todayISO(), CARD_SETS);
  const missing = open.filter((s) => !mine.some((c) => c.setId === s.id));
  if (!mine.length && !open.length) return null;
  const toOpen = mine.filter((c) => !c.openedAt).length;
  return (
    <View style={{ gap: space.md }}>
      <SectionHeader title="Trading cards" count={mine.length ? String(mine.length) : undefined} action={toOpen ? `${toOpen} to open` : undefined} />
      {mine.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectRow} style={styles.collectScroll}>
          {mine.map((c) => {
            const set = cardSet(c.setId);
            const vname = cardVariant(c.setId, c.variant)?.name;
            return (
              <Tap key={c.id} scaleTo={0.94} onPress={() => router.push(`/pack/${c.id}`)} style={styles.collectible} accessibilityRole="button" accessibilityLabel={c.openedAt ? `${set?.name} trading card, ${vname}` : `${set?.name} trading card pack, tap to open`}>
                <View style={{ height: 100, justifyContent: 'center' }}>
                  {c.openedAt ? <CourseCard course={course} variant={c.variant} setId={c.setId} date={c.earnedAt.slice(0, 10)} width={66} interactive={false} /> : <CardPack course={course} setId={c.setId} width={66} />}
                </View>
                <Text style={styles.collectibleLabel} numberOfLines={2}>{set?.name ?? c.setId}</Text>
                <Text style={styles.collectibleState}>{c.openedAt ? vname : 'Tap to open'}</Text>
              </Tap>
            );
          })}
        </ScrollView>
      ) : null}
      {missing.map((s) => <Text key={s.id} style={styles.cardsHint}>Play a round here before {formatDate(s.end)} to earn a {s.name} pack.</Text>)}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  hero: { height: HERO_HEIGHT, backgroundColor: colors.paper },
  statusBacking: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.cream },
  heroButtons: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', justifyContent: 'space-between' },
  saveButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.artButton, alignItems: 'center', justifyContent: 'center', ...shadow.button },
  artNote: { position: 'absolute', right: space.lg, bottom: space.lg, fontFamily: fonts.body, fontSize: 10, color: colors.inkMuted },
  body: { paddingHorizontal: space.lg, gap: space.xl, marginTop: -space.lg },
  title: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 38, color: colors.fairway },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  meta: { ...type.caption, fontSize: 13, color: colors.inkMuted, flexShrink: 1 },
  description: { ...type.body, fontSize: 16, lineHeight: 24, color: colors.ink, marginTop: space.xs },
  actions: { flexDirection: 'row', gap: space.md },
  collectScroll: { marginHorizontal: -space.lg },
  collectRow: { gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.xs },
  collectible: { alignItems: 'center', gap: 2, width: 92 },
  collectibleLabel: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, textAlign: 'center', marginTop: 4 },
  collectibleState: { ...type.caption, fontSize: 11, color: colors.inkMuted, textAlign: 'center' },
  cardsHint: { ...type.caption, color: colors.inkMuted },
  source: { ...type.caption, fontSize: 11, color: colors.inkMuted, textAlign: 'center' },
  sourceTap: { gap: 2, paddingVertical: space.xs },
  sourceLink: { textDecorationLine: 'underline' },
  reportTap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, alignSelf: 'center', paddingHorizontal: space.md, minHeight: 36, borderRadius: radius.pill, backgroundColor: colors.paper, marginTop: -space.md },
  reportText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  boardRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 12, paddingHorizontal: space.lg },
  boardPos: { width: 16, fontFamily: fonts.displayBold, fontSize: 15, color: colors.goldText, textAlign: 'center' },
  boardName: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  boardMeta: { ...type.caption, color: colors.inkMuted },
  boardScore: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
  boardToPar: { ...type.caption, color: colors.inkMuted, width: 28, textAlign: 'right', fontVariant: ['tabular-nums'] },
}));
