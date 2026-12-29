/** A golf ball for counting toward a set award: dimpled once it's earned, a dashed ring until then. */
import Svg, { Circle, ClipPath, Defs, G, RadialGradient, Stop } from 'react-native-svg';

import { useSvgId } from '@/components/cards/art';
import { colors, palettes } from '@/theme';

/** The ball is printed art, the same in light and dark mode. */
const DIMPLES = Array.from({ length: 7 }, (_, row) => Array.from({ length: 6 }, (_, i) => ({ x: 3 + i * 6 + (row % 2) * 3, y: 5 + row * 5 }))).flat();

export function GolfBall({ filled, size = 30 }: { filled: boolean; size?: number }) {
  const id = useSvgId();
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40">
      {filled ? (
        <>
          <Defs>
            <RadialGradient id={id} cx="15" cy="13" r="30" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor="#ffffff" />
              <Stop offset="0.7" stopColor="#eef0ea" />
              <Stop offset="1" stopColor="#b9beb4" />
            </RadialGradient>
            <ClipPath id={`${id}c`}><Circle cx={20} cy={20} r={19} /></ClipPath>
          </Defs>
          <Circle cx={20} cy={20} r={19} fill={`url(#${id})`} />
          <G clipPath={`url(#${id}c)`}>
            {DIMPLES.map((d) => <Circle key={`${d.x}-${d.y}`} cx={d.x} cy={d.y} r={1.9} fill="#c9cdc4" />)}
          </G>
          <Circle cx={20} cy={20} r={19} fill="none" stroke={palettes.light.fairway} strokeOpacity={0.45} strokeWidth={1.4} />
        </>
      ) : (
        <Circle cx={20} cy={20} r={18} fill="none" stroke={colors.inkMuted} strokeOpacity={0.5} strokeWidth={1.6} strokeDasharray="4 3.5" />
      )}
    </Svg>
  );
}
