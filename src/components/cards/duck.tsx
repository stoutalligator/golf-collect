/**
 * The Ducks All Day insert: a die-cut card drawn from layered art (assets/art/inserts/ducks) on a 1184 × 1257 grid.
 * The umbrella carries the course's name, and it and the hat logo take the course's colour (domain/duck.ts). It sits
 * in an ordinary card's box, a little wider than it. Card colours live here (not in the theme): printed art. The 1/1
 * (`one`) is the same duck in solid gold at every course, with its plate.
 */
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type ImageStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, G, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { getArt } from '@/art';
import { ArtImage } from '@/art/components';
import { useSvgId } from '@/components/cards/art';
import { LETTERS } from '@/components/cards/duck-letters';
import * as paths from '@/components/cards/duck-paths';
import { OnePlate } from '@/components/cards/one-plate';
import { duckColour, DUCK_ORIGINAL, umbrellaLines, type DuckColour } from '@/domain/duck';
import { shortCourseName } from '@/lib/names';
import { fonts } from '@/theme';

const W = 1184;
const H = 1257;
/** How much wider than the card's box the cut shape is drawn. */
const SPREAD = 1.12;
/** The waiting card's outline is 1250 wide on the art's grid; this shows it exactly as wide as a card. */
const REST = W / (1250 * SPREAD);

const INK: Record<DuckColour, string> = {
  blue: '#0b3385', red: '#a5101d', orange: '#b54700', green: '#0a5e33', teal: '#006670', purple: '#4d20a3', pink: '#b31561', black: '#20262f',
};

interface DuckCourse { id: string; name: string }

/** The die-cut box, centred in a card's box of `width` × `height`. */
const dieBox = (width: number, height: number): ViewStyle => {
  const w = width * SPREAD;
  const h = (w * H) / W;
  return { position: 'absolute', width: w, height: h, left: (width - w) / 2, top: (height - h) / 2 };
};

/** A box on the art's grid, as percentages. */
const at = (x: number, y: number, w: number, h: number): ImageStyle => ({
  position: 'absolute', left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`,
});

function Art({ name, style }: { name: string; style?: ImageStyle }) {
  const source = getArt(`inserts/ducks/${name}`);
  return source ? <ArtImage source={source} fit="fill" style={style ?? StyleSheet.absoluteFill} /> : null;
}

/** A rainbow that only catches the chrome edge. */
function Edge() {
  const id = useSvgId();
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1184" y2="900" gradientUnits="userSpaceOnUse">
          {['#ff9ecb', '#ffe28a', '#9dffc4', '#8fd6ff', '#ffffff', '#c6a8ff', '#ff9ecb', '#ffe28a', '#8fd6ff'].map((c, i) => <Stop key={i} offset={i / 8} stopColor={c} />)}
        </LinearGradient>
      </Defs>
      <Path d={paths.DUCK_OUT + paths.DUCK_IN} fillRule="evenodd" fill={`url(#${id})`} opacity={0.5} />
    </Svg>
  );
}

/** The umbrella's baseline: lowest at the left, highest right of centre. */
const arch = (x: number, bend: number) => 208 + 0.0011 * bend * (x - 950) ** 2;
const letter = (c: string) => LETTERS[c] ?? LETTERS[c.normalize('NFD')[0]];
/** A word's width in ems. */
const wide = (text: string) => [...text].reduce((sum, c) => sum + (letter(c)?.[0] ?? 0), 0) / 100;

/**
 * One line of letters along the curve. Each is moved and sheared to it, not rotated, so the stems keep one lean.
 * `tails` are the stretches an underline has to stay out of.
 */
function setLine(text: string, centre: number, drop: number, size: number, bend: number) {
  const start = centre - (wide(text) * size) / 2;
  const glyphs: { d: string; transform: string }[] = [];
  const tails: [number, number][] = [];
  let x = start;
  for (const c of text) {
    const glyph = letter(c);
    if (!glyph) continue;
    const [advance, d, tail] = glyph;
    const w = (advance / 100) * size;
    const slope = 0.0022 * bend * (x + w / 2 - 950);
    if (d) {
      const y = arch(x + w / 2, bend) + drop - (slope * w) / 2;
      const s = size / 100;
      glyphs.push({ d, transform: `matrix(${s} ${slope * s} ${-0.13 * s} ${s} ${x} ${y})` });
    }
    if (tail) tails.push([x - 5, x + w + 3]);
    x += w;
  }
  return { glyphs, tails, start, end: x };
}

/** A tapered stroke under the name, from `a` to `b`. */
function swoosh(a: number, b: number): string {
  const top: string[] = [];
  const low: string[] = [];
  const big = Math.min(1, (b - a) / 200);
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const x = a + (b - a) * t;
    const y = arch(x, 1) + 15 + 9 * (2 * t - 1) ** 2 * big;
    const half = (1.2 + 9 * big ** 0.5 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.8 * (0.75 + 0.25 * t)) / 2;
    top.push(`${x.toFixed(1)} ${(y - half).toFixed(1)}`);
    low.unshift(`${x.toFixed(1)} ${(y + half).toFixed(1)}`);
  }
  return `M${top.join('L')}L${low.join('L')}Z`;
}

