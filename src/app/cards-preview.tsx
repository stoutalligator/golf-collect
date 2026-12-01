/**
 * Trading card preview (docs/plan/trading-cards.md): every variant of the 2027 set drawn with a real course and
 * sample date, plus a pack to open, so the art, layout and reveal can be checked on a phone.
 * Temporary: reached from Settings until cards ship.
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourseCard } from '@/components/course-card';
import { Tap } from '@/components/motion';
import { PackReveal } from '@/components/pack-reveal';
import { Empty, SheetScreen } from '@/components/ui';
import { CARD_SETS } from '@/data/config/cards';
import { RARITY_LABEL, rollVariant } from '@/domain/cards';
import { haptics } from '@/lib/haptics';
import { useAppData } from '@/state/app-data';
import { colors, fonts, palettes, radius, space, themed, type } from '@/theme';

/** The pack reveal is always dark, like the round reveal. */
const dark = palettes.light;

export default function CardsPreview() {
  const data = useAppData();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const course = data.courseSummary('keney-park') ?? data.courseIndex[0];
  const set = CARD_SETS[0];
  const cardWidth = Math.min(width - space.lg * 2, 340);

  // Which card the demo pack holds: random (by the real odds) or a chosen one, to try each rarity's effect.
  const [forced, setForced] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ variant: string; key: number } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const start = () => {
    haptics.press();
    setRevealed(false);
    setOpening({ variant: forced ?? rollVariant(set.variants, Math.random()).id, key: Date.now() });
  };

  return (
    <>
      <SheetScreen title="Card preview" back refreshable={false}>
        <Text style={styles.intro}>The {set.name}, one card per variant. Drag a finger sideways across a Holo or Golden Hour card to slide its shine. Odds are a first guess.</Text>

        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Open a pack</Text>
          <Text style={styles.demoSub}>What is inside:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
            {[{ id: null, name: 'Random' }, ...set.variants].map((v) => {
              const on = forced === v.id;
              return (
                <Tap key={v.id ?? 'random'} onPress={() => setForced(v.id)} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, on && styles.pillOn]}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>{v.name}</Text>
                </Tap>
              );
            })}
          </ScrollView>
          <Tap onPress={start} haptic="none" scaleTo={0.97} accessibilityRole="button" style={styles.open}>
            <Text style={styles.openText}>Open a 2027 pack</Text>
          </Tap>
        </View>

        {!course ? <Empty title="No courses yet" body="Open the app online once so courses load." /> : (
          set.variants.map((v) => (
            <View key={v.id} style={styles.item}>
              <CourseCard course={course} variant={v.id} setId={set.id} date="2027-04-18" width={cardWidth} />
              <Text style={styles.name}>{v.name}</Text>
              <Text style={styles.meta}>{RARITY_LABEL[v.rarity]} · {v.odds}%</Text>
            </View>
          ))
        )}
      </SheetScreen>

      {opening && course ? (
        <View style={[styles.overlay, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
          <PackReveal key={opening.key} course={course} setId={set.id} variantId={opening.variant} date="2027-04-18" onRevealed={() => setRevealed(true)} />
          <View style={styles.footer}>
            {revealed ? (
              <Tap onPress={() => setOpening(null)} haptic="press" scaleTo={0.97} accessibilityRole="button" style={styles.primary}>
                <Text style={styles.primaryText}>Continue</Text>
              </Tap>
            ) : (
              <Tap onPress={() => setOpening(null)} haptic="tap" accessibilityRole="button" hitSlop={10}>
                <Text style={styles.cancel}>Close</Text>
              </Tap>
            )}
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  intro: { ...type.body, fontSize: 15, color: colors.inkMuted, marginBottom: space.lg },
  demo: { gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: colors.paper, marginBottom: space.xl },
  demoTitle: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway },
  demoSub: { ...type.caption, color: colors.inkMuted },
  pills: { gap: space.sm, paddingVertical: 2 },
  pill: { paddingHorizontal: 14, minHeight: 34, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.cream },
  pillOn: { backgroundColor: colors.fairway },
  pillText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.ink },
  pillTextOn: { color: colors.cream },
  open: { minHeight: 50, borderRadius: radius.pill, backgroundColor: colors.fairway, alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  openText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.cream },
  item: { alignItems: 'center', gap: 4, marginBottom: space.xl },
  name: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway, marginTop: space.sm },
  meta: { ...type.caption, color: colors.inkMuted },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: dark.fairwayDeep, alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg },
  footer: { alignSelf: 'stretch', alignItems: 'center', minHeight: 54, justifyContent: 'center' },
  primary: { alignSelf: 'stretch', minHeight: 54, borderRadius: radius.pill, backgroundColor: dark.cream, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: dark.fairway },
  cancel: { fontFamily: fonts.bodySemibold, fontSize: 15, color: dark.goldSoft },
}));
