/**
 * The Course Blueprint insert: the course's hole map drawn as a plan on blueprint stock (only courses with a map give
 * one). Drawn in code on a 1000 × 1500 grid from domain/blueprint.ts, with the textures and the engraving in
 * assets/art/inserts/blueprint. The 1/1 (`one`) has a prism pressed into the stock that lights as it tilts, and a
 * small "1/1" printed under the year. Card colours live here (not in the theme): printed art.
 */
import { useMemo } from 'react';
import { StyleSheet, View, type ImageStyle } from 'react-native';
import Animated, { useAnimatedStyle, useDerivedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Line as SvgLine, LinearGradient, Path, Pattern, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { getArt } from '@/art';
import { ArtImage, Mark } from '@/art/components';
import { CARD_H, CARD_RADIUS, CARD_W, GlareSpot, useSvgId } from '@/components/cards/art';
import { BonusWaiting } from '@/components/cards/duck';
import { useHoleMap } from '@/data/hole-maps';
import { blueprint, type Blueprint } from '@/domain/blueprint';
import type { CourseHoleMap } from '@/domain/holeMap';
import { shortCourseName } from '@/lib/names';
import { useCourse } from '@/state/app-data';
import { fonts } from '@/theme';

const WHITE = '#f4f8ff';
const PAPER = '#0f3d8c';
const DEEP = '#08245c';

interface BlueprintCourse { id: string; name: string; city: string; state: string; region: string }

/** Plans already worked out: laying one out walks the whole map. */
const plans = new Map<string, Blueprint | null>();
function planFor(map: CourseHoleMap): Blueprint | null {
  const have = plans.get(map.courseId);
  if (have !== undefined) return have;
  const made = blueprint(map);
  if (plans.size >= 60) plans.delete(plans.keys().next().value!);
  plans.set(map.courseId, made);
  return made;
}

/** One line of lettering, shrunk to fit `room`. */
function Text({ children, x, y, size, room, spacing = 0, anchor = 'start', font = fonts.bodyBold, em = 0.66, lean }: {
  children: string; x: number; y: number; size: number; room?: number; spacing?: number; anchor?: 'start' | 'middle' | 'end';
  font?: string; em?: number; lean?: boolean;
}) {
  const fitted = room ? Math.min(size, (room - spacing * children.length) / (Math.max(children.length, 1) * em)) : size;
  const text = (
    <SvgText x={lean ? 0 : x} y={lean ? 0 : y} fontSize={fitted} fontFamily={font} letterSpacing={spacing} textAnchor={anchor} fill={WHITE}>{children}</SvgText>
  );
  return lean ? <G transform={`translate(${x} ${y}) skewX(-10)`}>{text}</G> : text;
}

const Rule = ({ d, w = 3 }: { d: string; w?: number }) => <Path d={d} stroke={WHITE} strokeWidth={w} fill="none" />;

/** The blue stock, its drafting grid and the double frame. */
function Stock({ id, detail }: { id: string; detail: boolean }) {
  const grid = useMemo(() => {
    let d = '';
    for (let x = 20; x < 1000; x += 20) d += `M${x} 0V1500`;
    for (let y = 20; y < 1500; y += 20) d += `M0 ${y}H1000`;
    return d;
  }, []);
  return (
    <>
      <Defs>
        <RadialGradient id={`${id}bg`} cx="500" cy="600" rx="800" ry="1200" gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={PAPER} />
          <Stop offset="1" stopColor={DEEP} />
        </RadialGradient>
      </Defs>
      <Rect width="1000" height="1500" fill={`url(#${id}bg)`} />
      {detail ? <Path d={grid} stroke={WHITE} strokeWidth={0.9} opacity={0.14} /> : null}
      <Rect x={22} y={22} width={956} height={1456} rx={30} fill="none" stroke={WHITE} strokeWidth={3.5} />
      <Rect x={34} y={34} width={932} height={1432} rx={20} fill="none" stroke={WHITE} strokeWidth={1.5} />
    </>
  );
}

function Plan({ plan, id, detail }: { plan: Blueprint; id: string; detail: boolean }) {
  const corridor = (width: number, colour: string) => <Path d={plan.lines} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />;
  return (
    <>
      <Defs>
        <Pattern id={`${id}h`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <SvgLine x1="1" y1="0" x2="1" y2="7" stroke={WHITE} strokeWidth={1.8} opacity={0.65} />
        </Pattern>
      </Defs>
      {detail ? <Path d={plan.trees} fill={PAPER} stroke={WHITE} strokeWidth={1.3} /> : null}
      {corridor(plan.corridor + (detail ? 5 : 12), WHITE)}
      {corridor(plan.corridor, PAPER)}
      {plan.water ? <Path d={plan.water} fill="#3f6fc4" stroke={WHITE} strokeWidth={2} /> : null}
      {plan.fairways ? <Path d={plan.fairways} fill={detail ? `url(#${id}h)` : '#7ea2dd'} stroke={WHITE} strokeWidth={1.8} strokeLinejoin="round" /> : null}
      {detail && plan.tees ? <Path d={plan.tees} fill={WHITE} opacity={0.85} /> : null}
      {plan.greens ? <Path d={plan.greens} fill={PAPER} stroke={WHITE} strokeWidth={2.4} /> : null}
      {detail && plan.bunkers ? <Path d={plan.bunkers} fill={WHITE} opacity={0.9} /> : null}
      {plan.pins.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={2.8} fill={WHITE} />)}
      {detail ? <Path d={plan.lines} fill="none" stroke={WHITE} strokeWidth={1.3} strokeDasharray="3 6" /> : null}
      {detail ? plan.numbers.map(({ n, at }) => (
        <G key={n}>
          <Circle cx={at[0]} cy={at[1]} r={19} fill={PAPER} stroke={WHITE} strokeWidth={3} />
          <SvgText x={at[0]} y={at[1] + 7} fontFamily={fonts.displayBold} fontSize={20} fill={WHITE} textAnchor="middle">{String(n)}</SvgText>
        </G>
      )) : null}
      <G transform="translate(905 232)">
        <Circle r={30} fill="none" stroke={WHITE} strokeWidth={2} />
        <G transform={`rotate(${-plan.turned})`}>
          <Path d="M0 -26L8 8L0 2L-8 8Z" fill={WHITE} />
          <SvgText y={24} fontFamily={fonts.bodyBold} fontSize={17} fill={WHITE} textAnchor="middle">N</SvgText>
        </G>
      </G>
    </>
  );
}

/** Everything printed on the card, apart from the app's mark and the engraving (images, laid over it). */
function Drawing({ course, detail, one }: { course: BlueprintCourse; detail: boolean; one?: boolean }) {
  const id = useSvgId();
  const { course: full } = useCourse(course.id);
  const { map, failed } = useHoleMap(course.id);
  const plan = map ? planFor(map) : null;
  const tee = full ? [...full.tees].filter((t) => t.yardages?.length).sort((a, b) => b.totalYards - a.totalYards)[0] : undefined;
  const par = full?.holes.reduce((a, h) => a + h.par, 0);
  const name = shortCourseName(course.name);
  const kind = course.name.slice(name.length).trim();
  const footer = [`${course.city}, ${course.state}`, full?.yearOpened ? `Est. ${full.yearOpened}` : '', full?.architect ?? ''].filter(Boolean).join('  ·  ').toUpperCase();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 1000 1500">
      <Stock id={id} detail={detail} />
      <Rule d="M248 34L200 168" />
      <Rule d="M34 168H966M268 142H940" />
      <Text x={595} y={118} size={66} room={680} spacing={4} anchor="middle" em={0.64} lean>COURSE BLUEPRINTS</Text>
      {plan ? <Plan plan={plan} id={id} detail={detail} /> : (
        <Text x={500} y={600} size={34} anchor="middle" spacing={4}>{failed ? 'MAP LOADS WHEN ONLINE' : ''}</Text>
      )}
      <Rule d="M34 1010H966M34 1196H966" />
      <Rule d="M575 1032V1170" />
      <Text x={70} y={1080} size={56} room={470} em={0.46} font={fonts.displayItalic}>{name}</Text>
      {kind ? <Text x={70} y={1142} size={42} room={470} em={0.46} font={fonts.displayItalic}>{kind}</Text> : null}
      <Text x={605} y={1055} size={25} room={335} spacing={4} em={0.7}>COURSE OVERVIEW</Text>
      <Rule d="M605 1072H940" w={2} />
      {full ? <Text x={605} y={1115} size={27} room={335} spacing={1} em={0.57}>{`HOLES: ${full.holes.length}     PAR: ${par}`}</Text> : null}
      {tee ? <Text x={605} y={1156} size={27} room={335} spacing={1} em={0.57}>{`LENGTH: ${tee.totalYards.toLocaleString('en-US')} YDS (${tee.name.toUpperCase()})`}</Text> : null}
      <Text x={500} y={1240} size={25} room={880} spacing={3} anchor="middle">{footer}</Text>
      {one ? (
        <G transform="translate(500 1278) scale(0.38)">
          <Path d="M-58 -22L-40 -40V40M14 -48L-16 48M34 -22L52 -40V40" fill="none" stroke={WHITE} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        </G>
      ) : null}
    </Svg>
  );
}

