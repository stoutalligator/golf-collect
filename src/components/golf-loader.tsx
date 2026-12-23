/**
 * The app's loader: a ball rolls along the green and drops into the cup by the pin. `GolfLoader` loops wherever
 * something is loading; `PullLoader` is the same drawing for pull to refresh, rolling with the pull (driven by the
 * scroll position, from a plain ScrollView's onScroll) and looping while the refresh runs. It sits inside the scroll
 * view, just above the content, so it moves down with the pull, the way the native spinner would.
 */
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Ellipse, Line, Path } from 'react-native-svg';

import { colors, shadow, themed } from '@/theme';

// The web preview's native-driver loops stop after one pass.
const NATIVE = Platform.OS !== 'web';

/** How far above the list's top edge the pull loader rests (out of sight until the list is pulled). */
const REST_OFFSET = 68;
const W = 128;
const H = 56;
const BALL = 14;
/** The ball's centre at the start of the roll and at the cup, and its height on the ground. */
const START = 14;
const CUP = 100;
const GROUND = 46;

/** A looping 0..1 clock while `running`. */
function useLoop(running: boolean) {
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!running) return;
    t.setValue(0);
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1700, easing: Easing.linear, useNativeDriver: NATIVE }));
    loop.start();
    return () => loop.stop();
  }, [running, t]);
  return t;
}

function Course({ line, ground, flag }: { line: string; ground: string; flag: string }) {
  return (
    <Svg width={W} height={H}>
      <Line x1={6} y1={GROUND} x2={W - 6} y2={GROUND} stroke={ground} strokeWidth={4} strokeLinecap="round" />
      <Ellipse cx={CUP} cy={GROUND} rx={10} ry={3.2} fill={line} />
      <Line x1={CUP} y1={GROUND} x2={CUP} y2={7} stroke={line} strokeWidth={2} strokeLinecap="round" />
      <Path d={`M${CUP} 7L${CUP + 17} 13L${CUP} 20Z`} fill={flag} />
    </Svg>
  );
}

/** The ball and its roll: along the ground, into the cup, gone until the next loop. */
function Ball({ t, onDark, x }: { t: Animated.Value; onDark?: boolean; x?: Animated.AnimatedInterpolation<number> }) {
  const line = onDark ? colors.onDark : colors.fairway;
  const roll = x ?? t.interpolate({ inputRange: [0, 0.3, 0.62, 1], outputRange: [START, START + (CUP - START) * 0.62, CUP, CUP] });
  const drop = t.interpolate({ inputRange: [0, 0.62, 0.74, 1], outputRange: [0, 0, 9, 9] });
  const size = t.interpolate({ inputRange: [0, 0.62, 0.74, 1], outputRange: [1, 1, 0.01, 0.01] });
  const spin = t.interpolate({ inputRange: [0, 0.62, 1], outputRange: ['0deg', '720deg', '720deg'] });
  return (
    <Animated.View style={[styles.ball, { borderColor: line, backgroundColor: onDark ? colors.fairwayDeep : colors.creamLight, transform: [{ translateX: roll }, { translateY: drop }, { scale: size }, { rotate: spin }] }]}>
      <View style={[styles.dimple, { backgroundColor: line }]} />
    </Animated.View>
  );
}

export function GolfLoader({ onDark = false }: {
  /** Over the hole map and other always-dark surfaces. */
  onDark?: boolean;
}) {
  const t = useLoop(true);
  return (
    <View style={{ width: W, height: H }} accessibilityRole="progressbar" accessibilityLabel="Loading">
      <Course line={onDark ? colors.onDark : colors.fairway} ground={onDark ? colors.mapGlassBorder : colors.tint} flag={colors.gold} />
      <Ball t={t} onDark={onDark} />
    </View>
  );
}

export function PullLoader({ scrollY, refreshing }: {
  /** The list's content offset (negative while pulled down), set by the scroll view's onScroll. */
  scrollY: Animated.Value;
  refreshing: boolean;
}) {
  const t = useLoop(refreshing);
  // While pulling: the ball rolls toward the cup with the distance pulled, and the whole thing fades in.
  const pullRoll = scrollY.interpolate({ inputRange: [-100, 0], outputRange: [CUP - 14, START], extrapolate: 'clamp' });
  const pulled = scrollY.interpolate({ inputRange: [-70, -12], outputRange: [1, 0], extrapolate: 'clamp' });
  useEffect(() => {
    if (!refreshing) t.setValue(0);
  }, [refreshing, t]);

  return (
    <View style={styles.anchor} pointerEvents="none" accessibilityLabel={refreshing ? 'Refreshing' : undefined}>
      <Animated.View style={[styles.pill, { opacity: refreshing ? 1 : pulled }]}>
        <View style={{ width: W, height: H }}>
          <Course line={colors.fairway} ground={colors.tint} flag={colors.gold} />
          <Ball t={t} x={refreshing ? undefined : pullRoll} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  ball: { position: 'absolute', left: -BALL / 2, top: GROUND - BALL, width: BALL, height: BALL, borderRadius: BALL / 2, borderWidth: 2 },
  dimple: { position: 'absolute', top: 1.5, left: 3.5, width: 3, height: 3, borderRadius: 1.5 },
  anchor: { position: 'absolute', top: -REST_OFFSET, left: 0, right: 0, height: H, alignItems: 'center', justifyContent: 'center' },
  pill: { paddingHorizontal: 6, borderRadius: H / 2, backgroundColor: colors.creamLight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline, ...shadow.control },
}));
