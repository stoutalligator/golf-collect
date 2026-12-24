import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors } from '@/theme';

/**
 * The faint contour lines behind a page, like a green-reading book. Put it first inside a screen's root View, so
 * everything else draws over it. It doesn't scroll. The lines are fixed (no randomness) and built once.
 *
 * It's scaled by width alone and hung from the top, so two copies always line up, whatever their heights (Home
 * draws a second one behind the status bar).
 */
const W = 370;
/** Tall enough to reach the bottom of any phone once it's scaled to the screen's width. */
const H = 860;
/** Where each set of rings is centred, and how far out it goes. */
const PEAKS = [[320, 90, 190], [20, 450, 170], [310, 760, 190]] as const;

const RINGS = PEAKS.flatMap(([cx, cy, reach]) => {
  const rings: string[] = [];
  for (let r = 14; r < reach; r += 15) {
    let d = '';
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const q = r * (1 + 0.16 * Math.sin(3 * a + cx) + 0.08 * Math.sin(5 * a + r / 40));
      d += `${i ? 'L' : 'M'}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
    }
    rings.push(`${d}Z`);
  }
  return rings;
}).join('');

export function Backdrop({ color }: { color?: string } = {}) {
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]} pointerEvents="none">
      <Svg style={{ width: '100%', aspectRatio: W / H, flexShrink: 0 }} viewBox={`0 0 ${W} ${H}`}>
        <Path d={RINGS} fill="none" stroke={color ?? colors.contour} strokeWidth={0.8} strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