const pct = (x: number, y: number, w: number, h: number): ImageStyle => ({
  position: 'absolute', left: `${x / 10}%`, top: `${y / 15}%`, width: `${w / 10}%`, height: `${h / 15}%`,
});

function Art({ name, style = StyleSheet.absoluteFill as ImageStyle }: { name: string; style?: ImageStyle }) {
  const source = getArt(`inserts/blueprint/${name}`);
  return source ? <ArtImage source={source} fit="fill" style={style} /> : null;
}

interface Light { px: SharedValue<number>; py: SharedValue<number> }

// Each style reads the tilt itself: the animation library doesn't look inside a helper for shared values.
function facetLevel(index: number, px: number, py: number) {
  'worklet';
  const a = ((px - 0.5) * 2.3 + (py - 0.5) * 1.4) * 3.4 + index * 2.094;
  return 0.08 + 0.82 * ((Math.cos(a) + 1) / 2) ** 2;
}

function Facet({ index, px, py }: Light & { index: number }) {
  const style = useAnimatedStyle(() => ({ opacity: facetLevel(index, px.value, py.value) }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.soft, style]}><Art name={`crystal${index + 1}`} /></Animated.View>
  );
}

function Cracks({ px, py }: Light) {
  const style = useAnimatedStyle(() => ({ opacity: 0.25 + 0.4 * Math.sin((px.value - 0.5) * 6.2 + (py.value - 0.5) * 4.6) ** 2 }));
  return <Animated.View style={[StyleSheet.absoluteFill, styles.soft, style]}><Art name="cracks" /></Animated.View>;
}

