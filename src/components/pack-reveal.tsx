/**
 * Opening a trading card pack (docs/plan/trading-cards.md): a sealed pack with the year and the course on its label,
 * tap it, the foil top tears off, the card slides out and settles, and a flash and haptic scaled to its rarity say
 * what you got. The card is the pull: every sealed pack looks the same, so nothing gives away what's inside.
 *
 * A pack with a bonus insert then holds a second card: it waits face down beside the first, and turns over into its
 * die-cut shape when you swipe to it (a street sign turns again, to be read). `onRevealed` waits for that, so the pack isn't done until you've seen both.
 *
 * This is just the stage (pack, cards, name and odds); the screen around it supplies the dark background and a
 * Continue button (shown after `onRevealed`). Always-dark colours, like the rest of the reveal.
 */
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { PanResponder, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import Reanimated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { CARD_H, CARD_W, useSvgId } from '@/components/cards/art';
import { BlueprintPull } from '@/components/cards/blueprint';
import { CardPack, packEdge, TEAR_INSET, TEAR_Y } from '@/components/cards/card-pack';
import { DuckPull } from '@/components/cards/duck';
import { SignPull } from '@/components/cards/sign';
import { Animated, Tap } from '@/components/motion';
import { CourseCard, Landscape, type CardCourse } from '@/components/course-card';
import { cardSet, cardVariant, RARITY_STYLE } from '@/data/config/cards';
import { BLUEPRINT_INSERT, RARITY_LABEL, SIGN_INSERT } from '@/domain/cards';
import { haptics } from '@/lib/haptics';
import { fonts, palettes, radius, space, themed, type } from '@/theme';

/** The reveal is an always-dark celebration: it looks the same in light and dark mode. */
const colors = palettes.light;

/** The card starts small enough to hide inside the pack, and grows as it comes out. */
const CARD_START = 0.58;
const CARD_OUT = 0.7;
/** Between the two cards of a pack with a bonus. */
const GAP = 14;

/** A soft glowing disc (radial gradient), used for the flash when the card appears. */
function Glow({ color, size }: { color: string; size: number }) {
  const id = useSvgId();
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity="0.95" />
          <Stop offset="0.55" stopColor={color} stopOpacity="0.35" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

/** A band of light that slides across the foil. */
function Glint() {
  const id = useSvgId();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="100" y2="24" gradientUnits="userSpaceOnUse">
          <Stop offset="0.1" stopColor="#fff" stopOpacity="0" />
          <Stop offset="0.5" stopColor="#fff" stopOpacity="0.5" />
          <Stop offset="0.9" stopColor="#fff" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

export function PackReveal({ course, setId = '2027', variantId, insertId, copies = 1, insertCopies = 1, insertOne, date, roundId, onRevealed }: {
  course: CardCourse & { id: string };
  setId?: string;
  /** The variant that was pulled (e.g. 'eagle'). */
  variantId: string;
  /** The bonus insert, if the pack has one. */
  insertId?: string;
  /** How many of each you now have. */
  copies?: number;
  insertCopies?: number;
  /** The bonus is this course's 1/1. */
  insertOne?: boolean;
  /** The date shown on the card (ISO), normally the round's play date. */
  date: string;
  roundId?: string;
  /** Called once every card has been revealed (show the Continue button then). */
  onRevealed?: () => void;
}) {
  const { width: screenW } = useWindowDimensions();
  const set = cardSet(setId);
  const def = cardVariant(setId, variantId);
  const style = RARITY_STYLE[def?.rarity ?? 'bogey'];

  const bonus = insertId ? cardVariant(setId, insertId) : undefined;

  // With a second card, both are a little narrower, so its edge shows beside the first.
  const cardW = Math.min(bonus ? screenW * 0.7 : screenW - space.lg * 2, 330);
  const stageH = cardW * (CARD_H / CARD_W);
  // A street sign is a horizontal card: once out it lies flat, as wide as the screen allows.
  const sign = insertId === SIGN_INSERT;
  const flatW = Math.min(screenW - space.md * 2, stageH);
  const packW = cardW * 0.86;
  const kp = packW / CARD_W;
  const packH = CARD_H * kp;
  const tearY = TEAR_Y * kp;
  const riseBy = packH * 0.34;

  const [stage, setStage] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const strip = useSharedValue(0);
  const rise = useSharedValue(0);
  const settle = useSharedValue(0);
  const packOut = useSharedValue(0);
  const flash = useSharedValue(0);

  // The light on the foil: one sweep as the pack arrives, then it follows a sideways drag.
  const glint = useSharedValue(-0.7);
  useEffect(() => {
    glint.set(withDelay(500, withTiming(1.2, { duration: 1100, easing: Easing.inOut(Easing.quad) })));
  }, [glint]);
  const drag = useMemo(() => {
    const leave = () => glint.set(withTiming(1.2, { duration: 450, easing: Easing.out(Easing.quad) }));
    return PanResponder.create({
      // Only a real sideways drag is taken from the button, so a tap still opens the pack.
      onMoveShouldSetPanResponderCapture: (_e, g) => Math.abs(g.dx) > 8,
      onPanResponderMove: (_e, g) => glint.set(0.2 + g.dx / packW),
      onPanResponderRelease: leave,
      onPanResponderTerminate: leave,
    });
  }, [glint, packW]);
  const glintStyle = useAnimatedStyle(() => ({ transform: [{ translateX: glint.value * packW }] }));

  const finish = () => {
    setStage('revealed');
    flash.value = withSequence(withTiming(1, { duration: 150 }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }));
    const rarity = def?.rarity ?? 'bogey';
    if (rarity === 'bogey' || rarity === 'par') haptics.tap();
    else {
      haptics.success();
      if (rarity === 'albatross') setTimeout(() => haptics.success(), 220);
    }
    if (!bonus) onRevealed?.();
  };

  // The bonus card: which one is in front, and whether it has turned over yet.
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const [page, setPage] = useState(0);
  const [turned, setTurned] = useState(false);
  // Once the pull has played out, the real card takes over from the changing shape.
  const [settled, setSettled] = useState(false);
  const turn = useSharedValue(0);
  const step = cardW + GAP;
  const onSwipe = (x: number) => {
    setPage(x > step * 0.5 ? 1 : 0);
    if (turned || x < step * 0.9) return;
    setTurned(true);
    turn.set(withDelay(180, withTiming(1, { duration: sign ? 3000 : 1250, easing: Easing.linear }, (done) => {
      if (done) runOnJS(setSettled)(true);
    })));
    haptics.success();
    // The 1/1 gets a second beat once it has turned over.
    if (insertOne) setTimeout(() => haptics.success(), sign ? 3200 : 1450);
    onRevealed?.();
  };
  const halo = useAnimatedStyle(() => ({ opacity: turn.value }));

  const open = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
    haptics.press();
    strip.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    rise.value = withDelay(260, withTiming(1, { duration: 850, easing: Easing.inOut(Easing.cubic) }));
    packOut.value = withDelay(1050, withTiming(1, { duration: 520, easing: Easing.in(Easing.cubic) }));
    settle.value = withDelay(1050, withTiming(1, { duration: 700, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done) runOnJS(finish)();
    }));
  };

  const stripStyle = useAnimatedStyle(() => ({
    opacity: 1 - strip.value,
    transform: [{ translateX: strip.value * packW * 0.35 }, { translateY: -strip.value * packH * 0.22 }, { rotate: `${strip.value * 18}deg` }],
  }));
  const bodyStyle = useAnimatedStyle(() => ({
    opacity: 1 - packOut.value,
    transform: [{ translateY: packOut.value * packH * 0.55 }, { scale: 1 - packOut.value * 0.08 }],
  }));
  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -riseBy * rise.value + riseBy * settle.value },
      { scale: CARD_START + (CARD_OUT - CARD_START) * rise.value + (1 - CARD_OUT) * settle.value },
    ],
  }));
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value, transform: [{ scale: 0.8 + flash.value * 0.5 }] }));

  // The jagged torn edge along the top of the opened pack body; it only shows as the foil tears off.
  const teeth = useMemo(() => {
    const n = 22;
    // The wrapper is drawn in a little from its box where it tears.
    const side = (TEAR_INSET / CARD_W) * packW;
    const step = (packW - side * 2) / n;
    const h = Math.max(3, packW * 0.018);
    const pts = [`${side},${h}`];
    for (let i = 0; i < n; i++) pts.push(`${side + i * step + step / 2},${i % 2 ? h : 0}`, `${side + (i + 1) * step},${h}`);
    pts.push(`${packW - side},${h * 2}`, `${side},${h * 2}`);
    return { points: pts.join(' '), h: h * 2 };
  }, [packW]);
  const teethStyle = useAnimatedStyle(() => ({ opacity: strip.value }));

  if (!def || !set) return null;

  const shown = bonus && page === 1 ? bonus : def;
  const owned = shown === def ? copies : insertCopies;
  const carousel = stage === 'revealed' && !!bonus;
  // Room above and below the cards for the glow to fade out before the scroller cuts it off.
  const bleed = cardW * 0.24;

  return (
    <View style={styles.wrap}>
      <View style={{ width: cardW, height: stageH, alignItems: 'center', justifyContent: 'center' }}>
        {/* The flash when the card appears */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: cardW * 1.7, height: cardW * 1.7, alignItems: 'center', justifyContent: 'center' }, flashStyle]}>
          <Glow color={style.flash} size={cardW * 1.7} />
        </Animated.View>

        {/* The card, inside the pack until it's pulled out; then, with a bonus, the two side by side */}
        {carousel ? (
          <ScrollView
            ref={rail}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={step}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={(e) => onSwipe(e.nativeEvent.contentOffset.x)}
            style={{ position: 'absolute', width: screenW, height: stageH + bleed * 2 }}
            contentContainerStyle={{ paddingHorizontal: (screenW - cardW) / 2, gap: GAP, alignItems: 'center' }}>
            {/* Out of the way while the sign, wider than a card, lies across it. */}
            <View style={{ opacity: sign && turned && page === 1 ? 0 : 1 }}>
              <CourseCard course={course} variant={variantId} setId={setId} date={date} roundId={roundId} width={cardW} copies={copies} />
            </View>
            <View style={{ width: cardW, height: stageH, alignItems: 'center', justifyContent: 'center' }}>
              <Reanimated.View pointerEvents="none" style={[styles.halo, halo]}><Glow color={insertOne ? RARITY_STYLE.albatross.flash : RARITY_STYLE.insert.flash} size={cardW * 1.45} /></Reanimated.View>
              {!sign ? (
                settled
                  ? <CourseCard course={course} variant={insertId!} setId={setId} date={date} roundId={roundId} width={cardW} copies={insertCopies} printRun={insertOne ? 1 : undefined} />
                  : insertId === BLUEPRINT_INSERT
                    ? <BlueprintPull course={course} width={cardW} height={stageH} progress={turn} one={insertOne} />
                    : <DuckPull course={course} width={cardW} height={stageH} progress={turn} one={insertOne} />
              ) : settled ? (
                <Landscape width={flatW}>
                  {(w) => <CourseCard course={course} variant={insertId!} setId={setId} date={date} roundId={roundId} width={w} copies={insertCopies} printRun={insertOne ? 1 : undefined} />}
                </Landscape>
              ) : <SignPull course={course} width={cardW} height={stageH} flatWidth={flatW} progress={turn} one={insertOne} />}
            </View>
          </ScrollView>
        ) : (
          <Animated.View style={[{ position: 'absolute' }, cardStyle]}>
            <CourseCard course={course} variant={variantId} setId={setId} date={date} roundId={roundId} width={cardW} copies={stage === 'revealed' ? copies : 1} interactive={stage === 'revealed'} unsigned={stage !== 'revealed'} />
          </Animated.View>
        )}

        {/* The pack: the body, and the foil strip that tears off */}
        {stage !== 'revealed' ? (
          <View {...drag.panHandlers} style={{ position: 'absolute', width: packW, height: packH }}>
            <Tap onPress={open} disabled={stage !== 'sealed'} haptic="none" scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open your trading card pack" style={{ width: packW, height: packH }}>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: tearY }, bodyStyle]}>
                <CardPack course={course} setId={setId} width={packW} part="body" />
                <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: packW, height: teeth.h }, teethStyle]}>
                  <Svg width={packW} height={teeth.h}>
                    <Polygon points={teeth.points} fill={packEdge(setId)} />
                  </Svg>
                </Animated.View>
              </Animated.View>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, stripStyle]}>
                <CardPack course={course} setId={setId} width={packW} part="strip" />
              </Animated.View>
              {stage === 'sealed' ? (
                <View pointerEvents="none" style={styles.shine}>
                  <Animated.View style={[{ width: packW * 0.6, height: '100%' }, glintStyle]}><Glint /></Animated.View>
                </View>
              ) : null}
            </Tap>
          </View>
        ) : null}
      </View>

      <View style={styles.info}>
        {stage === 'sealed' ? (
          <Text style={styles.hint}>Tap the pack to open it</Text>
        ) : stage === 'revealed' ? (
          <Animated.View style={styles.infoIn}>
            <Text style={styles.kicker}>{bonus && page === 0 ? 'Card 1 of 2' : shown.rarity === 'insert' ? RARITY_LABEL.insert : set.name}</Text>
            <Text style={styles.name}>{shown.name}</Text>
            <Text style={styles.odds}>{shown === bonus && insertOne && turned ? '1 of 1 · the only one for this course' : `${shown.odds}% of packs${owned > 1 ? `  ·  you have ${owned}` : ''}`}</Text>
            {bonus && !turned ? (
              <Tap haptic="select" scaleTo={0.96} onPress={() => rail.current?.scrollTo({ x: step, animated: true })} accessibilityRole="button" style={styles.swipe}>
                <Text style={styles.swipeText}>Swipe for your bonus card</Text>
              </Tap>
            ) : <Text style={styles.odds}>Tap the card to turn it over</Text>}
            {bonus ? (
              <View style={styles.dots}>
                {[0, 1].map((n) => <View key={n} style={[styles.dot, page === n && styles.dotOn]} />)}
              </View>
            ) : null}
          </Animated.View>
        ) : (
          <Text style={styles.hint}> </Text>
        )}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.lg },
  shine: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  info: { minHeight: 92, alignItems: 'center', justifyContent: 'center' },
  infoIn: { alignItems: 'center', gap: 2 },
  hint: { ...type.body, fontSize: 15, color: colors.goldSoft },
  halo: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  swipe: { borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm, marginTop: space.xs, borderWidth: 1, borderColor: colors.gold },
  swipeText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.cream },
  dots: { flexDirection: 'row', gap: 6, marginTop: space.sm },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(233,220,190,0.3)' },
  dotOn: { backgroundColor: colors.goldSoft },
  kicker: { ...type.label, color: colors.gold },
  name: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.cream, textAlign: 'center' },
  odds: { ...type.caption, color: colors.goldSoft },
}));