/** Fits the name to the umbrella: one line with an underline, or two lines. */
function setName(name: string) {
  const lines = umbrellaLines(name);
  if (lines.length === 2) {
    let size = Math.min(70, 246 / wide(lines[1]));
    const upper = Math.min(66, size * 1.15, 172 / wide(lines[0]));
    size = Math.min(size, upper * 1.35);
    const set = [setLine(lines[0], 880, -size * 0.7 - 1, upper, 0.75), setLine(lines[1], 884, 7, size, 1)];
    return { size, glyphs: set.flatMap((l) => l.glyphs), under: '' };
  }
  const initials = /^[A-Z0-9]{2,5}$/.test(lines[0]);
  const size = Math.min(initials ? 92 : 100, 274 / Math.max(wide(lines[0]), 0.1));
  const line = setLine(lines[0], 888, 0, size, 1);
  // The underline runs in the longest stretch clear of any tail.
  const a = Math.max(line.start + 18, 800);
  const b = Math.min(line.end + 4, 1017);
  let from = a;
  let best: [number, number] = [0, 0];
  for (const [left, right] of [...line.tails.filter((t) => t[1] > a && t[0] < b), [b, b]]) {
    if (left - from > best[1] - best[0]) best = [from, left];
    from = Math.max(from, right);
  }
  return { size, glyphs: line.glyphs, under: best[1] - best[0] > 70 ? swoosh(...best) : '' };
}

/** The course on the umbrella, in a script like the original's. */
function Lettering({ name, color, outline = '#ffffff' }: { name: string; color: string; outline?: string }) {
  const { size, glyphs, under } = useMemo(() => setName(name), [name]);
  const unit = size / 100;
  // The outline is given in art units; a glyph's stroke is drawn at its own scale.
  const layer = (paint: string, weight: number, dx = 0, dy = 0) => (
    <G fill={paint} stroke={paint} strokeLinejoin="round" transform={`translate(${dx} ${dy})`}>
      {glyphs.map((g, i) => <Path key={i} d={g.d} transform={g.transform} strokeWidth={weight / unit} />)}
      {under ? <Path d={under} strokeWidth={weight} /> : null}
    </G>
  );
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
      {layer(outline, size * 0.02 + 2.6, 0.9, 1.4)}
      {layer(color, size * 0.02 + 0.8)}
    </Svg>
  );
}

