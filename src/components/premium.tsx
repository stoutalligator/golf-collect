/**
 * Premium UI pieces (docs/plan/premium.md): the mark after Premium players' names, the small Premium tag on gated
 * actions, and `usePremiumGate()`, which runs an action for Premium players and opens the upgrade screen for everyone
 * else. The database enforces the same gates; these just explain them instead of failing.
 */
import { router } from 'expo-router';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { artKeys, getArt } from '@/art';
import { ArtImage } from '@/art/components';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, themed } from '@/theme';

/** What a gate is for: the upgrade screen highlights it. */
export type PremiumFeature = 'side-match' | 'leagues' | 'stats' | 'handicap' | 'framed-scorecard' | 'badges' | 'looks';

/** The gold flower with the tree, after a Premium player's name. */
export function PremiumMark({ size = 17, style }: { size?: number; style?: StyleProp<ViewStyle> }) {
  const src = getArt(artKeys.premiumMark);
  return (
    <View style={[{ width: size, height: size }, style]} accessible accessibilityLabel="Premium">
      {src ? <ArtImage source={src} style={{ width: size, height: size }} /> : <View style={[styles.fallback, { borderRadius: size / 2 }]} />}
    </View>
  );
}

/** The mark after a player's name, when they have Premium (nothing otherwise). */
export function NameMark({ player, size = 17 }: { player: { premium?: boolean } | undefined; size?: number }) {
  return player?.premium ? <PremiumMark size={size} /> : null;
}

/** Small "Premium" pill for gated buttons, chips and cards. */
export function PremiumTag({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.tag, style]}>
      <PremiumMark size={13} />
      <Text style={styles.tagText}>Premium</Text>
    </View>
  );
}

/** `gate(feature, run)`: runs `run` for Premium players; otherwise opens the upgrade screen for that feature. */
export function usePremiumGate() {
  const { premium } = useAppData();
  const gate = (feature: PremiumFeature, run?: () => void) => {
    if (premium) {
      run?.();
      return true;
    }
    router.push(`/premium?feature=${feature}`);
    return false;
  };
  return { premium, gate };
}

const styles = themed(() => StyleSheet.create({
  fallback: { flex: 1, backgroundColor: colors.gold },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.creamLight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.gold },
  tagText: { fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.gold, letterSpacing: 0.2 },
}));
