/**
 * Where a shot finished, as a little drawing you tap: a fairway with rough either side, or a green with the four ways
 * round it. Long is above, short below, left and right either side. Tap the spot; tap it again to clear (back to "not
 * entered"). The drawing is art only; the targets are rectangles laid over it.
 */
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';

import { Tap } from '@/components/motion';
import type { MissDirection } from '@/domain/types';
import { colors, fonts, themed, type } from '@/theme';

type Spot = 'hit' | MissDirection;

/** The drawing's own units. */
const W = 150;
const H = 114;

interface Zone {
  spot: Spot;
  label: string;
  /** The tap target, in drawing units. */
  box: [x: number, y: number, w: number, h: number];
  /** The painted shape; the green's middle is an ellipse instead. */
  d?: string;
}

const FAIRWAY: Zone[] = [
  { spot: 'long', label: 'Long', box: [0, 0, W, 26], d: 'M2 26V14Q2 2 14 2H136Q148 2 148 14V26Z' },
  { spot: 'short', label: 'Short', box: [0, 88, W, 26], d: 'M2 88H148V100Q148 112 136 112H14Q2 112 2 100Z' },
  { spot: 'left', label: 'Left', box: [0, 26, 46, 62], d: 'M2 26H52C40 46 40 68 46 88H2Z' },
  { spot: 'right', label: 'Right', box: [104, 26, 46, 62], d: 'M148 26H98C112 46 108 68 104 88H148Z' },
  { spot: 'hit', label: 'Hit', box: [46, 26, 58, 62], d: 'M52 26H98C112 46 108 68 104 88H46C40 68 40 46 52 26Z' },
];

// A ring cut into four even quarters round the middle, so every side is wide enough for its word.
const GREEN: Zone[] = [
  { spot: 'long', label: 'Long', box: [40, 0, 70, 29], d: 'M22.7 18.1A74 55 0 0 1 127.3 18.1L96.2 37.2A30 28 0 0 0 53.8 37.2Z' },
  { spot: 'short', label: 'Short', box: [40, 85, 70, 29], d: 'M127.3 95.9A74 55 0 0 1 22.7 95.9L53.8 76.8A30 28 0 0 0 96.2 76.8Z' },
  { spot: 'left', label: 'Left', box: [0, 24, 46, 66], d: 'M22.7 95.9A74 55 0 0 1 22.7 18.1L53.8 37.2A30 28 0 0 0 53.8 76.8Z' },
  { spot: 'right', label: 'Right', box: [104, 24, 46, 66], d: 'M127.3 18.1A74 55 0 0 1 127.3 95.9L96.2 76.8A30 28 0 0 0 96.2 37.2Z' },
  { spot: 'hit', label: 'GIR', box: [46, 29, 58, 56] },
];

export function ShotPad({ kind, value, onChange }: { kind: 'fairway' | 'green'; value: Spot | undefined; onChange: (v: Spot | undefined) => void }) {
  const zones = kind === 'fairway' ? FAIRWAY : GREEN;
  const title = kind === 'fairway' ? 'Fairway' : 'Green';
  const fill = (z: Zone) => (z.spot === value ? colors.fairway : z.spot === 'hit' ? colors.greenSoft : colors.tint);
  const ink = (z: Zone) => (z.spot === value ? colors.cream : z.spot === 'hit' ? colors.fairwayDeep : colors.inkMuted);
  return (
    <View style={styles.pad}>
      <Text style={styles.title}>{title} <Text style={styles.optional}>optional</Text></Text>
      <View style={styles.art}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} pointerEvents="none">
          {zones.map((z) => (z.d
            ? <Path key={z.spot} d={z.d} fill={fill(z)} stroke={colors.cream} strokeWidth={3} strokeLinejoin="round" />
            : <Ellipse key={z.spot} cx={75} cy={57} rx={30} ry={28} fill={fill(z)} stroke={colors.cream} strokeWidth={3} />))}
        </Svg>
        {zones.map((z) => {
          const [x, y, w, h] = z.box;
          const on = z.spot === value;
          return (
            <Tap
              key={z.spot}
              haptic="select"
              scaleTo={0.9}
              onPress={() => onChange(on ? undefined : z.spot)}
              accessibilityRole="button"
              accessibilityLabel={`${title}: ${z.spot === 'hit' ? (kind === 'green' ? 'green in regulation' : 'hit') : `missed ${z.spot}`}`}
              accessibilityState={{ selected: on }}
              style={[styles.zone, { left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` }]}>
              <Text style={[styles.label, { color: ink(z) }]}>{on && z.spot === 'hit' ? `✓ ${z.label}` : z.label}</Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  pad: { width: '48%', maxWidth: 160, gap: 6 },
  title: { ...type.label, color: colors.ink },
  optional: { fontFamily: fonts.body, letterSpacing: 0, textTransform: 'none', color: colors.inkMuted, fontSize: 11 },
  art: { width: '100%', aspectRatio: W / H },
  zone: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.bodySemibold, fontSize: 12 },
}));
