import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { ruleHole } from '@/domain/collection';
import { Collectible, PrepareCollectible } from '@/art/components';
import { Badge, badgeProps } from '@/components/badge';
import { CardPack } from '@/components/cards/card-pack';
import { CourseCard } from '@/components/course-card';
import { FramesTeaser, useFramesTeaser } from '@/components/frames-teaser';
import { Icon } from '@/components/icons';
import { Animated, CountUp, enterItem, Tap } from '@/components/motion';
import { TrophyCase } from '@/components/showcase';
import { LockMark, ProgressBar, SheetScreen } from '@/components/ui';
import type { AchievementState } from '@/domain/achievements';
import { cardSet } from '@/data/config/cards';
import { useAppData, useCourse } from '@/state/app-data';
import { FIRST_ROWS, useShelves, type Shelf } from '@/state/collection-view';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

/** Trophy Room: a tile per collectible type and one for badges. Each shows its newest piece and the count; tapping opens it. */
export default function Collection() {
  const data = useAppData();
  const shelves = useShelves(data.meData);
  const total = shelves.reduce((n, s) => n + s.total, 0);
  const owned = shelves.reduce((n, s) => n + s.earned.length, 0);
  const complete = [...data.collections.values()].filter((c) => c.complete).length;
  const badges = data.achievements;
  const frames = useFramesTeaser();
  // With courses to show, the locked frames get a shelf of their own in place of a padlocked tile.
  const teaser = frames.courses.length > 0 && shelves.some((s) => s.premiumLocked);
  const tiles = teaser ? shelves.filter((s) => !s.premiumLocked) : shelves;
  const badgesEarned = badges.filter((b) => b.earned).sort((a, b) => (b.earnedOn ?? '').localeCompare(a.earnedOn ?? ''));

  return (
    <SheetScreen title="Trophy Room">
      <Animated.View entering={enterItem(0)} style={styles.summary}>
        <View style={styles.summaryTop}>
          <Text style={styles.summaryLabel}>Your collection</Text>
          <Text style={styles.summaryValue}>
            <CountUp value={owned} style={styles.summaryValue} />
            <Text style={styles.summaryOf}> / {total}</Text>
          </Text>
        </View>
        <ProgressBar variant="fairway" value={owned} max={total} />
        <Text style={styles.summaryLine}>
          {data.meData.coursesPlayed} courses played  ·  {complete} full {complete === 1 ? 'set' : 'sets'}  ·  {badgesEarned.length} badges
        </Text>
      </Animated.View>

      <Animated.View entering={enterItem(1)}>
        <TrophyCase pd={data.meData} />
      </Animated.View>

      {/* Each shelf's first screenful, drawn while you're here so it opens filled in. */}
      {shelves.flatMap((s) => [...s.earned, ...s.locked].slice(0, FIRST_ROWS).map((e) => (
        <PrepareCollectible key={`${s.kind}-${e.course.id}-${e.def.id}`} courseId={e.course.id} kind={s.kind} tier={e.tier} dim={!e.state.earned} hole={ruleHole(e.def)} />
      )))}

      <View style={styles.grid}>
        {tiles.map((s, i) => (
          <Animated.View key={s.kind} entering={enterItem(i + 1)} style={styles.tileWrap}>
            <Tile shelf={s} />
          </Animated.View>
        ))}
        {teaser ? (
          <Animated.View entering={enterItem(tiles.length + 1)} style={styles.tileWide}>
            <FramesTeaser {...frames} />
          </Animated.View>
        ) : null}
        <Animated.View entering={enterItem(shelves.length + 1)} style={styles.tileWide}>
          <CardsTile />
        </Animated.View>
        <Animated.View entering={enterItem(shelves.length + 2)} style={styles.tileWide}>
          <BadgeTile earned={badgesEarned} total={badges.length} />
        </Animated.View>
      </View>
    </SheetScreen>
  );
}

