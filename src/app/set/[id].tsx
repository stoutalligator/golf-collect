/**
 * One set award: the award (a sealed mystery until it's opened), golf balls filling in toward it, the card that
 * counts at each course, with the day you first got it, and below them the extras: every other one of that card you
 * hold.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AwardCard, awardRatio } from '@/components/cards/award-card';
import { AwardPack } from '@/components/cards/award-pack';
import { AwardReveal } from '@/components/cards/award-reveal';
import { GolfBall } from '@/components/cards/golf-ball';
import { CourseCard, Landscape } from '@/components/course-card';
import { Tap } from '@/components/motion';
import { Button, Empty, SheetScreen } from '@/components/ui';
import { cardAward } from '@/data/config/cards';
import { awardExtras, awardProgress, type AwardExtra, type CardAwardDef, type AwardStep } from '@/domain/awards';
import { SIGN_INSERT } from '@/domain/cards';
import { formatDate } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, palettes, radius, shadow, space, themed, type } from '@/theme';

export default function SetAwardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const award = id ? cardAward(id) : undefined;
  if (!award) return <SheetScreen title="Set award" back><Empty title="Not found" body="This set award isn't in this version of the app." /></SheetScreen>;
  return <Award award={award} />;
}

function Award({ award }: { award: CardAwardDef }) {
  const data = useAppData();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const steps = awardProgress(award, data.cards);
  const extras = awardExtras(award, data.cards);
  const spare = extras.reduce((n, e) => n + e.spare, 0);
  const earned = data.awards.find((a) => a.awardId === award.id);
  const [opening, setOpening] = useState(false);
  const [revealed, setRevealed] = useState(false);
  // How many players have it, left out when offline.
  const [count, setCount] = useState(0);
  useEffect(() => {
    let live = true;
    data.awardCount(award.id).then((n) => { if (live) setCount(n); }).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [award.id, earned?.earnedAt]);

  const done = earned ? award.courses : steps.length;
  const left = award.courses - done;
  const packW = Math.min(width * 0.5, 210);
  const slotW = Math.floor((width - space.lg * 2 - space.sm * 2) / 3);

  return (
    <>
      <SheetScreen title={award.name} back>
        <View style={styles.hero}>
          {earned?.openedAt ? (
            <AwardCard award={award} width={Math.min(width - space.lg * 2, awardRatio(award.id) < 1 ? 400 : 320)} earned={formatDate(earned.earnedAt.slice(0, 10))} />
          ) : earned ? (
            <Tap onPress={() => { setRevealed(false); setOpening(true); }} scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Open your ${award.name} award pack`}>
              <AwardPack award={award} width={packW} />
            </Tap>
          ) : (
            <View style={styles.locked}><AwardPack award={award} width={packW} /></View>
          )}
        </View>

        <View style={styles.progress}>
          <View style={styles.balls} accessible accessibilityLabel={`${done} of ${award.courses} courses`}>
            {Array.from({ length: award.courses }, (_, i) => <GolfBall key={i} filled={i < done} />)}
          </View>
          <Text style={styles.count}>{done} of {award.courses} courses</Text>
          {earned ? (
            <Text style={styles.achieved}>Achieved {formatDate(earned.earnedAt.slice(0, 10))}</Text>
          ) : left > 0 ? (
            <Text style={styles.note}>Collect a {award.name} card at {left} more {left === 1 ? 'course' : 'courses'} to unlock</Text>
          ) : null}
          {earned?.openedAt ? <Text style={styles.note}>Tap the card to turn it over</Text> : null}
          {earned && count ? <Text style={styles.note}>1 of {count} awarded</Text> : null}
        </View>

        {earned && !earned.openedAt ? <Button label="Open your award pack" onPress={() => { setRevealed(false); setOpening(true); }} /> : null}

        {/* Rows of three, the last one centred. */}
        <View style={{ gap: space.sm }}>
          <Text style={styles.section}>Counted for the award · {steps.length}</Text>
          <View style={styles.slots}>
            {Array.from({ length: award.courses }, (_, i) => <Slot key={steps[i]?.cardId ?? i} award={award} step={steps[i]} width={slotW} />)}
          </View>
        </View>

        {extras.length ? (
          <View style={{ gap: space.sm }}>
            <Text style={styles.section}>Extras · {spare}</Text>
            <View style={styles.slots}>
              {extras.map((e) => <Extra key={e.card.id} award={award} extra={e} counted={steps.some((s) => s.cardId === e.card.id)} width={slotW} />)}
            </View>
          </View>
        ) : null}
      </SheetScreen>

      <Modal visible={opening} animationType="fade" onRequestClose={() => setOpening(false)}>
        <View style={[styles.overlay, { paddingTop: insets.top + space.lg, paddingBottom: Math.max(insets.bottom, space.lg) }]}>
          <StatusBar style="light" />
          <View style={styles.stage}>
            {opening ? <AwardReveal award={award} onRevealed={() => { setRevealed(true); void data.openAward(award.id).catch(() => {}); }} /> : null}
          </View>
          <Tap onPress={() => setOpening(false)} haptic="tap" scaleTo={0.97} accessibilityRole="button" style={revealed ? styles.primary : styles.close}>
            <Text style={revealed ? styles.primaryText : styles.closeText}>{revealed ? 'Continue' : 'Close'}</Text>
          </Tap>
        </View>
      </Modal>
    </>
  );
}

