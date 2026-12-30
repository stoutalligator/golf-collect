/**
 * Trading card preview (docs/plan/trading-cards.md): every variant of each set drawn with a real course and
 * sample date, plus a pack to open, so the art, layout and reveal can be checked on a phone.
 * Temporary: reached from Settings until cards ship.
 */
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AwardReveal } from '@/components/cards/award-reveal';
import { CourseCard, Landscape } from '@/components/course-card';
import { Tap } from '@/components/motion';
import { PackReveal } from '@/components/pack-reveal';
import { Empty, SheetScreen } from '@/components/ui';
import { CARD_AWARDS, CARD_SETS } from '@/data/config/cards';
import type { CardAwardDef } from '@/domain/awards';
import { hasHoleMap } from '@/data/hole-maps';
import { rollPack, SIGN_INSERT, variantTitle, type CardVariantDef } from '@/domain/cards';
import { haptics } from '@/lib/haptics';
import { useAppData } from '@/state/app-data';
import { colors, fonts, palettes, radius, space, themed, type } from '@/theme';

/** A random pull by the set's real odds (outside the component: it isn't pure). */
const pull = (variants: CardVariantDef[], course: { street: boolean; map: boolean }) => {
  const p = rollPack(variants, Math.random(), Math.random(), course);
  return { variant: p.base.id, insert: p.insert?.id, key: Date.now() };
};

/** Marks a choice as the insert's 1/1. */
const ONE = ':1of1';

/** The pack reveal is always dark, like the round reveal. */
const dark = palettes.light;

export default function CardsPreview() {
  const data = useAppData();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const course = data.courseSummary('keney-park') ?? data.courseIndex[0];
  const [setId, setSetId] = useState(CARD_SETS[0].id);
  const set = CARD_SETS.find((s) => s.id === setId) ?? CARD_SETS[0];
  const sample = set.design === 'winter' ? '2026-12-14' : '2027-04-18';
  const cardWidth = Math.min(width - space.lg * 2, 340);

  // Which card the demo pack holds: random (by the real odds) or a chosen one, to try each rarity's effect.
  const [forced, setForced] = useState<string | null>(null);
  const [opening, setOpening] = useState<{ variant: string; insert?: string; insertOne?: boolean; key: number } | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [awarding, setAwarding] = useState<CardAwardDef | null>(null);
  const start = () => {
    haptics.press();
    setRevealed(false);
    const next = pull(set.variants, { street: !!course?.street, map: hasHoleMap(course?.id) });
    // Choosing an insert shows it as the bonus, behind a base card.
    const one = !!forced?.endsWith(ONE);
    const pick = set.variants.find((v) => v.id === forced?.replace(ONE, ''));
    setOpening(!pick ? next : pick.rarity === 'insert' ? { ...next, insert: pick.id, insertOne: one } : { variant: pick.id, key: next.key });
  };

  return (
    <>
      <SheetScreen title="Card preview" back refreshable={false}>
        <Text style={styles.intro}>The {set.name}, one card per variant. Tilt your phone to tilt a card; tap it to turn it over.</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
          {CARD_SETS.map((s) => (
            <Tap key={s.id} onPress={() => { setSetId(s.id); setForced(null); }} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: s.id === set.id }} style={[styles.pill, s.id === set.id && styles.pillOn]}>
              <Text style={[styles.pillText, s.id === set.id && styles.pillTextOn]}>{s.name}</Text>
            </Tap>
          ))}
        </ScrollView>

        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Open a pack</Text>
          <Text style={styles.demoSub}>What is inside:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pills}>
            {[{ id: null, name: 'Random' }, ...set.variants, ...set.variants.filter((v) => v.oneOfOne).map((v) => ({ id: v.id + ONE, name: `${v.name} 1/1` }))].map((v) => {
              const on = forced === v.id;
              return (
                <Tap key={v.id ?? 'random'} onPress={() => setForced(v.id)} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, on && styles.pillOn]}>
                  <Text style={[styles.pillText, on && styles.pillTextOn]}>{v.name}</Text>
                </Tap>
              );
            })}
          </ScrollView>
          <Tap onPress={start} haptic="none" scaleTo={0.97} accessibilityRole="button" style={styles.open}>
            <Text style={styles.openText}>Open a pack</Text>
          </Tap>
        </View>

        <View style={styles.demo}>
          <Text style={styles.demoTitle}>Set award packs</Text>
          {CARD_AWARDS.map((a) => (
            <Tap key={a.id} onPress={() => setAwarding(a)} haptic="press" scaleTo={0.97} accessibilityRole="button" style={styles.open}>
              <Text style={styles.openText}>Open {a.name}</Text>
            </Tap>
          ))}
        </View>

        {course ? set.variants.filter((v) => v.oneOfOne).map((v) => (
          <View key={v.id + ONE} style={styles.item}>
            {v.id === SIGN_INSERT ? (
              <Landscape width={cardWidth}>{(w) => <CourseCard course={course} variant={v.id} setId={set.id} date={sample} width={w} printRun={1} />}</Landscape>
            ) : <CourseCard course={course} variant={v.id} setId={set.id} date={sample} width={cardWidth} printRun={1} />}
            <Text style={styles.name}>{v.name} · 1/1</Text>
            <Text style={styles.meta}>{v.oneOfOne}% of its pulls, one per course</Text>
          </View>
        )) : null}

        {!course ? <Empty title="No courses yet" body="Open the app online once so courses load." /> : (
          set.variants.map((v) => (
            <View key={v.id} style={styles.item}>
              {v.id === SIGN_INSERT ? (
                <Landscape width={cardWidth}>{(w) => <CourseCard course={course} variant={v.id} setId={set.id} date={sample} width={w} />}</Landscape>
              ) : <CourseCard course={course} variant={v.id} setId={set.id} date={sample} width={cardWidth} />}
              <Text style={styles.name}>{variantTitle(v)}</Text>
              <Text style={styles.meta}>{v.odds}% of packs</Text>
            </View>
          ))
        )}
      </SheetScreen>

      {awarding ? (
        <View style={[styles.overlay, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
          <View />
          <AwardReveal award={awarding} />
          <View style={styles.footer}>
            <Tap onPress={() => setAwarding(null)} haptic="tap" accessibilityRole="button" hitSlop={10}>
              <Text style={styles.cancel}>Close</Text>
            </Tap>
          </View>
        </View>
      ) : null}

      {opening && course ? (
        <View style={[styles.overlay, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }]}>
          <PackReveal key={opening.key} course={course} setId={set.id} variantId={opening.variant} insertId={opening.insert} insertOne={opening.insertOne} date={sample} onRevealed={() => setRevealed(true)} />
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