/** One tile: the newest piece of this type (or a dimmed placeholder), the name, and how many you have. */
function Tile({ shelf }: { shelf: Shelf }) {
  const f = shelf.featured;
  const count = shelf.premiumLocked ? 'Premium' : `${shelf.earned.length} / ${shelf.total}`;
  return (
    <Tap onPress={() => router.push(`/collection/${shelf.kind}`)} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`${shelf.title}, ${count}`} style={styles.tile}>
      <View style={styles.tileArt}>
        {f ? (
          <Collectible
            courseId={f.course.id}
           
            kind={shelf.kind}
           
            tier={f.state.earned ? f.tier : undefined}
           
            size={120}
            dim={!f.state.earned}
            hole={ruleHole(f.def)}
          />
        ) : null}
        {!f ? <LockMark size={44} /> : null}
        {f && !f.state.earned ? <View style={styles.lock}><LockMark /></View> : null}
      </View>
      <View style={styles.tileFoot}>
        <View style={styles.tileText}>
          <Text style={styles.tileTitle}>{shelf.title}</Text>
          <Text style={styles.tileCount}>{count}</Text>
        </View>
        <Icon name="chevron-right" size={18} color={colors.ink} strokeWidth={2} />
      </View>
    </Tap>
  );
}

/** Trading cards, full width: a sealed pack waiting to be opened (or your newest card), the count and what's to open. */
function CardsTile() {
  const data = useAppData();
  const sealed = data.packs.filter((p) => !p.openedAt);
  const owned = data.cards.filter((c) => c.openedAt);
  const newest = [...owned].sort((a, b) => b.earnedAt.localeCompare(a.earnedAt))[0];
  const featured = sealed[0] ?? newest;
  const { course } = useCourse(featured?.courseId);
  const showPack = !!featured && (sealed.length > 0 || !course);
  return (
    <Tap onPress={() => router.push('/cards')} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Trading cards, ${owned.length}${sealed.length ? `, ${sealed.length} to open` : ''}`} style={styles.wide}>
      <View style={styles.wideArt}>
        {!featured ? <LockMark size={44} /> : showPack || !newest ? <CardPack course={course} setId={featured.setId} width={64} /> : (
          <CourseCard course={course!} variant={newest.variant} setId={newest.setId} date={newest.earnedAt.slice(0, 10)} width={64} interactive={false} copies={newest.copies} printRun={newest.printRun} />
        )}
      </View>
      <View style={styles.tileText}>
        <Text style={styles.tileTitle}>Trading Cards</Text>
        <Text style={styles.tileCount}>{owned.length}</Text>
        {sealed.length ? <Text style={[styles.tileSub, { color: colors.goldText }]} numberOfLines={1}>{sealed.length} {sealed.length === 1 ? 'pack' : 'packs'} to open</Text>
          : featured ? <Text style={styles.tileSub} numberOfLines={1}>Latest: {cardSet(featured.setId)?.name}</Text> : <Text style={styles.tileSub} numberOfLines={1}>Earned by finishing a round</Text>}
      </View>
      <Icon name="chevron-right" size={18} color={colors.ink} strokeWidth={2} />
    </Tap>
  );
}

/** Badges, full width: the newest badge you've earned, the count, and the list behind it. */
function BadgeTile({ earned, total }: { earned: AchievementState[]; total: number }) {
  const latest = earned[0];
  return (
    <Tap onPress={() => router.push('/achievements')} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Badges, ${earned.length} of ${total}`} style={styles.wide}>
      <View style={styles.wideArt}>
        {latest ? <Badge {...badgeProps(latest)} size={96} /> : null}
      </View>
      <View style={styles.tileText}>
        <Text style={styles.tileTitle}>Badges</Text>
        <Text style={styles.tileCount}>{earned.length} / {total}</Text>
        {latest ? <Text style={styles.tileSub} numberOfLines={1}>Latest: {latest.def.name}</Text> : null}
      </View>
      <Icon name="chevron-right" size={18} color={colors.ink} strokeWidth={2} />
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  summary: { backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.lg, gap: space.sm, ...shadow.card },
  summaryTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  summaryValue: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.fairway },
  summaryOf: { fontFamily: fonts.body, fontSize: 18, color: colors.inkMuted },
  summaryLabel: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  summaryLine: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md },
  tileWrap: { width: '48%' },
  tileWide: { width: '100%' },
  tile: { flex: 1, backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.md, gap: space.sm, ...shadow.card },
  tileArt: { height: 130, alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: 0, bottom: 0 },
  tileFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  tileText: { flex: 1, gap: 2 },
  tileTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.fairway },
  tileCount: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.inkMuted },
  tileSub: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  wide: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.md, ...shadow.card },
  wideArt: { width: 110, height: 110, alignItems: 'center', justifyContent: 'center' },
}));
