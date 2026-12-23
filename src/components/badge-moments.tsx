/**
 * The three moments a badge can have at the end of a round: unlocked (a glint crosses it), earned again (the ×N
 * bumps up) and a new tier (the bar fills, then the whole badge changes to the new tier from the middle out).
 */
import { useEffect, useId, useState } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { ClipPath, Defs, G, Rect } from 'react-native-svg';

import { Badge, BadgeOutline, PillShape, type BadgeKind, type BadgeProps } from '@/components/badge';
import { haptics } from '@/lib/haptics';
import type { Tier } from '@/domain/types';
import { badgeColors } from '@/theme';

const AnimatedRect = Animated.createAnimatedComponent(Rect);

/** A band of light that crosses the badge once, clipped to its shape. */
function Shine({ kind, size, delay }: { kind: BadgeKind; size: number; delay: number }) {
  const id = `shine${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const x = useSharedValue(-60);
  useEffect(() => {
    x.value = withDelay(delay, withTiming(170, { duration: 750, easing: Easing.out(Easing.cubic) }));
  }, [delay, x]);
  const props = useAnimatedProps(() => ({ x: x.value }));
  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
      <Defs>
        <ClipPath id={id}><BadgeOutline kind={kind} /></ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        <G transform="rotate(20 60 60)">
          <AnimatedRect animatedProps={props} y={-30} width={26} height={180} fill={badgeColors.shine} fillOpacity={0.4} />
        </G>
      </G>
    </Svg>
  );
}

export function UnlockBadge({ kind, size, ...badge }: BadgeProps & { kind: BadgeKind; size: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Badge {...badge} size={size} onDark />
      <Shine kind={kind} size={size} delay={450} />
    </View>
  );
}

export function EarnedAgainBadge({ size, times, ...badge }: BadgeProps & { size: number; times: number }) {
  const [shown, setShown] = useState(times - 1);
  const bump = useSharedValue(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setShown(times);
      bump.value = withSequence(withTiming(1.45, { duration: 160 }), withTiming(1, { duration: 240, easing: Easing.out(Easing.cubic) }));
      haptics.press();
    }, 900);
    return () => clearTimeout(t);
  }, [times, bump]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));
  return (
    <View style={{ width: size, height: size }}>
      <Badge {...badge} times={shown} size={size} hidePill onDark />
      {shown < times ? null : <Shine kind="repeat" size={size} delay={0} />}
      {/* The pill sits in its own layer so it can grow around its own middle. */}
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, transformOrigin: '78% 85%' }, style]} pointerEvents="none">
        <Svg width={size} height={size} viewBox="0 0 120 120"><PillShape times={shown} /></Svg>
      </Animated.View>
    </View>
  );
}

/** `from` and `to` are the counts before and after the round; `at` is the count the new tier needs. */
export function TierUpBadge({ id, size, previous, tier, from, to, at, onReached }: { id: string; size: number; previous: Tier; tier: Tier; from: number; to: number; at: number; onReached?: () => void }) {
  const start = Math.min(0.97, from / at);
  const fill = useSharedValue(start);
  const grow = useSharedValue(0);
  const fade = useSharedValue(1);
  const [reached, setReached] = useState(false);
  useEffect(() => {
    fill.value = withDelay(700, withTiming(1, { duration: 700, easing: Easing.inOut(Easing.cubic) }));
    grow.value = withDelay(1450, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) }));
    fade.value = withDelay(2250, withTiming(0, { duration: 150 }));
    const t = setTimeout(() => { setReached(true); onReached?.(); haptics.success(); }, 1450);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fill, grow, fade]);

  // A circle that opens from the middle; the new badge inside it stays put while the window grows.
  const full = size * 1.5;
  const hole = useAnimatedStyle(() => {
    const d = full * grow.value;
    return { width: d, height: d, borderRadius: d / 2, left: (size - d) / 2, top: (size - d) / 2 };
  });
  const inside = useAnimatedStyle(() => {
    const d = full * grow.value;
    return { left: (d - size) / 2, top: (d - size) / 2 };
  });
  const old = useAnimatedStyle(() => ({ opacity: fade.value }));
  const bar = useAnimatedStyle(() => ({ width: `${fill.value * 100}%` }));

  return (
    // The margin keeps the badge centred on the backing disc; the bar sits just under the disc.
    <View style={{ width: size, height: size, marginVertical: 40 }}>
      <View style={{ width: size, height: size }}>
        <Animated.View style={old}><Badge id={id} size={size} tier={previous} count={Math.min(from, at - 1)} onDark /></Animated.View>
        <Animated.View style={[{ position: 'absolute', overflow: 'hidden' }, hole]}>
          <Animated.View style={[{ position: 'absolute', width: size, height: size }, inside]}>
            <Badge id={id} size={size} tier={tier} count={to} onDark />
          </Animated.View>
        </Animated.View>
      </View>
      <View style={{ position: 'absolute', left: 0, bottom: -46, width: size, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.14)' }}>
        <Animated.View style={[{ height: 6, backgroundColor: badgeColors.tier[reached ? tier : previous] }, bar]} />
      </View>
    </View>
  );
}
