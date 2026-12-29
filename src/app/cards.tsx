import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Gradient } from '@/components/cards/art';
import { AwardCard } from '@/components/cards/award-card';
import { AwardPack } from '@/components/cards/award-pack';
import { CardPack } from '@/components/cards/card-pack';
import { CourseCard } from '@/components/course-card';
import { Animated, enterItem, Tap } from '@/components/motion';
import { Chips, Empty, PillButton, ProgressBar, SheetScreen } from '@/components/ui';
import { CARD_AWARDS, CARD_SETS, cardSet, cardVariant } from '@/data/config/cards';
import { awardExtras, awardProgress, type CardAwardDef } from '@/domain/awards';
import { cardSetsFor, variantTitle, type CardPackRecord, type CourseCard as Card, type Rarity } from '@/domain/cards';
import { formatDate, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, palettes, radius, shadow, space, themed, type } from '@/theme';

/** How impressive a pull is, for choosing the one on the stage. */
const RANK: Record<Rarity, number> = { bogey: 0, par: 1, birdie: 2, insert: 3, eagle: 4, albatross: 5 };
const rankOf = (c: Card) => (c.printRun === 1 ? 100 : RANK[cardVariant(c.setId, c.variant)?.rarity ?? 'bogey']);

/**
 * The trading card showcase, in two tabs. Cards: your best pull on a stage, a few totals, then a sideways row per set
 * (sealed packs first); "See all" opens a set out into a grid. Sets: the set awards and how far along each is.
 */
export default function Cards() {
  const data = useAppData();
  const open = cardSetsFor(todayISO(), CARD_SETS)[0];
  const [expanded, setExpanded] = useState<string[]>([]);
  const [tab, setTab] = useState<'cards' | 'sets'>('cards');
  // Newest set first; a set you have no cards in is left out.
  const opened = data.cards.filter((c) => c.openedAt);
  const sealed = data.packs.filter((p) => !p.openedAt).sort((a, b) => b.pulledAt.localeCompare(a.pulledAt));
  const sets = [...CARD_SETS].sort((a, b) => b.start.localeCompare(a.start)).filter((s) => opened.some((c) => c.setId === s.id) || sealed.some((p) => p.setId === s.id));
  const newest = (a: Card, b: Card) => b.earnedAt.localeCompare(a.earnedAt);
  const best = [...opened].sort((a, b) => rankOf(b) - rankOf(a) || newest(a, b))[0];
  const odds = opened.map((c) => cardVariant(c.setId, c.variant)?.odds).filter((o): o is number => o !== undefined);

  return (
    <SheetScreen title="Trading Cards" back>
      <Chips options={[{ value: 'cards', label: 'Cards' }, { value: 'sets', label: 'Sets' }]} value={tab} onChange={setTab} />

      {tab === 'sets' ? (
        <View style={{ gap: space.sm }}>
          {CARD_AWARDS.map((a) => <AwardRow key={a.id} award={a} />)}
        </View>
      ) : !best && !sealed.length ? (
        <Empty
          title="No cards yet"
          body={open ? `Finish a round at a course before ${formatDate(open.end)} and you'll earn a ${open.name} pack for it.` : 'Finish a live round at a course while a card set is open and you’ll earn a pack for it.'}
        />
      ) : (
        <>
          {best ? <Stage key={best.id} card={best} /> : <SealedStage pack={sealed[0]} />}

          <View style={styles.totals}>
            <Total value={String(opened.length)} label={opened.length === 1 ? 'card' : 'cards'} />
            <Total value={String(sealed.length)} label={sealed.length === 1 ? 'pack to open' : 'packs to open'} />
            <Total value={odds.length ? `${Math.min(...odds)}%` : '–'} label="rarest pull" />
          </View>

          {sets.map((set, si) => {
            const all = expanded.includes(set.id);
            const list = opened.filter((c) => c.setId === set.id).sort(newest);
            const tiles = [
              ...sealed.filter((p) => p.setId === set.id).map((p) => <PackTile key={p.id} pack={p} />),
              ...list.map((c) => <CardTile key={c.id} card={c} />),
            ];
            return (
              <Animated.View key={set.id} entering={enterItem(si)} style={{ gap: space.sm }}>
                <View style={styles.setHead}>
                  <Text style={styles.setTitle}>{set.name}</Text>
                  {tiles.length > 3 ? (
                    <PillButton label={all ? 'Show less' : 'See all'} onPress={() => setExpanded((e) => (all ? e.filter((id) => id !== set.id) : [...e, set.id]))} />
                  ) : null}
                </View>
                {all ? <View style={styles.grid}>{tiles}</View> : (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.railContent}>{tiles}</ScrollView>
                )}
              </Animated.View>
            );
          })}
        </>
      )}
    </SheetScreen>
  );
}

