import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icons';
import { Animated, Tap } from '@/components/motion';
import { colors, currentScheme, fonts, radius, shadow, space, themed } from '@/theme';

const TAB_ICONS: Record<string, IconName> = {
  index: 'home',
  courses: 'pin',
  stats: 'chart',
  collection: 'layers',
};

// Apple's glass needs iOS 26; everywhere else the pill is a plain raised surface.
const GLASS = isGlassEffectAPIAvailable() && isLiquidGlassAvailable();

/** Icon that lifts and settles when its tab becomes active. */
function TabIcon({ name, focused }: { name: IconName; focused: boolean }) {
  const lift = useSharedValue(0);
  useEffect(() => {
    if (focused)
      lift.value = withSequence(
        withTiming(1, { duration: 140, easing: Easing.out(Easing.cubic) }),
        withTiming(0, { duration: 220, easing: Easing.inOut(Easing.cubic) }),
      );
  }, [focused, lift]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * lift.value }, { scale: 1 + 0.08 * lift.value }] }));
  const tint = focused ? colors.fairway : colors.inkMuted;
  return (
    <Animated.View style={style}>
      <Icon name={name} color={tint} size={22} strokeWidth={focused ? 2.1 : 1.6} />
    </Animated.View>
  );
}

/**
 * Floating glass tab bar: Home · Courses · (+) · Stats · Collection. The current tab sits in a raised pane, and the
 * center + starts a round. It floats over the page, so tab screens leave room under their content.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const routes = state.routes.filter((r) => r.name in TAB_ICONS);
  const half = Math.ceil(routes.length / 2);

  const renderTab = (route: (typeof routes)[number]) => {
    const index = state.routes.indexOf(route);
    const focused = state.index === index;
    const { options } = descriptors[route.key];
    const label = options.title ?? route.name;
    const tint = focused ? colors.fairway : colors.inkMuted;
    return (
      <Tap
        key={route.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        haptic={focused ? 'none' : 'select'}
        scaleTo={0.92}
        onPress={() => {
          const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        }}
        style={styles.tab}>
        {focused ? <View style={styles.bubble} /> : null}
        <TabIcon name={TAB_ICONS[route.name]} focused={focused} />
        {/* Capped so large text settings never push a name out of its pane. */}
        <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.label, { color: tint, fontFamily: focused ? fonts.bodySemibold : fonts.bodyMedium }]}>{label}</Text>
      </Tap>
    );
  };

  const tabs = (
    <>
      {routes.slice(0, half).map(renderTab)}
      <Tap
        accessibilityRole="button"
        accessibilityLabel="Start a round"
        haptic="press"
        scaleTo={0.88}
        onPress={() => router.push('/round/new')}
        style={styles.plus}>
        <Icon name="plus" color={colors.cream} size={24} strokeWidth={2.2} />
      </Tap>
      {routes.slice(half).map(renderTab)}
    </>
  );

  return (
    <View pointerEvents="box-none" style={[styles.float, { bottom: Math.max(insets.bottom - space.sm, space.md) }]}>
      <View style={styles.lift}>
        {GLASS ? (
          <GlassView glassEffectStyle="regular" colorScheme={currentScheme()} style={styles.pill}>{tabs}</GlassView>
        ) : (
          <View style={[styles.pill, styles.solid]}>{tabs}</View>
        )}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  float: { position: 'absolute', left: space.md, right: space.md },
  lift: { borderRadius: radius.pill, ...shadow.card },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 6, borderRadius: radius.pill },
  solid: { backgroundColor: colors.tabBar },
  tab: { flex: 1, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 },
  bubble: { ...StyleSheet.absoluteFill, borderRadius: radius.pill, backgroundColor: colors.creamLight, ...shadow.button },
  label: { fontSize: 10.5, lineHeight: 13 },
  plus: { width: 54, height: 42, marginHorizontal: 2, borderRadius: radius.pill, backgroundColor: colors.fairway, alignItems: 'center', justifyContent: 'center', ...shadow.button },
}));
