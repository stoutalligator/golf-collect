/**
 * A big round's badges on one screen (the end-of-round reveal): a grid instead of one moment each. Tap a badge to see
 * what it was. Sits on the always-dark reveal, so it uses the light palette like the rest of it.
 */
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Badge, badgeProps } from '@/components/badge';
import { Animated, popIn, Tap } from '@/components/motion';
import { tierLine, type AchievementState } from '@/domain/achievements';
import { fonts, palettes, radius, space, themed, type } from '@/theme';

const colors = palettes.light;

/** What happened to it this round. */
const news = ({ def, tier, times }: AchievementState) =>
  def.tiers && tier ? 'New tier' : (times ?? 0) > 1 ? `Earned ${times} times` : 'Unlocked';

export function BadgeRecap({ states }: { states: AchievementState[] }) {
  const [picked, setPicked] = useState<string>();
  const open = states.find((s) => s.def.id === picked);

  return (
    <View style={styles.wrap}>
      <Text style={styles.kicker}>Big round</Text>
      <Text style={styles.title}>You earned {states.length} badges</Text>

      {/* A fixed height, so the grid stays put as you tap around. */}
      <View style={styles.detail} accessibilityLiveRegion="polite">
        {open ? (
          <>
            <Text style={styles.name}>{open.def.name}</Text>
            <Text style={styles.news}>{news(open)}</Text>
            <Text style={styles.sub}>{open.def.tiers ? tierLine(open) : open.def.description}</Text>
          </>
        ) : (
          <Text style={styles.sub}>Tap a badge to see what it was</Text>
        )}
      </View>

      <View style={styles.grid}>
        {states.map((s, i) => (
          <Animated.View key={s.def.id} entering={popIn(120 + Math.min(i, 12) * 60, { from: 0.85 })}>
            <Tap
              haptic="select"
              scaleTo={0.92}
              onPress={() => setPicked(s.def.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: picked === s.def.id }}
              accessibilityLabel={`${s.def.name}, ${news(s)}`}
              style={[styles.cell, picked === s.def.id && styles.picked]}>
              <Badge {...badgeProps(s)} size={84} onDark />
            </Tap>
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
  detail: { minHeight: 104, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: space.md, paddingVertical: space.sm },
  name: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 26, color: colors.cream, textAlign: 'center' },
  news: { ...type.label, color: colors.gold },
  sub: { ...type.body, fontSize: 14, color: colors.goldSoft, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm },
  cell: { padding: 4, borderRadius: radius.md, borderWidth: 1.5, borderColor: 'transparent' },
  picked: { borderColor: colors.gold, backgroundColor: 'rgba(179,149,86,0.18)' },
}));
