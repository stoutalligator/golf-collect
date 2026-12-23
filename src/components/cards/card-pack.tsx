/**
 * A sealed trading card pack, drawn in code. Every pack of a set looks the same, so nothing gives away what's inside.
 * `part` draws just the tear-off strip or just the body, for the opening.
 */
import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { CARD_H, CARD_W, ink, Line, useSvgId } from '@/components/cards/art';
import type { CardCourse } from '@/components/course-card';
import { cardSet } from '@/data/config/cards';
import { shortCourseName } from '@/lib/names';

/** Where the foil tears, on the card grid. */
export const TEAR_Y = 25;

const LOOK = {
  poster: { dark: '#8f3d20', light: '#d2703f', text: ink.cream },
  winter: { dark: '#2c5379', light: '#a9d0ee', text: ink.white },
};
const TREE = 'm17 14 3 3.3a1 1 0 0 1-.7 1.700H4.700a1 1 0 0 1-.7-1.700L7 14h-.3a1 1 0 0 1-.7-1.700L9 9h-.2A1 1 0 0 1 8 7.300L12 3l4 4.300a1 1 0 0 1-.8 1.700H15l3 3.300a1 1 0 0 1-.7 1.700H17ZM12 22v-3';

export function CardPack({ course, setId, width, part = 'whole' }: { course?: CardCourse; setId: string; width: number; part?: 'whole' | 'strip' | 'body' }) {
  const id = useSvgId();
  const set = cardSet(setId);
  const look = LOOK[set?.design ?? 'poster'];
  const k = width / CARD_W;
  const [from, to] = part === 'strip' ? [0, TEAR_Y] : part === 'body' ? [TEAR_Y, CARD_H] : [0, CARD_H];
  return (
    <View style={{ width, height: (to - from) * k }} accessibilityElementsHidden>
      <Svg width={width} height={(to - from) * k} viewBox={`0 ${from} ${CARD_W} ${to - from}`}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0.6">
            {[look.dark, look.light, look.dark, look.light, look.dark].map((c, i) => <Stop key={i} offset={i / 4} stopColor={c} />)}
          </LinearGradient>
        </Defs>
        <Rect width={CARD_W} height={CARD_H} rx={4} fill={`url(#${id})`} />
        <Path d={`M0 ${TEAR_Y}H100`} stroke="#ffffff99" strokeWidth={1} strokeDasharray="3 2.500" />
        <Path d={TREE} transform="translate(32 40) scale(1.5)" fill="none" stroke={look.text} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" />
        <Line text={course ? shortCourseName(course.name) : ''} y={96} size={10} font="serif" color={look.text} room={88} />
        {course ? <Line text={`${course.city}, ${course.state}`.toUpperCase()} y={106} size={3.6} color={look.text} room={84} spacing={0.5} /> : null}
        <Line text={(set?.name ?? setId).toUpperCase()} y={132} size={4.4} color={look.text} room={84} spacing={0.8} />
      </Svg>
    </View>
  );
}
