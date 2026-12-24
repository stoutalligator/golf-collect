/** The course name signing itself across an Eagle or Albatross card, one letter at a time. */
import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedProps, useReducedMotion, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { G, Path } from 'react-native-svg';

import { signatureName, writeSignature, type PenStroke } from '@/domain/signature';

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** A short wait, so you see the card land before the pen does. */
const PAUSE = 450;

/** One touch of the pen: its glow, its shadow, and the line, drawn twice side by side like a broad nib. */
function Stroke({ stroke, time, ink, glow, shade }: { stroke: PenStroke; time: SharedValue<number>; ink: string; glow: string; shade: string }) {
  const { at, ms, length, d } = stroke;
  const drawn = useAnimatedProps(() => {
    const k = Math.max(0, Math.min(1, (time.value - at) / ms));
    return { strokeDashoffset: length * (1 - k), opacity: k > 0 ? 1 : 0 };
  });
  const line = { d, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round', strokeDasharray: [length, length + 8], animatedProps: drawn } as const;
  return (
    <>
      <AnimatedPath {...line} stroke={shade} strokeWidth={2.6} strokeOpacity={0.45} transform="translate(0.5 0.8)" />
      <AnimatedPath {...line} stroke={glow} strokeWidth={4.2} strokeOpacity={0.32} />
      <AnimatedPath {...line} stroke={ink} strokeWidth={1.05} />
      <AnimatedPath {...line} stroke={ink} strokeWidth={0.85} transform="translate(0.55 -0.35)" />
    </>
  );
}

export function CardSignature({ courseName, ink, glow, shade, play, hidden }: {
  courseName: string; ink: string; glow: string; shade: string;
  /** Write it now. Otherwise it's already there. */
  play: boolean;
  /** Not signed yet (the card is still in its pack). */
  hidden?: boolean;
}) {
  const signature = useMemo(() => writeSignature(signatureName(courseName)), [courseName]);
  const still = useReducedMotion();
  const writes = play && !still;
  const time = useSharedValue(writes || hidden ? 0 : signature.total);

  useEffect(() => {
    if (hidden) time.set(0);
    else if (writes) {
      time.set(0);
      time.set(withDelay(PAUSE, withTiming(signature.total, { duration: signature.total, easing: Easing.linear })));
    } else time.set(signature.total);
  }, [hidden, writes, signature, time]);

  const width = signature.maxX - signature.minX;
  // Fitted across the lower part of the painting, rising a little like a real signature.
  const scale = Math.min(2.1, 215 / Math.max(width, 1));
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 300 450" pointerEvents="none">
      <G transform={`translate(150 308) rotate(-7) scale(${scale}) translate(${-(signature.minX + width / 2)} 0)`}>
        {signature.strokes.map((s, i) => <Stroke key={i} stroke={s} time={time} ink={ink} glow={glow} shade={shade} />)}
      </G>
    </Svg>
  );
}
