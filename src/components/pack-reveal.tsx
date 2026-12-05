/**
 * Opening a trading card pack (docs/plan/trading-cards.md): a sealed pack with the year and the course on its label,
 * tap it, the foil top tears off, the card slides out and settles, and a flash and haptic scaled to its rarity say
 * what you got. The card is the pull: every sealed pack looks the same, so nothing gives away what's inside.
 *
 * This is just the stage (pack, card, name and odds); the screen around it supplies the dark background and a
 * Continue button (shown after `onRevealed`). Always-dark colours, like the rest of the reveal.
 */
import { useMemo, useState } from 'react';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, Polygon, RadialGradient, Rect, Stop } from 'react-native-svg';
import {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { getArt } from '@/art';
import cardsLayout from '@/art/cards.json';
import { Animated, Tap } from '@/components/motion';
import { CourseCard, type CardCourse } from '@/components/course-card';
import { cardSet, RARITY_STYLE } from '@/data/config/cards';
import { RARITY_LABEL } from '@/domain/cards';
import { haptics } from '@/lib/haptics';
import { shortCourseName } from '@/lib/names';
import { fonts, palettes, space, themed, type } from '@/theme';

/** The reveal is an always-dark celebration: it looks the same in light and dark mode. */
const colors = palettes.light;

interface Box { x: number; y: number; w: number; h: number }
const SET_LAYOUT = (id: string) => (cardsLayout as unknown as { sets: Record<string, { pack?: { tearY: number; label: Box & { color: string; subColor: string }; year?: boolean; plate: (Box & { color: string }) | null; body: { x: number; w: number } } }> }).sets[id]?.pack;
/** A set without its own pack layout or art uses the base set's, so a sealed pack always shows and can be opened. */
const FALLBACK_SET = '2027';
const CANVAS = cardsLayout.canvas;

/** The card starts small enough to hide inside the pack, and grows as it comes out. */
const CARD_START = 0.58;
const CARD_OUT = 0.7;

/** A soft glowing disc (radial gradient), used for the flash when the card appears. */
function Glow({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs>
        <RadialGradient id="g" cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity="0.95" />
          <Stop offset="0.55" stopColor={color} stopOpacity="0.35" />
          <Stop offset="1" stopColor={color} stopOpacity="0" />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill="url(#g)" />
    </Svg>
  );
}

/** One line of text sized to fit its box. */
function Fit({ text, box, k, font, color, max, em, letterSpacing }: { text: string; box: Box; k: number; font: string; color: string; max: number; em: number; letterSpacing?: number }) {
  const size = Math.max(6, Math.min(max * k, box.h * k * 0.9, (box.w * k) / (Math.max(text.length, 1) * em)));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: box.x * k, top: box.y * k, width: box.w * k, height: box.h * k, alignItems: 'center', justifyContent: 'center' }}>
      <Text numberOfLines={1} style={{ fontFamily: font, fontSize: size, color, textAlign: 'center', letterSpacing }}>{text}</Text>
    </View>
  );
}

/** Break a long name over two lines near its middle. */
const twoLines = (name: string) => {
  const words = name.split(' ');
  if (name.length <= 14 || words.length < 2) return [name];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
};

