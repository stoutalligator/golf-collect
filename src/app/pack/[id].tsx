import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GolfLoader } from '@/components/golf-loader';
import { CourseCard, Landscape } from '@/components/course-card';
import { useShowcaseCards } from '@/components/showcase';
import { OpenPack } from '@/components/open-pack';
import { Tap } from '@/components/motion';
import { cardSet, cardVariant } from '@/data/config/cards';
import { SIGN_INSERT, variantTitle, type CardCount } from '@/domain/cards';
import { formatDate } from '@/lib/format';
import { useAppData, useCourse } from '@/state/app-data';
import { fonts, palettes, radius, space, themed, type } from '@/theme';

/** Always-dark, like the end-of-round reveal. */
const colors = palettes.light;

/**
 * One trading card from the course's collectibles: an unopened pack (earned offline, or you skipped out of the
 * reveal) opens here; an opened card is shown to tilt and turn over.
 */
export default function PackScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const data = useAppData();
  // The id is a sealed pack's, or a card's: yours, or a friend's that you're allowed to see.
  const pack = data.packs.find((p) => p.id === id && !p.openedAt) ?? data.packs.find((p) => !p.openedAt && (p.cardId === id || p.insertCardId === id) && !data.cards.find((x) => x.id === id)?.openedAt);
  const showcased = useShowcaseCards(id && !pack ? [{ t: 'card', id }] : []);
  const card = data.cards.find((c) => c.id === id) ?? (id ? showcased.get(id) : undefined);
  // Held on to, so the reveal stays up once the pack counts as opened.
  const [sealed] = useState(pack);
  const { course } = useCourse(sealed?.courseId ?? card?.courseId);
  const [opened, setOpened] = useState(false);
  const def = card ? cardVariant(card.setId, card.variant) : undefined;
  const played = card?.roundId ? data.summaries.get(card.roundId) : undefined;
  // How many of this card exist, across everybody. Left out when offline.
  const [counts, setCounts] = useState<CardCount[]>([]);
  useEffect(() => {
    if (!card?.courseId) return;
    let live = true;
    data.circulation(card.courseId, card.setId).then((c) => { if (live) setCounts(c); }).catch(() => {});
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card?.id]);
  const count = counts.find((c) => c.variant === card?.variant && c.serial === card?.serial)?.total;

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.md, paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <StatusBar style="light" />
      <View style={styles.stage}>
        {sealed && course ? (
          <OpenPack pack={sealed} course={course} date={sealed.pulledAt.slice(0, 10)} onRevealed={() => setOpened(true)} />
        ) : !card || !course ? (
          <GolfLoader onDark />
        ) : (
          <>
            {card.variant === SIGN_INSERT ? (
              // A horizontal card, shown the way it reads.
              <Landscape width={Math.min(screenW - space.lg * 2, 420)}>
                {(w) => <CourseCard course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} roundId={card.roundId} width={w} copies={card.copies} printRun={card.printRun} />}
              </Landscape>
            ) : <CourseCard course={course} variant={card.variant} setId={card.setId} date={card.earnedAt.slice(0, 10)} roundId={card.roundId} width={310} copies={card.copies} printRun={card.printRun} />}
            {def ? <Text style={styles.kicker}>{variantTitle(def)}</Text> : null}
            <Text style={styles.sub}>{cardSet(card.setId)?.name} · {card.printRun === 1 ? '1 of 1' : `${def?.odds}% of packs`}</Text>
            {count ? <Text style={styles.sub}>{card.printRun === 1 ? 'The only one for this course' : `${count} in circulation for this course`}</Text> : null}
            <Text style={styles.sub}>Earned {formatDate(card.earnedAt.slice(0, 10))}{played ? ` · shot ${played.strokes}` : ''}</Text>
            <Text style={styles.sub}>Tap to turn it over</Text>
          </>
        )}
      </View>
      {!sealed || opened ? (
        <Tap haptic="tap" scaleTo={0.97} onPress={() => router.back()} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>{sealed ? 'Continue' : 'Close'}</Text>
        </Tap>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.fairwayDeep, paddingHorizontal: space.lg },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.sm },
  kicker: { ...type.label, color: colors.gold, marginTop: space.md },
  sub: { ...type.body, fontSize: 15, color: colors.goldSoft },
  button: { minHeight: 54, borderRadius: radius.pill, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.fairway },
}));