/** The front, filling the die-cut box. `foil` wraps each light-catching layer so it can follow the tilt. */
function Front({ course, detail, foil, one }: { course: DuckCourse; detail: boolean; foil: (side: 0 | 1, child: ReactNode) => ReactNode; one?: boolean }) {
  const colour = duckColour(course.id, course.name);
  return (
    <>
      <Art name={one ? 'gold-scene' : 'scene'} />
      {detail ? (
        <View style={[StyleSheet.absoluteFill, styles.overlay]}>
          {foil(0, <Art name="foil-a" />)}
          {foil(1, <Art name="foil-b" />)}
        </View>
      ) : null}
      <Art name={one ? 'gold-fg' : 'fg'} />
      {one ? <Art name="gold-umb" style={at(620, 60, 544, 248)} /> : colour === 'blue' ? null : <Art name={`umb-${colour}`} style={at(620, 60, 544, 248)} />}
      {course.id === DUCK_ORIGINAL
        ? <Art name={one ? 'gold-franconia' : 'franconia'} style={at(729, 144, 309, 120)} />
        : <Lettering name={course.name} color={one ? '#241600' : INK[colour]} outline={one ? '#fff4c0' : undefined} />}
      <Art name={one ? 'gold-hat' : `hat-${colour}`} style={at(460, 198, 200, 140)} />
      {detail ? <View style={[StyleSheet.absoluteFill, styles.overlay]}>{foil(1, <Edge />)}</View> : null}
      {one ? (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          <OnePlate x={592} y={1183} w={250} h={82} />
        </Svg>
      ) : null}
    </>
  );
}

const Shadow = () => <Art name="shadow" style={{ position: 'absolute', left: '-7.6%', top: '-3.5%', width: '115.2%', height: '114.32%', opacity: 0.55 }} />;

export function DuckFront({ course, width, height, detail, foil, one }: {
  course: DuckCourse; width: number; height: number; detail: boolean; one?: boolean;
  foil: (side: 0 | 1, child: ReactNode) => ReactNode;
}) {
  return (
    <View pointerEvents="none" style={dieBox(width, height)}>
      <Shadow />
      <Front course={course} detail={detail} foil={foil} one={one} />
    </View>
  );
}

