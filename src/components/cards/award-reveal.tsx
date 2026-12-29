/**
 * Opening a set award pack: tap it, the foil top tears off, and the award card rises out. A sign card comes out
 * standing up and turns to be read, like the Signage Series inserts. Just the stage, always dark, like the pack
 * reveal; the screen around it supplies the background and the button.
 */
import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { CARD_H, CARD_W } from '@/components/cards/art';
import { AwardCard, awardRatio } from '@/components/cards/award-card';
import { AwardPack } from '@/components/cards/award-pack';
import { TEAR_Y } from '@/components/cards/card-pack';
import { Tap } from '@/components/motion';
import type { CardAwardDef } from '@/domain/awards';
import { haptics } from '@/lib/haptics';
import { fonts, palettes, space, themed, type } from '@/theme';

const colors = palettes.light;

export function AwardReveal({ award, onRevealed }: { award: CardAwardDef; onRevealed?: () => void }) {
  const { width: screenW } = useWindowDimensions();
  const packW = Math.min(screenW * 0.72, 300);
  const packH = (packW / CARD_W) * CARD_H;
  const tearY = (packW / CARD_W) * TEAR_Y;
  const flat = awardRatio(award.id) < 1;
  const cardW = Math.min(screenW - space.lg * 2, flat ? 400 : 320);
  // A flat card standing in the pack: its long side just shorter than the pack.
  const upright = (packH * 0.92) / cardW;

  const [stage, setStage] = useState<'sealed' | 'opening' | 'revealed'>('sealed');
  const strip = useSharedValue(0);
  const out = useSharedValue(0);
  const card = useSharedValue(0);
  const turn = useSharedValue(0);
  // The light's pull, as for a sign from a pack: headlights pass from 0.8 to 1.
  const beams = useSharedValue(0);

  const finish = () => {
    setStage('revealed');
    haptics.success();
    setTimeout(() => haptics.success(), 220);
    onRevealed?.();
  };
  const open = () => {
    if (stage !== 'sealed') return;
    setStage('opening');
    haptics.press();
    strip.set(withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
    out.set(withDelay(300, withTiming(1, { duration: 600, easing: Easing.in(Easing.cubic) })));
    card.set(withDelay(550, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) }, (done) => {
      if (done && !flat) runOnJS(finish)();
    })));
    if (!flat) return;
    turn.set(withDelay(1600, withTiming(1, { duration: 750, easing: Easing.inOut(Easing.cubic) })));
    beams.set(withDelay(2450, withSequence(withTiming(0.8, { duration: 0 }), withTiming(1, { duration: 800, easing: Easing.linear }, (done) => {
      if (done) runOnJS(finish)();
    }))));
  };

  const stripStyle = useAnimatedStyle(() => ({
    opacity: 1 - strip.value,
    transform: [{ translateX: strip.value * packW * 0.35 }, { translateY: -strip.value * packH * 0.22 }, { rotate: `${strip.value * 18}deg` }],
  }));
  const bodyStyle = useAnimatedStyle(() => ({ opacity: 1 - out.value, transform: [{ translateY: out.value * packH * 0.5 }] }));
  const cardStyle = useAnimatedStyle(() => {
    const k = turn.value;
    const size = flat ? (upright + (1 - upright) * k) * (1 - 0.13 * Math.sin(Math.PI * k)) : 1;
    return { opacity: card.value, transform: [{ rotate: `${flat ? 90 * (1 - k) : 0}deg` }, { scale: (0.6 + 0.4 * card.value) * size }] };
  });

  return (
    <View style={styles.wrap}>
      <View style={{ width: screenW, height: packH, alignItems: 'center', justifyContent: 'center' }}>
        {/* Not drawn until the pack opens, so nothing of it can show early. */}
        {stage !== 'sealed' ? (
          <Animated.View style={[{ position: 'absolute' }, cardStyle]}>
            <AwardCard award={award} width={cardW} interactive={stage === 'revealed'} pull={flat ? beams : undefined} />
          </Animated.View>
        ) : null}
        {stage !== 'revealed' ? (
          <Tap onPress={open} disabled={stage !== 'sealed'} haptic="none" scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Open your ${award.name} award pack`} style={{ width: packW, height: packH }}>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: tearY }, bodyStyle]}>
              <AwardPack award={award} width={packW} part="body" />
            </Animated.View>
            <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, stripStyle]}>
              <AwardPack award={award} width={packW} part="strip" />
            </Animated.View>
          </Tap>
        ) : null}
      </View>
      <View style={styles.info}>
        {stage === 'sealed' ? <Text style={styles.hint}>Tap the pack to open it</Text> : stage === 'revealed' ? (
          <>
            <Text style={styles.kicker}>Set award</Text>
            <Text style={styles.name}>{award.name}</Text>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { alignItems: 'center', gap: space.lg },
  info: { minHeight: 72, alignItems: 'center', justifyContent: 'center', gap: 2 },
  hint: { ...type.body, fontSize: 15, color: colors.goldSoft },
  kicker: { ...type.label, color: colors.gold },
  name: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.cream, textAlign: 'center' },
}));
