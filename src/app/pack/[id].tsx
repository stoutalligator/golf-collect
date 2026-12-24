import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GolfLoader } from '@/components/golf-loader';
import { CourseCard } from '@/components/course-card';
import { useShowcaseCards } from '@/components/showcase';
import { PackReveal } from '@/components/pack-reveal';
import { Tap } from '@/components/motion';
import { cardSet, cardVariant } from '@/data/config/cards';
import { variantTitle } from '@/domain/cards';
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
  const data = useAppData();
  // Yours, or a friend's card they've put in their showcase (the server only lets you read those).
  const showcased = useShowcaseCards(id ? [{ t: 'card', id }] : []);
  const card = data.cards.find((c) => c.id === id) ?? (id ? showcased.get(id) : undefined);
  const { course } = useCourse(card?.courseId);
  const [opened, setOpened] = useState(false);
  const wasOpen = !!card?.openedAt;
  const date = card?.earnedAt.slice(0, 10) ?? '';
  const def = card ? cardVariant(card.setId, card.variant) : undefined;

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.md, paddingBottom: Math.max(insets.bottom, space.lg) }]}>
      <StatusBar style="light" />
      <View style={styles.stage}>
        {!card || !course ? (
          <GolfLoader onDark />
        ) : wasOpen ? (
          <>
            <CourseCard course={course} variant={card.variant} setId={card.setId} date={date} roundId={card.roundId} width={310} />
            {def ? <Text style={styles.kicker}>{variantTitle(def)}</Text> : null}
            <Text style={styles.sub}>{cardSet(card.setId)?.name} · {def?.odds}% of packs</Text>
            <Text style={styles.sub}>Tap to turn it over</Text>
          </>
        ) : (
          <PackReveal course={course} setId={card.setId} variantId={card.variant} date={date} roundId={card.roundId}
            onRevealed={() => { setOpened(true); void data.openCard(card.id).catch(() => {}); }} />
        )}
      </View>
      {wasOpen || opened ? (
        <Tap haptic="tap" scaleTo={0.97} onPress={() => router.back()} accessibilityRole="button" style={styles.button}>
          <Text style={styles.buttonText}>{wasOpen && !opened ? 'Close' : 'Continue'}</Text>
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