export function PackReveal({ course, setId = '2027', variantId, date, onRevealed }: {
  course: CardCourse & { id: string };
  setId?: string;
  /** The variant that was pulled (e.g. 'holo'). */
  variantId: string;
  /** The date shown on the card (ISO), normally the round's play date. */
  date: string;
  /** Called once the card has been revealed (show the Continue button then). */
  onRevealed?: () => void;
}) {
  const { width: screenW } = useWindowDimensions();
  const set = cardSet(setId);
  const def = set?.variants.find((v) => v.id === variantId);
  const pack = SET_LAYOUT(setId) ?? SET_LAYOUT(FALLBACK_SET);
  const packArt = getArt(`cards/${setId}/pack`) ?? getArt(`cards/${FALLBACK_SET}/pack`);
  const style = RARITY_STYLE[def?.rarity ?? 'common'];

  const cardW = Math.min(screenW - space.lg * 2, 330);
  const stageH = cardW * (CANVAS.h / CANVAS.w);
  const packW = cardW * 0.86;
  const kp = packW / CANVAS.w;
  const packH = CANVAS.h * kp;
  const tearY = (pack?.tearY ?? 135) * kp;
  const riseBy = packH * 0.34;

  const [stage, setStage] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const strip = useSharedValue(0);
  const rise = useSharedValue(0);
  const settle = useSharedValue(0);
  const packOut = useSharedValue(0);
  const flash = useSharedValue(0);

  const finish = () => {
    setStage('revealed');
    flash.value = withSequence(withTiming(1, { duration: 150 }), withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) }));
    const rarity = def?.rarity ?? 'common';
    if (rarity === 'common' || rarity === 'uncommon') haptics.tap();
    else {
      haptics.success();
      if (rarity === 'legendary') setTimeout(() => haptics.success(), 220);
    }
    onRevealed?.();
  };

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

  // The jagged torn edge along the top of the opened pack body.
  // It spans the pack's own width (the art has transparent margins inside the canvas), and only shows as the foil tears off.
  const bodyX = (pack?.body.x ?? 0) * kp;
  const bodyW = (pack?.body.w ?? CANVAS.w) * kp;
  const teeth = useMemo(() => {
    const n = 22;
    const step = bodyW / n;
    const h = Math.max(5, bodyW * 0.03);
    const pts = [`0,${h}`];
    for (let i = 0; i < n; i++) pts.push(`${i * step + step / 2},${i % 2 ? h : 0}`, `${(i + 1) * step},${h}`);
    pts.push(`${bodyW},${h * 2}`, `0,${h * 2}`);
    return { points: pts.join(' '), h: h * 2, w: bodyW };
  }, [bodyW]);
  const teethStyle = useAnimatedStyle(() => ({ opacity: strip.value }));

  if (!def || !set) return null;
  const sealedLines = twoLines(shortCourseName(course.name));
  // A pack with the set name printed on it (Winter Classic) has no year heading or name plate: the course name and
  // town use the whole blank label instead.
  const noHeading = pack?.year === false;
  const lines2 = sealedLines.length > 1;
  const nameTop = noHeading ? (lines2 ? 0.04 : 0.14) : 0.36;
  const nameStep = noHeading ? 0.3 : 0.2;
  const nameH = noHeading ? 0.3 : 0.2;
  const townTop = noHeading ? (lines2 ? 0.68 : 0.5) : lines2 ? 0.78 : 0.62;
  const townH = noHeading ? 0.26 : 0.16;

  return (
    <View style={styles.wrap}>
      <View style={{ width: cardW, height: stageH, alignItems: 'center', justifyContent: 'center' }}>
        {/* The flash when the card appears */}
        <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: cardW * 1.7, height: cardW * 1.7, alignItems: 'center', justifyContent: 'center' }, flashStyle]}>
          <Glow color={style.flash} size={cardW * 1.7} />
        </Animated.View>

        {/* The card, inside the pack until it's pulled out */}
        <Animated.View style={[{ position: 'absolute' }, cardStyle]}>
          <CourseCard course={course} variant={variantId} setId={setId} date={date} width={cardW} interactive={stage === 'revealed'} />
        </Animated.View>

        {/* The pack: the body (label and all), and the foil strip that tears off */}
        {packArt && pack ? (
          <Tap onPress={open} disabled={stage !== 'sealed'} haptic="none" scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open your trading card pack" style={{ position: 'absolute', width: packW, height: packH }}>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: tearY, width: packW, height: packH - tearY, overflow: 'hidden' }, bodyStyle]}>
              <Image source={packArt} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: -tearY, width: packW, height: packH }} />
              {/* label: set year, course, town */}
              <View style={{ position: 'absolute', left: 0, top: -tearY, width: packW, height: packH }}>
                {noHeading ? null : <Fit text={setId} box={{ ...pack.label, h: pack.label.h * 0.34 }} k={kp} font={fonts.displayBold} color={pack.label.color} max={120} em={0.62} letterSpacing={2} />}
                {sealedLines.map((line, i) => (
                  <Fit key={line} text={line} box={{ x: pack.label.x, y: pack.label.y + pack.label.h * (nameTop + i * nameStep), w: pack.label.w, h: pack.label.h * nameH }} k={kp} font={fonts.displayItalic} color={pack.label.color} max={76} em={0.5} />
                ))}
                <Fit text={`${course.city}, ${course.state}`} box={{ x: pack.label.x, y: pack.label.y + pack.label.h * townTop, w: pack.label.w, h: pack.label.h * townH }} k={kp} font={fonts.bodySemibold} color={pack.label.subColor} max={38} em={0.55} />
                {pack.plate ? <Fit text={set.name.replace(/^\d+\s*/, '').toUpperCase()} box={pack.plate} k={kp} font={fonts.bodyBold} color={pack.plate.color} max={34} em={0.62} letterSpacing={3} /> : null}
              </View>
              {/* torn foil edge */}
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: bodyX, top: 0, width: teeth.w, height: teeth.h }, teethStyle]}>
                <Svg width={teeth.w} height={teeth.h}>
                  <Polygon points={teeth.points} fill="#CBA24A" />
                </Svg>
              </Animated.View>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: packW, height: tearY, overflow: 'hidden' }, stripStyle]}>
              <Image source={packArt} resizeMode="stretch" style={{ position: 'absolute', left: 0, top: 0, width: packW, height: packH }} />
            </Animated.View>
          </Tap>
        ) : null}
      </View>

      <View style={styles.info}>
        {stage === 'sealed' ? (
          <Text style={styles.hint}>Tap the pack to open it</Text>
        ) : stage === 'revealed' ? (
          <Animated.View style={styles.infoIn}>
            <Text style={styles.kicker}>{RARITY_LABEL[def.rarity]}</Text>
            <Text style={styles.name}>{def.name}</Text>
            <Text style={styles.odds}>{def.odds}% of {set.name} pulls</Text>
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
  info: { minHeight: 92, alignItems: 'center', justifyContent: 'center' },
  infoIn: { alignItems: 'center', gap: 2 },
  hint: { ...type.body, fontSize: 15, color: colors.goldSoft },
  kicker: { ...type.label, color: colors.gold },
  name: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.cream, textAlign: 'center' },
  odds: { ...type.caption, color: colors.goldSoft },
}));
