/** Placeholder shapes for what's about to load, with a soft light sweeping across them. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { IconButton } from '@/components/ui';
import { colors, radius, shadow, space, themed } from '@/theme';

// The web preview's native-driver loops stop after one pass.
const NATIVE = Platform.OS !== 'web';

function Bone({ style }: { style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0);
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: NATIVE }));
    loop.start();
    return () => loop.stop();
  }, [t]);
  return (
    <View style={[styles.bone, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width ? (
        <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [-width, width] }) }] }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colors.creamLight} stopOpacity="0" />
                <Stop offset="0.5" stopColor={colors.creamLight} stopOpacity="0.75" />
                <Stop offset="1" stopColor={colors.creamLight} stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#sweep)" />
          </Svg>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** A list of courses on its way: picture, name, details. */
export function CourseRowsSkeleton({ rows = 5, label = 'Loading courses' }: { rows?: number; label?: string }) {
  return (
    <View style={styles.card} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <Bone style={styles.thumb} />
          <View style={{ flex: 1, gap: 8 }}>
            <Bone style={{ height: 13, width: i % 2 ? '62%' : '76%' }} />
            <Bone style={{ height: 10, width: i % 2 ? '48%' : '40%' }} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** The course page on its way: the painting, the stat strip, then a list. */
export function CoursePageSkeleton() {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.page}>
      <Bone style={[styles.hero, { height: 250 + insets.top }]} />
      <View style={[styles.back, { top: insets.top + space.sm }]}>
        <IconButton name="chevron-left" label="Back" onArt onPress={() => router.back()} />
      </View>
      <View style={styles.body}>
        <Bone style={{ height: 24, width: '70%' }} />
        <Bone style={{ height: 12, width: '45%' }} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {[0, 1, 2].map((i) => <Bone key={i} style={styles.stat} />)}
        </View>
        <CourseRowsSkeleton rows={3} label="Loading course" />
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  bone: { backgroundColor: colors.paper, borderRadius: 8, overflow: 'hidden' },
  card: { backgroundColor: colors.creamLight, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.xs, ...shadow.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  thumb: { width: 46, height: 46, borderRadius: 10 },
  page: { flex: 1, backgroundColor: colors.cream },
  hero: { borderRadius: 0 },
  back: { position: 'absolute', left: space.lg },
  body: { padding: space.lg, gap: space.md },
  stat: { flex: 1, height: 64, borderRadius: radius.md },
}));
