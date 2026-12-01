/**
 * Pull-to-refresh loader: a light gray golf ball circling the hole. It rolls with the pull (driven by the scroll
 * position, from a plain ScrollView's onScroll) and keeps circling while the refresh runs (on the native driver). It sits inside the scroll view, just
 * above the content, so it moves down with the pull, the way the native spinner would.
 */
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';

import { colors, shadow, themed } from '@/theme';

/** How far above the list's top edge the loader rests (out of sight until the list is pulled). */
const REST_OFFSET = 68;
const SIZE = 56;

const styles = themed(() => StyleSheet.create({
  anchor: {
    position: 'absolute',
    top: -REST_OFFSET,
    left: 0,
    right: 0,
    height: SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disc: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.creamLight,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.hairline,
    ...shadow.control,
  },
  fill: StyleSheet.absoluteFill,
}));

/** The hole, the flagstick and its pennant, and the ring the ball runs around. Stays still. */
function Course() {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 48 48">
      <Circle cx={24} cy={24} r={18} stroke={colors.loaderDeep} strokeOpacity={0.3} strokeWidth={1.4} fill="none" />
      <Ellipse cx={24} cy={34} rx={5.5} ry={1.8} fill={colors.loaderDeep} />
      <Line x1={24} y1={34} x2={24} y2={15} stroke={colors.loaderDeep} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M24 15 L32 18.5 L24 22 Z" fill={colors.loader} />
    </Svg>
  );
}

/** The ball at the top of the ring, with its dimples. Rotated as a whole to travel round. */
function Ball() {
  return (
    <Svg width={SIZE} height={SIZE} viewBox="0 0 48 48">
      <Circle cx={24} cy={6} r={4.4} fill={colors.loader} stroke={colors.loaderDeep} strokeOpacity={0.45} strokeWidth={0.6} />
      <Circle cx={22.4} cy={4.9} r={0.8} fill={colors.loaderDeep} fillOpacity={0.6} />
      <Circle cx={25.6} cy={5.4} r={0.8} fill={colors.loaderDeep} fillOpacity={0.6} />
      <Circle cx={23.8} cy={7.8} r={0.7} fill={colors.loaderDeep} fillOpacity={0.6} />
    </Svg>
  );
}

export function PullLoader({ scrollY, refreshing }: {
  /** The list's content offset (negative while pulled down), set by the scroll view's onScroll. */
  scrollY: Animated.Value;
  refreshing: boolean;
}) {
  const [spin] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!refreshing) return;
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, {
      toValue: 1,
      duration: 1100,
      easing: Easing.linear,
      useNativeDriver: true,
    }));
    loop.start();
    return () => loop.stop();
  }, [refreshing, spin]);

  // While pulling: the ball rolls with the distance pulled (about one and a half turns at 160pt), then fades in.
  const pullRoll = scrollY.interpolate({ inputRange: [-160, 0], outputRange: ['-540deg', '0deg'], extrapolate: 'clamp' });
  const pulled = scrollY.interpolate({ inputRange: [-70, -12], outputRange: [1, 0], extrapolate: 'clamp' });
  const circling = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={styles.anchor} pointerEvents="none" accessibilityLabel={refreshing ? 'Refreshing' : undefined}>
      <Animated.View style={[styles.disc, { opacity: refreshing ? 1 : pulled }]}>
        <Course />
        <Animated.View style={[styles.fill, { transform: [{ rotate: pullRoll }] }]}>
          <Animated.View style={[styles.fill, { transform: [{ rotate: circling }] }]}>
            <Ball />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}
