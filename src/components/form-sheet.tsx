import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Animated, Tap } from '@/components/motion';
import { Button } from '@/components/ui';
import { colors, fonts, radius, space, themed } from '@/theme';

/** A bottom sheet for changing one thing on a screen: a title, the choices, and Done. */
export function FormSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  // The dim fades in where it is and only the sheet slides, so no dark edge travels up the screen.
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* Keeps a text field in the sheet above the keyboard. */}
      <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Tap onPress={onClose} haptic="none" scaleTo={1} accessibilityRole="button" accessibilityLabel="Close" style={styles.backdrop}><View /></Tap>
        <Animated.View entering={SlideInDown.duration(260)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          <Text style={styles.title}>{title}</Text>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">{children}</ScrollView>
          <Button label="Done" onPress={onClose} />
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { maxHeight: '85%', backgroundColor: colors.cream, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
  grip: { alignSelf: 'center', width: 38, height: 4, borderRadius: 2, backgroundColor: colors.rule },
  title: { fontFamily: fonts.display, fontSize: 22, color: colors.fairway },
  scroll: { flexGrow: 0 },
  content: { gap: space.md, paddingBottom: space.xs },
}));
