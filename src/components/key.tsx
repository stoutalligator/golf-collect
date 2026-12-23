/**
 * A keycap: a raised key with a solid edge underneath that it sinks onto while held. For the things you press while
 * standing on a course: strokes, hole arrows and the buttons under the hole map. `onMap` is the cream key used on the
 * map's dark chrome; the default follows light and dark mode.
 */
import { useState, type ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Tap } from '@/components/motion';
import { colors, themed } from '@/theme';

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
      scaleTo={0.98}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={[styles.key, onMap ? styles.onMap : styles.onPage, { borderRadius: radius }, style, down && styles.down, disabled && { opacity: 0.35 }]}>
      {children}
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  key: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderBottomWidth: 1.5 + TRAVEL },
  onPage: { backgroundColor: colors.creamLight, borderColor: colors.keyEdge },
  onMap: { backgroundColor: colors.onDark, borderColor: colors.mapKeyEdge },
  // Sunk onto its edge: the face moves down, the box keeps its height.
  down: { borderBottomWidth: 1.5, marginTop: TRAVEL },
}));