const RAINBOW = ['#ff6ad5', '#ffd76a', '#7dffb2', '#62d8ff', '#a98bff', '#ff6ad5', '#ffd76a', '#7dffb2', '#62d8ff'];

/** A wash of colour that slides across with the tilt. It is twice the card, so it may move a quarter of itself at most before its edge shows. */
function Rainbow({ px, py }: Light) {
  const id = useSvgId();
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${(0.5 - px.value) * 48}%` }, { translateY: `${(0.5 - py.value) * 48}%` }] }));
  return (
    <Animated.View style={[styles.wide, styles.soft, style]}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="100" y2="50" gradientUnits="userSpaceOnUse">
            {RAINBOW.map((c, i) => <Stop key={i} offset={i / (RAINBOW.length - 1)} stopColor={c} />)}
          </LinearGradient>
        </Defs>
        <Rect width="100" height="100" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

function Glare({ px, py, strong }: Light & { strong?: boolean }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: `${(0.5 - px.value) * 80}%` }, { translateY: `${(0.5 - py.value) * 70}%` }] }));
  return (
    <Animated.View style={[styles.wide, styles.soft, { opacity: strong ? 0.85 : 0.4 }, style]}><GlareSpot /></Animated.View>
  );
}

export function BlueprintFront({ course, width, height, detail, px, py, one }: Light & {
  course: BlueprintCourse; width: number; height: number; detail: boolean; one?: boolean;
}) {
  return (
    <View pointerEvents="none" style={[styles.card, { width, height, borderRadius: (CARD_RADIUS / CARD_W) * width }]}>
      <Drawing course={course} detail={detail} one={one} />
      <View style={pct(62, 52, 150, 100)}><Mark size={width * 0.15} onDark /></View>
      <Art name={`engraving-${course.region}`} style={pct(46, 1252, 908, 210)} />
      {detail ? <View style={[StyleSheet.absoluteFill, styles.overlay]}><Art name="paper" /></View> : null}
      {one ? (
        <>
          <View style={[StyleSheet.absoluteFill, styles.soft, styles.relief]}><Art name="relief" /></View>
          <Cracks px={px} py={py} />
          {[0, 1, 2].map((i) => <Facet key={i} index={i} px={px} py={py} />)}
          {detail ? <Rainbow px={px} py={py} /> : null}
        </>
      ) : null}
      {detail ? <Glare px={px} py={py} strong={one} /> : null}
    </View>
  );
}

/** The back: the same stock, with when it was pulled and how rare it is. */
export function BlueprintBack({ course, width, height, date, setName, odds, one }: {
  course: BlueprintCourse; width: number; height: number; date: string; setName: string; odds: number; one?: boolean;
}) {
  const id = useSvgId();
  const facts: [string, string][] = [['PULLED', date], [one ? 'EDITION' : 'ODDS', one ? '1 of 1' : `${odds}% of packs`]];
  return (
    <View pointerEvents="none" style={[styles.card, { width, height, borderRadius: (CARD_RADIUS / CARD_W) * width }]}>
      <Svg width="100%" height="100%" viewBox="0 0 1000 1500">
        <Stock id={id} detail />
        <Text x={500} y={220} size={40} spacing={10} anchor="middle">COURSE BLUEPRINT</Text>
        <Rule d="M180 260H820" />
        <Text x={500} y={520} size={100} room={820} em={0.46} anchor="middle" font={fonts.displayItalic}>{shortCourseName(course.name)}</Text>
        <Text x={500} y={600} size={34} room={820} spacing={4} anchor="middle">{`${course.city}, ${course.state}`.toUpperCase()}</Text>
        {facts.map(([label, value], i) => (
          <G key={label}>
            <Rect x={180} y={800 + i * 210} width={640} height={170} rx={14} fill="none" stroke={WHITE} strokeWidth={2.5} />
            <Text x={500} y={858 + i * 210} size={30} spacing={6} anchor="middle">{label}</Text>
            <Text x={500} y={935 + i * 210} size={60} room={580} em={0.55} anchor="middle" font={fonts.displayBold}>{value}</Text>
          </G>
        ))}
        <Text x={500} y={1360} size={30} room={820} spacing={5} anchor="middle">{setName.toUpperCase()}</Text>
      </Svg>
    </View>
  );
}

const ease = (k: number) => {
  'worklet';
  const c = Math.max(0, Math.min(1, k));
  return c < 0.5 ? 4 * c * c * c : 1 - (2 - 2 * c) ** 3 / 2;
};

/** The bonus card in a pack (`progress` 0 to 1, linear): turns over, then the light runs across it once. */
export function BlueprintPull({ course, width, height, progress, one }: {
  course: BlueprintCourse; width: number; height: number; progress: SharedValue<number>; one?: boolean;
}) {
  // Level again once the pull is done, compared on the progress itself so rounding can't leave it part way.
  const px = useDerivedValue(() => {
    const p = progress.value;
    return p > 0.45 && p < 1 ? 0.5 + 0.45 * Math.sin(((p - 0.45) / 0.55) * Math.PI * 2) : 0.5;
  });
  const py = useDerivedValue(() => {
    const p = progress.value;
    return p > 0.45 && p < 1 ? 0.5 - 0.3 * Math.sin(((p - 0.45) / 0.55) * Math.PI) : 0.5;
  });
  const back = useAnimatedStyle(() => {
    const deg = 180 * (1 - ease(progress.value / 0.45));
    return { opacity: deg > 90 ? 1 : 0, transform: [{ scaleX: Math.max(0.01, Math.abs(Math.cos((deg * Math.PI) / 180))) }] };
  });
  const front = useAnimatedStyle(() => {
    const deg = 180 * (1 - ease(progress.value / 0.45));
    return { opacity: deg > 90 ? 0 : 1, transform: [{ scaleX: Math.max(0.01, Math.abs(Math.cos((deg * Math.PI) / 180))) }] };
  });
  return (
    <View pointerEvents="none" style={{ width, height: (CARD_H / CARD_W) * width }}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}><BonusWaiting width={width} height={height} /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <BlueprintFront course={course} width={width} height={height} detail px={px} py={py} one={one} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', backgroundColor: DEEP },
  overlay: { mixBlendMode: 'overlay' },
  soft: { mixBlendMode: 'soft-light' },
  relief: { opacity: 0.85 },
  wide: { position: 'absolute', left: '-50%', top: '-50%', width: '200%', height: '200%' },
});
