/**
 * Several rewards from one round on one screen (the end-of-round reveal): a centred grid, with bigger tiles the fewer
 * there are. A few say what earned them underneath; more than that are tapped to see it up close. Sits on the
 * always-dark reveal, so it uses the light palette like the rest of it.
 */
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Animated, popIn, Tap } from '@/components/motion';
import { fonts, palettes, space, themed, type } from '@/theme';

const colors = palettes.light;

export interface GridReward {
  key: string;
  label: string;
  /** What earned it, written underneath when there's room. */
  reason?: string;
  /** Draw it at this size. */
  art: (size: number) => ReactNode;
}

/** Up to this many, each one with a reason shows it, and there's nothing to tap. */
const SPELLED_OUT = 4;

const tileSize = (count: number) => (count <= 2 ? 140 : count <= 4 ? 128 : count <= 9 ? 92 : 74);

export function RewardGrid({ kicker, title, rewards, onPick }: { kicker: string; title: string; rewards: GridReward[]; onPick: (key: string) => void }) {
  const size = tileSize(rewards.length);
  const spelled = rewards.length <= SPELLED_OUT && rewards.every((r) => r.reason);
  return (
    <View style={styles.wrap}>
      <Text style={styles.kicker}>{kicker}</Text>
      <Text style={styles.title}>{title}</Text>
      {spelled ? null : <Text style={styles.sub}>Tap one to see what it was for</Text>}
      <View style={styles.grid}>
        {rewards.map((r, i) => (
          <Animated.View key={r.key} entering={popIn(120 + Math.min(i, 12) * 60, { from: 0.85 })}>
            {spelled ? (
              <View accessible accessibilityLabel={`${r.label}, ${r.reason}`} style={[styles.cell, { width: size + space.md }]}>
                {r.art(size)}
                <Text style={styles.name}>{r.label}</Text>
                <Text style={styles.reason}>{r.reason}</Text>
              </View>
            ) : (
              <Tap haptic="select" scaleTo={0.92} onPress={() => onPick(r.key)} accessibilityRole="button" accessibilityLabel={r.label} style={[styles.cell, { width: size + space.md }]}>
                <View pointerEvents="none">{r.art(size)}</View>
                <Text style={styles.label} numberOfLines={2}>{r.label}</Text>
              </Tap>
            )}
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { alignSelf: 'stretch', alignItems: 'center', gap: space.sm },
  kicker: { ...type.label, color: colors.gold },
  title: { fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: colors.cream, textAlign: 'center' },
  sub: { ...type.body, fontSize: 14, color: colors.goldSoft, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: space.sm, rowGap: space.lg, marginTop: space.lg },
  cell: { alignItems: 'center', gap: 6 },
  name: { fontFamily: fonts.display, fontSize: 17, lineHeight: 22, color: colors.cream, textAlign: 'center' },
  reason: { ...type.caption, fontSize: 12, lineHeight: 16, color: colors.goldSoft, textAlign: 'center' },
  label: { fontFamily: fonts.bodySemibold, fontSize: 12, lineHeight: 16, color: colors.cream, textAlign: 'center' },
}));
