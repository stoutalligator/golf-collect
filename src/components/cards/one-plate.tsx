/** The "1/1" plate a one-of-one insert carries, drawn inside an insert's own Svg grid. Printed art, not theme colour. */
import { Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';

import { useSvgId } from '@/components/cards/art';
import { SIGN_STROKE, signSpan } from '@/domain/sign-lettering';

const INK = '#0f2a1b';
const LETTERS = signSpan('1/1', 0, 0, 58, 130);

/** Centred on (x, y), `w` × `h` grid units. */
export function OnePlate({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const id = useSvgId();
  const tip = h / 3;
  const hex = `M${x - w / 2} ${y}L${x - w / 2 + tip} ${y - h / 2}H${x + w / 2 - tip}L${x + w / 2} ${y}L${x + w / 2 - tip} ${y + h / 2}H${x - w / 2 + tip}Z`;
  return (
    <>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          {['#fff3b0', '#e2ad29', '#fff0a6', '#c8921a', '#ffe27a'].map((c, i) => <Stop key={c} offset={i / 4} stopColor={c} />)}
        </LinearGradient>
      </Defs>
      <Path d={hex} fill="#000000" opacity={0.45} transform="translate(0 5)" />
      <Path d={hex} fill={`url(#${id})`} stroke="#5a3c06" strokeWidth={4} />
      <G transform={`translate(${x} ${y}) scale(${h / 84})`}>
        {LETTERS.map((g, i) => (
          <G key={i} transform={g.transform}>
            {g.s ? <Path d={g.s} fill="none" stroke={INK} strokeWidth={SIGN_STROKE} /> : null}
            {g.f ? <Path d={g.f} fill={INK} /> : null}
          </G>
        ))}
      </G>
    </>
  );
}
