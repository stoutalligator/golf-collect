/** Shared pieces of the side game screens: the green contour block, player colours, names and standings. */
import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Avatar } from '@/components/social';
import type { Player } from '@/domain/types';
import { colors, fonts, palettes, radius, themed } from '@/theme';

/** One colour per player, in the game's order. Used for bars and lines, never for text. */
export const seriesColor = (i: number) => [colors.fairway, colors.gold, colors.slate, colors.sage][i % 4];

export const shortName = (p: Pick<Player, 'id' | 'name'>, meId: string) => (p.id === meId ? 'You' : p.name.split(' ')[0]);

export function RingAvatar({ player, size, color }: { player: Player; size: number; color: string }) {
  return (
    <View style={{ borderRadius: size, borderWidth: 2, borderColor: color, padding: 1 }}>
      <Avatar player={player} size={size} />
    </View>
  );
}

/** Overlapping winners or partners. */
export function Faces({ players, size }: { players: Player[]; size: number }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
      {players.map((p, i) => (
        <View key={p.id} style={{ marginLeft: i ? -size * 0.28 : 0 }}>
          <RingAvatar player={p} size={size} color={palettes.light.goldSoft} />
        </View>
      ))}
    </View>
  );
}

const RINGS = [[92, -6], [4, 112]].flatMap(([cx, cy], k) => {
  const rings: string[] = [];
  for (let r = 10; r < 130; r += 9) {
    let d = '';
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const q = r * (1 + 0.14 * Math.sin(3 * a + k * 2) + 0.07 * Math.sin(5 * a + r / 30));
      d += `${i ? 'L' : 'M'}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a) * 0.8).toFixed(1)}`;
    }
    rings.push(`${d}Z`);
  }
  return rings;
}).join('');

/** The green block with contour lines that carries a game's headline. Looks the same in light and dark. */
export function ContourPlate({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.plate, style]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" pointerEvents="none">
        <Path d={RINGS} fill="none" stroke={palettes.light.goldSoft} strokeOpacity={0.12} strokeWidth={0.35} />
      </Svg>
      {children}
    </View>
  );
}

export const plateText = themed(() => StyleSheet.create({
  kicker: { fontFamily: fonts.bodyBold, fontSize: 10.5, letterSpacing: 2.2, color: palettes.light.goldSoft, textAlign: 'center', textTransform: 'uppercase' },
  big: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 40, color: palettes.light.onDark, textAlign: 'center' },
  sub: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: palettes.light.onDarkMuted, textAlign: 'center' },
}));

const styles = themed(() => StyleSheet.create({
  plate: { overflow: 'hidden', alignItems: 'center', gap: 4, borderRadius: radius.xl, paddingVertical: 18, paddingHorizontal: 16, backgroundColor: palettes.light.fairway, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(233,220,190,0.35)' },
}));