/** How far along a set award is; its page shows the cards that count. */
function AwardRow({ award }: { award: CardAwardDef }) {
  const data = useAppData();
  const earned = data.awards.find((a) => a.awardId === award.id);
  const done = earned ? award.courses : awardProgress(award, data.cards).length;
  const extra = awardExtras(award, data.cards).reduce((n, e) => n + e.spare, 0);
  const progress = !earned ? `${done} of ${award.courses} courses` : earned.openedAt ? `Completed ${formatDate(earned.earnedAt.slice(0, 10))}` : 'Your award is waiting';
  const status = extra ? `${progress} · ${extra} extra` : progress;
  return (
    <Tap onPress={() => router.push(`/set/${award.id}`)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${award.name} set award, ${status}`} style={[styles.award, earned && !earned.openedAt && styles.awardReady]}>
      <View style={styles.awardArt}>
        {earned?.openedAt
          ? <AwardCard award={award} width={56} interactive={false} />
          : <View style={{ opacity: earned ? 1 : 0.55 }}><AwardPack award={award} width={48} /></View>}
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.awardName}>{award.name}</Text>
        <Text style={earned && !earned.openedAt ? styles.open2 : styles.totalLabel}>{status}</Text>
        <ProgressBar value={done} max={award.courses} variant="segments" />
      </View>
    </Tap>
  );
}

/** The best pull, lit and large: tilt it and turn it over right here. */
function Stage({ card }: { card: Card }) {
  const { course } = useCourse(card.courseId);
  const { width } = useWindowDimensions();
  const def = cardVariant(card.setId, card.variant);
  const size = Math.min(220, width * 0.54);

  return (
    <View style={styles.stage}>
      <Gradient colors={[palettes.light.fairway, palettes.light.fairwayDeep]} />
      <View style={{ width: size, height: size * 1.5 }}>
        {course ? <CourseCard course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} roundId={card.roundId} width={size} copies={card.copies} printRun={card.printRun} /> : null}
      </View>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={styles.stageName} numberOfLines={1}>{course ? shortCourseName(course.name) : ''}</Text>
        <Text style={styles.stageSub}>{def ? variantTitle(def) : ''} · your best pull</Text>
      </View>
    </View>
  );
}

/** Before any card is open, the newest pack takes the stage. */
function SealedStage({ pack }: { pack: CardPackRecord }) {
  const { course } = useCourse(pack.courseId);
  const { width } = useWindowDimensions();
  const size = Math.min(220, width * 0.54);

  return (
    <View style={styles.stage}>
      <Gradient colors={[palettes.light.fairway, palettes.light.fairwayDeep]} />
      <View style={{ width: size, height: size * 1.5 }}>
        {course ? (
          <Tap onPress={() => router.push(`/pack/${pack.id}`)} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Open your ${shortCourseName(course.name)} pack`}>
            <CardPack course={course} setId={pack.setId} width={size} />
          </Tap>
        ) : null}
      </View>
      <View style={{ alignItems: 'center', gap: 2 }}>
        <Text style={styles.stageName} numberOfLines={1}>{course ? shortCourseName(course.name) : ''}</Text>
        <Text style={styles.stageSub}>Tap the pack to open it</Text>
      </View>
    </View>
  );
}

function Total({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.total}>
      <Text style={styles.totalValue}>{value}</Text>
      <Text style={styles.totalLabel}>{label}</Text>
    </View>
  );
}

/** Three across the screen. */
const useTileWidth = () => Math.floor((useWindowDimensions().width - space.lg * 2 - space.sm * 2) / 3);

function CardTile({ card }: { card: Card }) {
  const { course } = useCourse(card.courseId);
  const size = useTileWidth();
  const def = cardVariant(card.setId, card.variant);
  const name = course ? shortCourseName(course.name) : '';
  return (
    <Tap
      onPress={() => router.push(`/pack/${card.id}`)}
      scaleTo={0.96}
      accessibilityRole="button"
      accessibilityLabel={`${name} ${cardSet(card.setId)?.name} card, ${def ? variantTitle(def) : ''}${card.copies > 1 ? `, you have ${card.copies}` : ''}`}
      style={{ width: size, gap: 3 }}
    >
      <View style={{ height: size * 1.5 }}>
        {course ? <CourseCard course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} width={size} interactive={false} copies={card.copies} printRun={card.printRun} /> : <CardPack course={course} setId={card.setId} width={size} />}
      </View>
      <Text style={styles.course} numberOfLines={1}>{name}</Text>
      <Text style={styles.state} numberOfLines={1}>{def ? variantTitle(def) : ''}</Text>
    </Tap>
  );
}

function PackTile({ pack }: { pack: CardPackRecord }) {
  const { course } = useCourse(pack.courseId);
  const size = useTileWidth();
  const name = course ? shortCourseName(course.name) : '';
  return (
    <Tap onPress={() => router.push(`/pack/${pack.id}`)} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`${name} ${cardSet(pack.setId)?.name} pack, tap to open`} style={{ width: size, gap: 3 }}>
      <View style={{ height: size * 1.5 }}>
        <CardPack course={course} setId={pack.setId} width={size} />
      </View>
      <Text style={styles.course} numberOfLines={1}>{name}</Text>
      <Text style={styles.open}>Tap to open</Text>
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  // Always dark, so the card's light reads the same in both schemes.
  stage: { alignItems: 'center', gap: space.md, paddingVertical: space.lg, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: palettes.light.fairwayDeep },
  stageName: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.onDark, paddingHorizontal: space.md },
  stageSub: { ...type.caption, fontSize: 13, color: colors.onDarkMuted },
  totals: { flexDirection: 'row', gap: space.sm },
  total: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.md, backgroundColor: colors.creamLight, ...shadow.card },
  totalValue: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.fairway, fontVariant: ['tabular-nums'] },
  totalLabel: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  setHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  setTitle: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.fairway },
  // The row runs to the screen's edges.
  rail: { marginHorizontal: -space.lg },
  railContent: { paddingHorizontal: space.lg, paddingVertical: space.xs, gap: space.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, rowGap: space.md },
  course: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, textAlign: 'center' },
  state: { ...type.caption, fontSize: 11, color: colors.inkMuted, textAlign: 'center' },
  open: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.goldText, textAlign: 'center' },
  open2: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.goldText },
  award: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.creamLight, ...shadow.card },
  awardReady: { borderWidth: 2, borderColor: colors.gold },
  awardArt: { width: 56, height: 72, alignItems: 'center', justifyContent: 'center' },
  awardName: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.fairway },
}));
