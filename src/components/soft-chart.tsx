import Svg, { Rect } from 'react-native-svg';

import { colors } from '@/theme';

const W = 300;
const H = 76;
const HALO = [12, 10, 8, 6, 4, 2, 0, -2, -4];

/**
 * The shape of your own numbers, out of focus: a locked chart. Drawn soft (layers of faint bars) because iPhone views
 * can't be blurred without another native module.
 */
export function SoftChart({ values }: { values: number[] }) {
  const shown = values.slice(-7);
  const bars = shown.length >= 3 ? shown : [5, 7, 4, 9, 6, 8, 5];
  const low = Math.min(...bars);
  const span = Math.max(...bars) - low || 1;
  const step = W / bars.length;
  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      {bars.map((v, i) => {
        const h = 24 + ((v - low) / span) * 36;
        return HALO.map((spread) => (
          <Rect key={`${i}-${spread}`} x={i * step + 7 - spread} y={H - h - spread} width={step - 14 + spread * 2} height={h + spread * 2} rx={8 + Math.max(0, spread)} fill={colors.fairway} opacity={0.045} />
        ));
      })}
    </Svg>
  );
}
