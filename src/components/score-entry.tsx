/**
 * The controls for one hole on one card: the −/+ strokes keys and the optional stats. Used by the scoring screen and
 * by the sheet that slides up over the hole map, so the two always behave the same.
 */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';

import { Icon } from '@/components/icons';
import { Key } from '@/components/key';
import { SPRING, Tap } from '@/components/motion';
import { ShotPad } from '@/components/shot-pad';
import { deriveGir } from '@/domain/stats';
import type { HoleScore } from '@/domain/types';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

export function StrokeStepper({ strokes, caption, who, compact = false, onChange }: {
  strokes: number;
  caption: string;
  /** Whose score this is, when it isn't yours (for screen readers). */
  who?: string;
  /** Smaller, for the sheet over the map. */
  compact?: boolean;
  onChange: (strokes: number) => void;
}) {
  const key = (icon: 'minus' | 'plus', label: string, next: number) => (
    <Key label={who ? `${label} for ${who}` : label} radius={18} onPress={() => onChange(next)} style={[styles.stepKey, compact && styles.stepKeyCompact]}>
      <Icon name={icon} size={compact ? 24 : 28} color={colors.fairway} strokeWidth={2.4} />
    </Key>
  );
  return (
    <View style={styles.stepper}>
      {key('minus', 'One fewer stroke', Math.max(1, strokes - 1))}
      <View style={{ alignItems: 'center', minWidth: 110 }}>
        <Text style={[styles.strokes, compact && styles.strokesCompact]}>{strokes}</Text>
        <Text style={styles.caption}>{caption}</Text>
      </View>
      {key('plus', 'One more stroke', strokes + 1)}
    </View>
  );
}

/** Putts, where the tee shot and approach finished, penalties, chips and sand. All optional. */
export function StatFields({ par, score, onPatch }: { par: number; score: HoleScore; onPatch: (p: Partial<HoleScore>) => void }) {
  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={styles.fieldLabel}>Putts <Text style={styles.optional}>optional</Text></Text>
        <PuttsTrack value={score.putts} onChange={(v) => onPatch({ putts: v })} />
      </View>

      {/* Tee shot and approach: where each finished. The green result sets GIR (kept in step for older builds).
          On a par 3 there's no fairway, so the green is simply centred. */}
      <View style={styles.pads}>
        {par > 3 ? <ShotPad key="fairway" kind="fairway" value={score.fairway} onChange={(v) => onPatch({ fairway: v })} /> : null}
        <ShotPad key="green" kind="green" value={score.green} onChange={(v) => onPatch({ green: v, gir: v === undefined ? undefined : v === 'hit' })} />
      </View>

      <View style={styles.tallies}>
        <Tally label="Penalties" value={score.penalties} onChange={(v) => onPatch({ penalties: v })} />
        <Tally label="Chips" value={score.chips} onChange={(v) => onPatch({ chips: v })} />
        <Tally label="Sand" value={score.sandShots} onChange={(v) => onPatch({ sandShots: v })} />
      </View>
    </>
  );
}

/** Green in regulation worked out from putts, for when the green pad was left alone (the pad says it otherwise). */
export function GirLine({ par, score }: { par: number; score: HoleScore }) {
  const gir = score.green ? undefined : deriveGir(score, par);
  if (gir === undefined) return null;
  return <Text style={styles.gir}>{gir ? 'Green in regulation ✓ (from putts)' : 'Missed green in regulation (from putts)'}</Text>;
}

/** Putts on one track, with a marker that slides to your choice. Tap it again to clear. */
function PuttsTrack({ value, onChange }: { value: number | undefined; onChange: (v: number | undefined) => void }) {
  const options = [0, 1, 2, 3, 4];
  // Anything over four shows on "4+".
  const at = value === undefined ? -1 : Math.min(value, 4);
  const [width, setWidth] = useState(0);
  const slot = width / options.length;
  const x = useSharedValue(0);
  useEffect(() => {
    if (at >= 0) x.value = withSpring(at * slot, SPRING);
  }, [at, slot, x]);
  const marker = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={styles.track}>
      <View style={styles.trackRow} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {at >= 0 && slot ? <Animated.View pointerEvents="none" style={[styles.marker, { width: slot }, marker]} /> : null}
        {options.map((n) => {
          const on = n === at;
          return (
            <Tap key={n} haptic="select" scaleTo={0.92} onPress={() => onChange(on ? undefined : n)} style={styles.slot} accessibilityRole="button" accessibilityLabel={`${n === 4 ? '4 or more' : n} putts`} accessibilityState={{ selected: on }}>
              <Text style={[styles.slotText, on && styles.slotTextOn]}>{n === 4 ? '4+' : n}</Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

/** A count you tap up: each tap adds one, and past five it goes back to none. Hold to clear. */
function Tally({ label, value, onChange }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void }) {
  const on = !!value;
  return (
    <Tap
      haptic="select"
      scaleTo={0.95}
      onPress={() => onChange(value !== undefined && value >= 5 ? undefined : (value ?? 0) + 1)}
      onLongPress={() => onChange(undefined)}
      style={[styles.tally, on && styles.tallyOn]}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? 'none'}`}
      accessibilityHint="Adds one. Hold to clear.">
      <Text style={[styles.tallyText, on && styles.tallyTextOn]} numberOfLines={1}>{label}  {value || '+'}</Text>
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.xl },
  stepKey: { width: 68, height: 62 },
  stepKeyCompact: { width: 58, height: 56 },
  strokes: { ...type.scoreEntry, fontSize: 60, lineHeight: 66, color: colors.ink },
  strokesCompact: { fontSize: 50, lineHeight: 56 },
  caption: { ...type.caption, color: colors.inkMuted },
  fieldLabel: { ...type.label, color: colors.ink },
  optional: { fontFamily: fonts.body, letterSpacing: 0, textTransform: 'none', color: colors.inkMuted, fontSize: 11 },
  track: { backgroundColor: colors.tint, borderRadius: radius.pill, padding: 3 },
  trackRow: { flexDirection: 'row' },
  marker: { position: 'absolute', top: 0, bottom: 0, left: 0, borderRadius: radius.pill, backgroundColor: colors.segment, ...shadow.button },
  slot: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  slotText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.ink },
  slotTextOn: { color: colors.fairway },
  pads: { flexDirection: 'row', justifyContent: 'center', gap: space.md },
  tallies: { flexDirection: 'row', gap: space.sm },
  tally: { flex: 1, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamLight, ...shadow.button },
  tallyOn: { backgroundColor: colors.fairway },
  tallyText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink, fontVariant: ['tabular-nums'] },
  tallyTextOn: { color: colors.cream },
  gir: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