/** The back: the same cut, mirrored, with what you pulled. */
export function DuckBack({ course, width, height, date, setName, odds, one }: {
  course: DuckCourse; width: number; height: number; date: string; setName: string; odds: number; one?: boolean;
}) {
  const line = (text: string, y: number, size: number, color: string, font: string = fonts.bodySemibold) => (
    <SvgText x={592} y={y} fontSize={size} fontFamily={font} fill={color} textAnchor="middle">{text}</SvgText>
  );
  const name = shortCourseName(course.name);
  return (
    <View pointerEvents="none" style={dieBox(width, height)}>
      <Art name={one ? 'gold-back' : 'back'} />
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        {line('INSERT', 395, 46, '#e3bd6c')}
        {line('Ducks All Day', 508, 98, '#f8eed8', fonts.displayBold)}
        <Path d="M432 556H712" stroke="#e3bd6c" strokeWidth={3} opacity={0.7} />
        {line(name, 640, Math.min(60, 1150 / Math.max(name.length, 1)), '#f8eed8', fonts.displayBold)}
        {line(date, 708, 45, '#c9d6c8')}
        {line(one ? '1 of 1' : `${odds}% of packs`, 772, one ? 52 : 40, one ? '#ffe998' : '#c9d6c8')}
        {line(setName, 985, 46, '#e3bd6c')}
      </Svg>
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** A moment between the two outlines, as path data. */
function mix(a: number[], b: number[], t: number): string {
  'worklet';
  let d = '';
  for (let i = 0; i < a.length; i += 2) d += `${i ? 'L' : 'M'}${(a[i] + (b[i] - a[i]) * t).toFixed(1)} ${(a[i + 1] + (b[i + 1] - a[i + 1]) * t).toFixed(1)}`;
  return `${d}Z`;
}
const ease = (k: number) => {
  'worklet';
  const c = Math.max(0, Math.min(1, k));
  return c < 0.5 ? 4 * c * c * c : 1 - (2 - 2 * c) ** 3 / 2;
};
/** How far the card still has to turn (degrees), and how far the outline has become the duck (0 to 1). */
const turnAt = (p: number) => {
  'worklet';
  return 180 * (1 - ease(p / 0.7));
};
const cutAt = (p: number) => {
  'worklet';
  return ease((p - 0.06) / 0.94);
};

/** The card under the art while it changes shape: gold edged like the waiting card, then chrome like the duck. */
function Stock({ progress, one }: { progress: SharedValue<number>; one?: boolean }) {
  const outer = useAnimatedProps(() => ({ d: mix(paths.CARD, paths.DUCK, cutAt(progress.value)) }));
  const chrome = useAnimatedProps(() => ({ d: mix(paths.CARD, paths.DUCK, cutAt(progress.value)), opacity: Math.min(1, cutAt(progress.value) * 1.6) }));
  const inner = useAnimatedProps(() => ({ d: mix(paths.CARD_INNER, paths.DUCK_INNER, cutAt(progress.value)) }));
  return (
    <>
      <AnimatedPath animatedProps={outer} fill="#d9b86a" />
      <AnimatedPath animatedProps={chrome} fill={one ? '#e2ad29' : '#d3d4dc'} />
      <AnimatedPath animatedProps={inner} fill="#1F3D2F" />
    </>
  );
}

/** The plain card is taller than the cut shape, so its drawing has room above and below the art's grid. */
const STOCK = { x: -40, y: -320, w: W + 80, h: 1896 };
const STOCK_BOX = `${STOCK.x} ${STOCK.y} ${STOCK.w} ${STOCK.h}`;
const stockStyle = (width: number) => {
  const w = width * SPREAD;
  return { position: 'absolute', left: (STOCK.x / W) * w, top: (STOCK.y / W) * w, width: (STOCK.w / W) * w, height: (STOCK.h / W) * w } as const;
};

/** The face-down bonus card. Every insert waits looking like this, so nothing gives away which one it is. */
function BonusFace({ width, progress }: { width: number; progress: SharedValue<number> }) {
  return (
    <Svg style={stockStyle(width)} viewBox={STOCK_BOX}>
      <Stock progress={progress} />
      <SvgText x={592} y={480} fontSize={52} fontFamily={fonts.bodySemibold} letterSpacing={6} fill="#e9dcbe" textAnchor="middle">BONUS INSERT</SvgText>
      <SvgText x={592} y={800} fontSize={300} fontFamily={fonts.displayBold} fill="#e9dcbe" textAnchor="middle">?</SvgText>
    </Svg>
  );
}

/** That face on its own, in a card's box. */
export function BonusWaiting({ width, height }: { width: number; height: number }) {
  const still = useSharedValue(0);
  return (
    <View style={[dieBox(width, height), { transform: [{ scale: REST }] }]}>
      <BonusFace width={width} progress={still} />
    </View>
  );
}

/**
 * The bonus card in a pack: it waits as an ordinary face-down card (`progress` 0), and as it turns over its edges draw
 * in until the rectangle is the duck (1). The turn is flat, so nothing slices into the layers behind on iPhone.
 */
export function DuckPull({ course, width, height, progress, one }: { course: DuckCourse; width: number; height: number; progress: SharedValue<number>; one?: boolean }) {
  const size = useAnimatedStyle(() => ({ transform: [{ scale: REST + (1 - REST) * cutAt(progress.value) }] }));
  const back = useAnimatedStyle(() => {
    const r = turnAt(progress.value);
    return { opacity: r > 90 ? 1 : 0, transform: [{ scaleX: Math.max(0.01, Math.abs(Math.cos((r * Math.PI) / 180))) }] };
  });
  const front = useAnimatedStyle(() => {
    const r = turnAt(progress.value);
    return { opacity: r > 90 ? 0 : 1, transform: [{ scaleX: Math.max(0.01, Math.abs(Math.cos((r * Math.PI) / 180))) }] };
  });
  const shadow = useAnimatedStyle(() => ({ opacity: cutAt(progress.value) }));
  const box = dieBox(width, height);
  return (
    <Animated.View pointerEvents="none" style={[box, size]}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}>
        <BonusFace width={width} progress={progress} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, front]}>
        <Animated.View style={[StyleSheet.absoluteFill, shadow]}><Shadow /></Animated.View>
        <Svg style={stockStyle(width)} viewBox={STOCK_BOX}><Stock progress={progress} one={one} /></Svg>
        <Front course={course} detail one={one} foil={(side, child) => <View key={side} style={[StyleSheet.absoluteFill, styles.half]}>{child}</View>} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { mixBlendMode: 'overlay' },
  half: { opacity: 0.5 },
});