function Slot({ award, step, width }: { award: CardAwardDef; step?: AwardStep; width: number }) {
  if (!step) {
    const artH = award.variant === SIGN_INSERT ? (width - space.sm) / 1.5 : (width - space.sm) * 1.5;
    return (
      <View style={[styles.slot, styles.empty, { width }]}>
        <View style={{ height: artH, justifyContent: 'center' }}><GolfBall filled={false} size={26} /></View>
        <Text style={styles.slotName}> </Text>
        <Text style={styles.slotDate}> </Text>
      </View>
    );
  }
  return <Tile award={award} cardId={step.cardId} courseId={step.courseId} note={formatDate(step.earnedAt.slice(0, 10))} width={width} counted />;
}

/** Duplicates of a counted card, or a card the award doesn't need. */
function Extra({ award, extra: { card, spare }, counted, width }: { award: CardAwardDef; extra: AwardExtra; counted: boolean; width: number }) {
  const note = counted ? `${spare} ${spare === 1 ? 'duplicate' : 'duplicates'}` : `${spare > 1 ? `×${spare} · ` : ''}${formatDate(card.earnedAt.slice(0, 10))}`;
  return <Tile award={award} cardId={card.id} courseId={card.courseId} note={note} width={width} />;
}

function Tile({ award, cardId, courseId, note, width, counted }: { award: CardAwardDef; cardId: string; courseId: string; note: string; width: number; counted?: boolean }) {
  const data = useAppData();
  const { course } = useCourse(courseId);
  const card = data.cards.find((c) => c.id === cardId);
  // A sign card lies flat; the others stand up.
  const sign = award.variant === SIGN_INSERT;
  const artH = sign ? (width - space.sm) / 1.5 : (width - space.sm) * 1.5;
  const props = course && card ? { course, variant: card.variant, setId: card.setId, date: card.earnedAt.slice(0, 10), interactive: false, printRun: card.printRun } : null;
  const name = course ? shortCourseName(course.name) : '';
  return (
    <Tap onPress={() => router.push(`/pack/${cardId}`)} scaleTo={0.96} accessibilityRole="button" accessibilityLabel={`${name}, ${counted ? 'counted, ' : 'extra, '}${note}`} style={[styles.slot, counted && styles.counted, { width }]}>
      <View style={{ height: artH, alignItems: 'center', justifyContent: 'center' }}>
        {!props ? null : sign ? (
          <Landscape width={width - space.sm}>{(w) => <CourseCard {...props} width={w} />}</Landscape>
        ) : <CourseCard {...props} width={width - space.sm} />}
      </View>
      <Text style={styles.slotName} numberOfLines={1}>{name}</Text>
      <Text style={styles.slotDate} numberOfLines={1}>{note}</Text>
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  hero: { alignItems: 'center' },
  locked: { opacity: 0.5 },
  progress: { alignItems: 'center', gap: 4 },
  balls: { flexDirection: 'row', gap: space.sm, marginBottom: 2 },
  count: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.fairway },
  achieved: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.goldText },
  note: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center' },
  slots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  slot: { alignItems: 'center', gap: 2, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.creamLight, ...shadow.card },
  empty: { opacity: 0.55 },
  counted: { borderWidth: 2, borderColor: colors.gold },
  section: { fontFamily: fonts.displayBold, fontSize: 17, color: colors.fairway },
  slotName: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, paddingHorizontal: 4 },
  slotDate: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  overlay: { flex: 1, backgroundColor: palettes.light.fairwayDeep, paddingHorizontal: space.lg },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  primary: { minHeight: 54, borderRadius: radius.pill, backgroundColor: palettes.light.cream, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: palettes.light.fairway },
  close: { minHeight: 54, alignItems: 'center', justifyContent: 'center' },
  closeText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: palettes.light.goldSoft },
}));
