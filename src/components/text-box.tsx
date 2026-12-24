/**
 * The one text box for the app: white, with the label inside it, a brand ring while you type and red when something's
 * wrong. Without a label it's the same box on one line (comments, number entry). Search has its own pill (SearchField).
 */
import { useState, type ReactNode } from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';

import { alpha } from '@/theme/accents';
import { colors, fonts, radius, space, themed, type } from '@/theme';

export function TextBox({ label, hint, error, prefix, style, inputStyle, onFocus, onBlur, multiline, ...input }: TextInputProps & {
  label?: string;
  /** Small line under the box; red with `error`. */
  hint?: ReactNode;
  error?: boolean;
  /** Fixed text before what you type ("@"). */
  prefix?: string;
  /** The outer view (for flex or width). */
  style?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.wrap, style]}>
      <View style={[styles.box, focused && { borderColor: colors.fairway, boxShadow: `0 0 0 3px ${alpha(colors.fairway, 0.16)}` }, error && { borderColor: colors.danger }]}>
        <TextInput
          {...input}
          multiline={multiline}
          placeholderTextColor={colors.inkMuted}
          onFocus={(e) => { setFocused(true); onFocus?.(e); }}
          onBlur={(e) => { setFocused(false); onBlur?.(e); }}
          accessibilityLabel={input.accessibilityLabel ?? label}
          maxFontSizeMultiplier={1.3}
          style={[styles.input, label ? styles.labelled : null, prefix ? styles.prefixed : null, multiline && styles.multiline, inputStyle]}
        />
        {/* Drawn over the input's top padding, so a tap anywhere in the box starts typing. */}
        {label ? <Text pointerEvents="none" style={[styles.label, focused && { color: colors.fairway }, error && { color: colors.danger }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text> : null}
        {prefix ? <Text pointerEvents="none" style={[styles.prefix, label ? styles.prefixLow : null]} maxFontSizeMultiplier={1.3}>{prefix}</Text> : null}
      </View>
      {hint ? <Text style={[styles.hint, error && { color: colors.danger }]}>{hint}</Text> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { gap: 5 },
  box: { borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.rule, backgroundColor: colors.creamLight },
  input: { minHeight: 44, paddingHorizontal: space.md, paddingVertical: 0, fontFamily: fonts.body, fontSize: 16, color: colors.ink, outlineStyle: 'none' } as never,
  labelled: { minHeight: 54, paddingTop: 18 },
  prefixed: { paddingLeft: space.md + 17 },
  multiline: { minHeight: 92, paddingTop: 24, paddingBottom: space.sm, textAlignVertical: 'top' },
  label: { position: 'absolute', left: space.md, right: space.md, top: 7, fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.inkMuted },
  prefix: { position: 'absolute', left: space.md, top: 11, fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.inkMuted },
  prefixLow: { top: 23 },
  hint: { ...type.caption, color: colors.inkMuted, paddingHorizontal: 2 },
}));
