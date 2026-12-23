/**
 * The things you press while standing on a course: strokes, hole arrows and the buttons under the hole map. On the page
 * it's a keycap, a raised key with a solid edge that it sinks onto while held. `onMap` is the layered cream button used
 * over the hole map, which only shrinks a touch when pressed.
 */
import { useState, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Tap } from '@/components/motion';
import { colors, shadow, themed } from '@/theme';

/** How far the key travels. */
const TRAVEL = 3;

export function Key({ onPress, label, children, onMap = false, disabled = false, radius = 16, style }: {
  onPress?: () => void;
  label: string;
  children: ReactNode;
  onMap?: boolean;
  disabled?: boolean;
  radius?: number;
  /** Size and layout of the key (width or flex, and height including its edge). */
  style?: StyleProp<ViewStyle>;
}) {
  const [down, setDown] = useState(false);
  return (
    <Tap
      onPress={onPress}
      onPressIn={() => setDown(true)}
      onPressOut={() => setDown(false)}
      disabled={disabled}
      haptic="select"
      scaleTo={onMap ? 0.95 : 0.98}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.key, onMap ? styles.onMap : styles.onPage, { borderRadius: radius }, style, down && !onMap && styles.down, disabled && { opacity: 0.35 }]}>
      {children}
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  key: { alignItems: 'center', justifyContent: 'center' },
  onPage: { backgroundColor: colors.creamLight, borderColor: colors.keyEdge, borderWidth: 1.5, borderBottomWidth: 1.5 + TRAVEL },
  onMap: { backgroundColor: colors.onDark, ...shadow.mapButton },
  // Sunk onto its edge: the face moves down, the box keeps its height.
  down: { borderBottomWidth: 1.5, marginTop: TRAVEL },
}));
