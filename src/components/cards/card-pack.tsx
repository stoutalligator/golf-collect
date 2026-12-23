/**
 * A sealed trading card pack, drawn in code: a foil wrapper with crimped ends and a tear strip, in the set's colours,
 * with the course's painting in a medallion. Every pack of a course and set looks the same, so nothing gives away
 * what's inside. `part` draws just the tear-off strip or just the body, for the opening.
 */
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { courseHeroKeys, SceneImage } from '@/art/components';
import { CARD_H, CARD_W, Dots, Gradient, ink, Line, useSvgId } from '@/components/cards/art';
import type { CardCourse } from '@/components/course-card';
import { cardSet } from '@/data/config/cards';
import { appName } from '@/lib/legal';
import { shortCourseName } from '@/lib/names';

/** Where the foil tears, on the card grid. */
export const TEAR_Y = 30;

/** `edge` is the colour of the torn foil. */
const LOOK = {
  poster: { dark: '#8f3d20', light: '#d2703f', text: ink.cream, ring: ink.forest, edge: '#f0b48c' },
  winter: { dark: '#1f466b', light: '#8dbbe0', text: ink.white, ring: '#0e2740', edge: '#d8ecfb' },
};

export const packEdge = (setId: string) => LOOK[cardSet(setId)?.design ?? 'poster'].edge;

/** The wrapper's outline: pinked along the top and bottom. */
const OUTLINE = [
  'M0 1.2',
  ...Array.from({ length: 25 }, (_, i) => `L${(i + 1) * 4} ${(i + 1) % 2 ? 0 : 1.2}`),
  ...Array.from({ length: 26 }, (_, i) => `L${(25 - i) * 4} ${(25 - i) % 2 ? CARD_H : CARD_H - 1.8}`),
  'Z',
].join('');

/** The ridges where the foil was pressed shut. */
function Crimp({ y }: { y: number }) {
  return (
    <>
      {Array.from({ length: 42 }, (_, i) => <Rect key={i} x={i * 2.4} y={y} width={1.2} height={8} fill="#fff" fillOpacity={0.25} />)}
      {Array.from({ length: 41 }, (_, i) => <Rect key={`d${i}`} x={i * 2.4 + 1.2} y={y} width={1.2} height={8} fill="#000" fillOpacity={0.18} />)}
    </>
  );
}

/** The medallion, on the card grid. */
const ART = { cx: 50, cy: 73, r: 31 };

export function CardPack({ course, setId, width, part = 'whole' }: { course?: CardCourse; setId: string; width: number; part?: 'whole' | 'strip' | 'body' }) {
  const id = useSvgId();
  const set = cardSet(setId);
  const design = set?.design ?? 'poster';
  const look = LOOK[design];
  const k = width / CARD_W;
  const [from, to] = part === 'strip' ? [0, TEAR_Y] : part === 'body' ? [TEAR_Y, CARD_H] : [0, CARD_H];
  const whole = { position: 'absolute', left: 0, top: -from * k, width, height: CARD_H * k } as const;
  const box = `0 0 ${CARD_W} ${CARD_H}`;

  return (
    <View style={{ width, height: (to - from) * k, overflow: 'hidden' }} accessibilityElementsHidden>
      <View style={whole}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={box}>
          <Defs>
            <LinearGradient id={id} x1="-19.8" y1="42.5" x2="119.8" y2="107.5" gradientUnits="userSpaceOnUse">
              {[look.dark, look.light, look.dark, look.light, look.dark].map((c, i) => <Stop key={i} offset={[0, 0.28, 0.46, 0.66, 1][i]} stopColor={c} />)}
            </LinearGradient>
          </Defs>
          <Path d={OUTLINE} fill={`url(#${id})`} />
        </Svg>

        {course ? (
          <View style={{ position: 'absolute', left: (ART.cx - ART.r) * k, top: (ART.cy - ART.r) * k, width: ART.r * 2 * k, height: ART.r * 2 * k, borderRadius: ART.r * k, overflow: 'hidden' }}>
            <SceneImage artKeys={courseHeroKeys(course)} seed={course.region} style={{ width: '100%', height: '100%' }} />
            {design === 'winter' ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cold]}><Gradient colors={['#5b93cb', '#c3dcf5', '#3a6190']} opacity={0.8} /></View> : null}
          </View>
        ) : null}

        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={box}>
          <Defs>
            <ClipPath id={`${id}c`}><Path d={OUTLINE} /></ClipPath>
            <LinearGradient id={`${id}s`} x1="0" y1="20" x2="100" y2="80" gradientUnits="userSpaceOnUse">
              <Stop offset="0.28" stopColor="#fff" stopOpacity="0" />
              <Stop offset="0.45" stopColor="#fff" stopOpacity="0.22" />
              <Stop offset="0.62" stopColor="#fff" stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Circle cx={ART.cx} cy={ART.cy} r={ART.r + 0.7} fill="none" stroke={look.text} strokeWidth={1.4} />
          <Circle cx={ART.cx} cy={ART.cy} r={ART.r + 2.2} fill="none" stroke={look.ring} strokeWidth={1.6} />

          <Crimp y={2} />
          <Line text={appName().toUpperCase()} y={22} size={8} font="poster" color={look.text} room={84} spacing={0.8} />
          <Path d={`M0 ${TEAR_Y - 0.4}H100`} stroke="#fff" strokeOpacity={0.55} strokeWidth={0.8} strokeDasharray="3 2.5" />

          <Line text={course ? shortCourseName(course.name) : ''} y={118} size={9.6} font="serif" color={look.text} room={90} />
          {course ? <Line text={`${course.city}, ${course.state}`.toUpperCase()} y={126.5} size={3.6} color={look.text} room={84} spacing={0.8} /> : null}
          <Line text={(set?.name ?? setId).toUpperCase()} y={137} size={6} font="poster" color={look.text} room={88} spacing={0.6} />
          <Crimp y={140} />

          {design === 'winter' ? (
            <G clipPath={`url(#${id}c)`}>
              <Dots step={[31, 37]} r={0.8} color="#ffffff" />
              <Dots step={[19, 23]} r={0.4} color="#ffffff" offset={7} />
            </G>
          ) : null}
          <Path d={OUTLINE} fill={`url(#${id}s)`} />
        </Svg>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  cold: { mixBlendMode: 'multiply' },
});
