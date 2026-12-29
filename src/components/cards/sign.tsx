/**
 * The Signage Series insert: a street sign bolted to a card, naming the road the course is on. It's a horizontal card,
 * drawn on a 1755 × 1170 grid (an ordinary card on its side): upright it reads sideways, and once pulled from a pack it
 * turns to be read. Layers are in assets/art/inserts/signage, the lettering in domain/sign-lettering.ts, the colour by
 * course in domain/sign.ts. Card colours live here (not in the theme): printed art. The 1/1 (`one`) keeps the course's
 * colour, with its white trim, lettering and hardware in gold, and its plate.
 */
import { useMemo, type ReactNode } from 'react';
import { StyleSheet, View, type ImageStyle, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { getArt } from '@/art';
import { ArtImage } from '@/art/components';
import { useSvgId } from '@/components/cards/art';
import { BonusWaiting } from '@/components/cards/duck';
import { OnePlate } from '@/components/cards/one-plate';
import { signColour, signStreet, type SignColour } from '@/domain/sign';
import { SIGN_STROKE, signCaps, signName, signSpan, signText, type Ink } from '@/domain/sign-lettering';
import { shortCourseName } from '@/lib/names';

const W = 1755;
const H = 1170;
/** The sign's own band across the middle. */
const MID_H = 896;
const MID_Y = (H - MID_H) / 2;
const WHITE = '#fbfcf8';
const GOLD = '#ffe998';

interface SignCourse { id: string; name: string; street?: string }

const pct = (x: number, y: number, w: number, h: number): ImageStyle => ({
  position: 'absolute', left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%`,
});
const PLATE = pct(14, MID_Y + 137, 1728, 626);

function Art({ name, style }: { name: string; style: ImageStyle }) {
  const source = getArt(`inserts/signage/${name}`);
  return source ? <ArtImage source={source} fit="fill" style={style} /> : null;
}

function Letters({ ink, color }: { ink: Ink[]; color: string }) {
  return (
    <>
      {ink.map((g, i) => (
        <G key={i} transform={g.transform}>
          {g.s ? <Path d={g.s} fill="none" stroke={color} strokeWidth={SIGN_STROKE} /> : null}
          {g.f ? <Path d={g.f} fill={color} /> : null}
        </G>
      ))}
    </>
  );
}

/** Lettering with the slight drop it throws on the sheeting. */
function Raised({ ink, dx = 1.5, dy = 4, color = WHITE }: { ink: Ink[]; dx?: number; dy?: number; color?: string }) {
  return (
    <>
      <G transform={`translate(${dx} ${dy})`} opacity={0.5}><Letters ink={ink} color="#000000" /></G>
      <Letters ink={ink} color={color} />
    </>
  );
}

const HEAD = [...signSpan('Signage', 420, 86, 55, 338), ...signSpan('Series', 420, 156, 32, 160)];

/** The backing and four corner pieces, with the app's mark and the series name. */
function Backing({ tone, one }: { tone: SignColour; one?: boolean }) {
  return (
    <>
      <Art name="leather" style={pct(0, -3, W, 1176)} />
      <Art name={`corner-t-${tone}`} style={pct(0, 0, 640, 430)} />
      <Art name={`corner-t-${tone}`} style={{ ...pct(W - 640, 0, 640, 430), transform: [{ scaleX: -1 }] }} />
      <Art name={`corner-b-${tone}`} style={pct(0, H - 430, 640, 430)} />
      <Art name={`corner-b-${tone}`} style={{ ...pct(W - 640, H - 430, 640, 430), transform: [{ scaleX: -1 }] }} />
      <Art name={one ? 'gold-mark' : 'mark'} style={pct(68, 46, 279, 176)} />
      <Svg style={pct(W - 640, 0, 640, 430)} viewBox="0 0 640 430">
        <Raised ink={HEAD} dx={0} dy={3} color={one ? GOLD : WHITE} />
        <Path d="M251 152.5h77v7h-77zM512 152.5h77v7h-77z" fill={one ? GOLD : WHITE} />
      </Svg>
    </>
  );
}

function Screw({ x, y, index, drive, one }: { x: number; y: number; index: number; drive?: SharedValue<number>; one?: boolean }) {
  // In a pack the screws spin in one after the other; anywhere else they're in.
  const style = useAnimatedStyle(() => {
    const k = drive ? Math.max(0, Math.min(1, (drive.value - 0.61 - index * 0.07) / 0.11)) : 1;
    const out = 1 - (1 - k) ** 3;
    return { opacity: Math.min(1, k * 4), transform: [{ scale: 1 + 1.3 * (1 - out) }, { rotate: `${-540 * (1 - k)}deg` }] };
  });
  return (
    <Animated.View style={[pct(x - 42.5, MID_Y + y - 39.5, 85, 85) as ViewStyle, style]}>
      <Art name={one ? 'gold-screw' : 'screw'} style={StyleSheet.absoluteFill as ImageStyle} />
    </Animated.View>
  );
}

function Radial({ stops }: { stops: [number, string, number][] }) {
  const id = useSvgId();
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={id} cx="50" cy="50" r="50" gradientUnits="userSpaceOnUse">
          {stops.map(([at, color, opacity]) => <Stop key={at} offset={at} stopColor={color} stopOpacity={opacity} />)}
        </RadialGradient>
      </Defs>
      <Rect width="100" height="100" fill={`url(#${id})`} />
    </Svg>
  );
}

export interface SignLight {
  /** The card's tilt, 0 to 1 each way (0.5 is flat). */
  px?: SharedValue<number>;
  py?: SharedValue<number>;
  /** The pull from a pack, 0 to 1: drives the screws in, then sweeps headlights across. */
  pull?: SharedValue<number>;
}

/** Where the light is on the sign (-1 to 1 each way) and how strongly the sheeting sends it back. */
function lightAt(px: number, py: number, pull: number) {
  'worklet';
  // Compared on `pull` itself: worked out as a fraction, a finished pull comes to just under 1 and never ends the sweep.
  const s = (pull - 0.8) / 0.2;
  if (pull > 0.8 && pull < 1) return { x: -1.5 + 3 * s, y: -0.1, on: Math.sin(Math.PI * s) ** 0.6 };
  const dx = px - 0.5;
  const dy = py - 0.5;
  // The tilt moves the light gently: at full strength it washes out the sheeting's texture.
  return { x: -0.35 + dx * 1.8, y: -0.5 + dy * 1.8, on: 0.1 + 0.9 * Math.min(1, Math.hypot(dx, dy) * 1.5) };
}

/** Retroreflective sheeting: the glow brightens the seams and the white far more than the black. */
function Light({ px, py, pull, glints, at = PLATE as ViewStyle }: SignLight & {
  /** The two layers that glint in turn, and where they lie; the sign's plate unless given. */
  glints?: [ReactNode, ReactNode];
  at?: ViewStyle;
}) {
  // Each style reads the tilt and pull itself: the animation library doesn't look inside a helper for shared values, so
  // one that read them would leave the light standing still.
  const size = useSharedValue({ w: 0, h: 0 });
  const dodge = useAnimatedStyle(() => {
    const l = lightAt(px?.value ?? 0.5, py?.value ?? 0.5, pull?.value ?? 0);
    return { opacity: 0.1 + l.on * 0.5, transform: [{ translateX: l.x * 0.34 * 1.5 * size.value.w }, { translateY: l.y * 0.26 * 2.1 * size.value.h }] };
  });
  const shade = useAnimatedStyle(() => {
    const l = lightAt(px?.value ?? 0.5, py?.value ?? 0.5, pull?.value ?? 0);
    return { opacity: l.on * 0.35, transform: [{ translateX: l.x * 0.2 * 2.6 * size.value.w }, { translateY: l.y * 0.17 * 3.2 * size.value.h }] };
  });
  const glint = (l: ReturnType<typeof lightAt>, side: 0 | 1) => {
    'worklet';
    const w = 0.5 + 0.5 * Math.sin(l.x * 9 + l.y * 5);
    return { opacity: l.on * (0.05 + 0.32 * (side ? 1 - w : w)) };
  };
  const first = useAnimatedStyle(() => glint(lightAt(px?.value ?? 0.5, py?.value ?? 0.5, pull?.value ?? 0), 0));
  const second = useAnimatedStyle(() => glint(lightAt(px?.value ?? 0.5, py?.value ?? 0.5, pull?.value ?? 0), 1));
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => size.set({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <Animated.View style={[at, styles.dodge, first]}>{glints ? glints[0] : <Art name="glint-0" style={StyleSheet.absoluteFill as ImageStyle} />}</Animated.View>
      <Animated.View style={[at, styles.dodge, second]}>{glints ? glints[1] : <Art name="glint-1" style={StyleSheet.absoluteFill as ImageStyle} />}</Animated.View>
      <Animated.View style={[styles.shade, shade]}><Radial stops={[[0.12, '#000000', 0], [0.62, '#000000', 0.67], [1, '#000000', 0.8]]} /></Animated.View>
      <Animated.View style={[styles.glow, styles.dodge, dodge]}>
        <Radial stops={[[0, '#b4b8b0', 1], [0.18, '#9a9e96', 1], [0.42, '#6a6d67', 1], [0.7, '#2c2e2b', 1], [1, '#2c2e2b', 0]]} />
      </Animated.View>
    </View>
  );
}

/** A band of the award's scales: lit when the tilt brings the light round to it, shaded when not. */
export interface Band { lit: ReactNode; shade: ReactNode }

/**
 * How lit a band is, 0 to 1. The bands take turns as the card tilts, and headlights from a pack run across them. It
 * takes numbers, not shared values: the styles must read those themselves (see Light).
 */
function bandLevel(index: number, px: number, py: number, pull: number) {
  'worklet';
  const s = (pull - 0.8) / 0.2;
  const sweeping = pull > 0.8 && pull < 1;
  const x = sweeping ? -1.5 + 3 * s : (px - 0.5) * 2;
  const y = sweeping ? 0 : (py - 0.5) * 2;
  return Math.max(0, Math.cos(2 * Math.PI * (x * 1.1 + y * 0.6 - index / 3) * 0.8)) ** 1.5;
}

function ScaleBand({ band, index, px, py, pull }: SignLight & { band: Band; index: number }) {
  const lit = useAnimatedStyle(() => ({ opacity: 0.95 * bandLevel(index, px?.value ?? 0.5, py?.value ?? 0.5, pull?.value ?? 0) }));
  const shade = useAnimatedStyle(() => ({ opacity: 0.62 * (1 - bandLevel(index, px?.value ?? 0.5, py?.value ?? 0.5, pull?.value ?? 0)) }));
  return (
    <>
      <Animated.View style={[StyleSheet.absoluteFill, shade]}>{band.shade}</Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.screen, lit]}>{band.lit}</Animated.View>
    </>
  );
}

/** The cut edge of the card. */
const Edge = ({ one }: { one?: boolean }) => (
  <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
    <Rect x={2.5} y={2.5} width={W - 5} height={H - 5} rx={60} fill="none" stroke={one ? '#e2ad29' : '#050605'} strokeWidth={one ? 14 : 6} />
    <Path d={`M62 9H${W - 62}`} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={5} />
  </Svg>
);

/** The grid, filling its parent's width, with the card's rounded corners. */
function Sheet({ children }: { children: ReactNode }) {
  const radius = useSharedValue(0);
  const round = useAnimatedStyle(() => ({ borderRadius: radius.value }));
  return (
    <Animated.View style={[styles.sheet, round]} onLayout={(e) => radius.set((e.nativeEvent.layout.width / W) * 62)}>
      {children}
    </Animated.View>
  );
}

/** The front, lying flat (landscape). */
function Front({ course, detail, one, ...light }: SignLight & { course: SignCourse; detail: boolean; one?: boolean }) {
  const tone = signColour(course.id, course.name);
  const street = signStreet(course.street, course.name);
  const name = useMemo(() => signName(street), [street]);
  // A name on two rows moves the screws out to the ends.
  const screws = name.rows === 2 ? [[139, 440], [1616, 440]] : [[882, 250], [882, 655]];
  return (
    <Sheet>
      <Backing tone={tone} one={one} />
      <Art name={one ? `gold-plate-${tone}` : `plate-${tone}`} style={PLATE} />
      <Svg style={pct(0, MID_Y, W, MID_H)} viewBox={`0 0 ${W} ${MID_H}`}>
        <Raised ink={name.ink} color={one ? GOLD : WHITE} />
        {screws.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={13} fill="#050805" />)}
      </Svg>
      {screws.map(([x, y], i) => <Screw key={`${x}-${y}`} x={x} y={y} index={i} drive={light.pull} one={one} />)}
      {detail ? <Light {...light} /> : null}
      <Edge one={one} />
      {one ? (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          <OnePlate x={1530} y={1062} w={300} h={108} />
        </Svg>
      ) : null}
    </Sheet>
  );
}

/** A landscape drawing on its side inside an upright card of `width` × `height`. */
const sideways = (width: number, height: number): ViewStyle => ({
  position: 'absolute', width: height, height: width, left: (width - height) / 2, top: (height - width) / 2, transform: [{ rotate: '90deg' }],
});

export function SignFront({ course, width, height, detail, px, py, one }: SignLight & { course: SignCourse; width: number; height: number; detail: boolean; one?: boolean }) {
  return (
    <View pointerEvents="none" style={sideways(width, height)}>
      <Front course={course} detail={detail} px={px} py={py} one={one} />
    </View>
  );
}

/** A hex nut on the back of a bolt. */
function Nut({ x, y, id }: { x: number; y: number; id: string }) {
  return (
    <G transform={`translate(${x} ${y})`}>
      <Circle cx={3} cy={9} r={45} fill="#000000" opacity={0.35} />
      <Circle r={44} fill={`url(#${id})`} stroke="#5d6265" strokeWidth={1.5} />
      <Path d="M-31 0L-15.5 -27H15.5L31 0L15.5 27H-15.5Z" fill="#b9bfc2" stroke="#474c50" strokeWidth={2} strokeLinejoin="round" />
      <Path d="M-31 0L-15.5 -27H15.5L31 0" fill="none" stroke="#ffffff" strokeWidth={2.5} opacity={0.7} />
      <Circle r={17} fill="#33383b" />
      <Circle r={14.5} fill={`url(#${id})`} />
    </G>
  );
}

/** The back: bare aluminium, the bolts coming through, the print etched. */
export function SignBack({ course, width, height, date, setName, odds, one }: {
  course: SignCourse; width: number; height: number; date: string; setName: string; odds: number; one?: boolean;
}) {
  const id = useSvgId();
  const tone = signColour(course.id, course.name);
  const ink = [
    ...signText(signStreet(course.street, course.name), 877, 398, 104, 1180),
    ...signCaps(shortCourseName(course.name), 877, 504, 34, 1150),
    ...signCaps('Bonus insert', 455, 300, 27, 420, 12),
    ...signCaps('Signage Series', 1300, 300, 27, 420, 12),
    ...signText(`Pulled ${date}`, 560, 602, 36, 440),
    ...signText(one ? '1 of 1' : `${odds}% of packs`, 1194, 602, 36, 420),
  ];
  return (
    <View pointerEvents="none" style={sideways(width, height)}>
      <Sheet>
        <Backing tone={tone} />
        <Art name="back" style={PLATE} />
        <Svg style={pct(0, MID_Y, W, MID_H)} viewBox={`0 0 ${W} ${MID_H}`}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
              <Stop offset="0" stopColor="#f3f5f6" />
              <Stop offset="0.5" stopColor="#a5abaf" />
              <Stop offset="1" stopColor="#d5d9db" />
            </LinearGradient>
          </Defs>
          <G transform="translate(0 2.5)" opacity={0.6}><Letters ink={ink} color="#ffffff" /></G>
          <Letters ink={ink} color="#24302a" />
          <Path d="M260 556H1494" stroke="#24302a" strokeWidth={3} opacity={0.45} />
          <Nut x={877} y={252} id={id} />
          <Nut x={877} y={650} id={id} />
          <Letters ink={signCaps(setName, 877, 868, 52, 860, 14)} color="#fbfcf8" />
        </Svg>
        <Edge />
      </Sheet>
    </View>
  );
}

/** The Signage Series set award: its painted front, lit by the same reflective sheeting as the signs. */
export function AwardSignFront({ art, glints, bands, detail, ...light }: SignLight & { art: ReactNode; glints: [ReactNode, ReactNode]; bands: Band[]; detail: boolean }) {
  return (
    <Sheet>
      {art}
      {detail ? bands.map((band, i) => <ScaleBand key={i} band={band} index={i} {...light} />) : null}
      {detail ? <Light {...light} glints={glints} at={StyleSheet.absoluteFill as ViewStyle} /> : null}
      <Edge one />
    </Sheet>
  );
}

/** Its back: the bare aluminium of a sign, etched with when you earned it. Lies flat, like the front. */
export function AwardSignBack({ name, earned, courses }: { name: string; earned?: string; courses: number }) {
  const id = useSvgId();
  const ink = [
    ...signText(name, 877, 398, 104, 1180),
    ...signCaps(`Collected at ${courses} courses`, 877, 504, 34, 1150),
    ...signCaps('Set award', 455, 300, 27, 420, 12),
    // Either side of the lower bolt.
    ...signText(earned ? 'Achieved' : 'Sample', 560, 602, 36, 440),
    ...(earned ? signText(earned, 1194, 602, 36, 420) : []),
  ];
  return (
    <Sheet>
      <Backing tone="black" one />
      <Art name="back" style={PLATE} />
      <Svg style={pct(0, MID_Y, W, MID_H)} viewBox={`0 0 ${W} ${MID_H}`}>
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor="#f3f5f6" />
            <Stop offset="0.5" stopColor="#a5abaf" />
            <Stop offset="1" stopColor="#d5d9db" />
          </LinearGradient>
        </Defs>
        <G transform="translate(0 2.5)" opacity={0.6}><Letters ink={ink} color="#ffffff" /></G>
        <Letters ink={ink} color="#24302a" />
        <Path d="M260 556H1494" stroke="#24302a" strokeWidth={3} opacity={0.45} />
        <Nut x={877} y={252} id={id} />
        <Nut x={877} y={650} id={id} />
      </Svg>
      <Edge one />
    </Sheet>
  );
}

const clamp = (k: number) => {
  'worklet';
  return Math.max(0, Math.min(1, k));
};
const ease = (k: number) => {
  'worklet';
  const c = clamp(k);
  return c < 0.5 ? 4 * c * c * c : 1 - (2 - 2 * c) ** 3 / 2;
};

/**
 * The bonus card in a pack (`progress` 0 to 1, linear): it waits face down like any other, turns over standing upright
 * with the sign sideways, then turns to be read at `flatWidth`, the screws drive in and headlights pass across.
 */
export function SignPull({ course, width, height, flatWidth, progress, one }: {
  course: SignCourse; width: number; height: number; flatWidth: number; progress: SharedValue<number>; one?: boolean;
}) {
  const turnOver = (p: number) => {
    'worklet';
    const deg = 180 * (1 - ease(p / 0.24));
    return { showing: deg <= 90, sx: Math.max(0.01, Math.abs(Math.cos((deg * Math.PI) / 180))) };
  };
  const back = useAnimatedStyle(() => {
    const t = turnOver(progress.value);
    return { opacity: t.showing ? 0 : 1, transform: [{ scaleX: t.sx }] };
  });
  const front = useAnimatedStyle(() => {
    const t = turnOver(progress.value);
    const k = ease((progress.value - 0.36) / 0.24);
    const zoom = (1 + (flatWidth / height - 1) * k) * (1 - 0.13 * Math.sin(Math.PI * k));
    return { opacity: t.showing ? 1 : 0, transform: [{ scaleX: t.sx }, { rotate: `${90 * (1 - k)}deg` }, { scale: zoom }] };
  });
  return (
    <View pointerEvents="none" style={{ width, height }}>
      <Animated.View style={[StyleSheet.absoluteFill, back]}><BonusWaiting width={width} height={height} /></Animated.View>
      <Animated.View style={[{ position: 'absolute', width: height, height: width, left: (width - height) / 2, top: (height - width) / 2 }, front]}>
        <Front course={course} detail pull={progress} one={one} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { width: '100%', aspectRatio: W / H, overflow: 'hidden', backgroundColor: '#0c0d0c' },
  dodge: { mixBlendMode: 'color-dodge' },
  screen: { mixBlendMode: 'screen' },
  shade: { position: 'absolute', width: '260%', height: '320%', left: '-80%', top: '-110%' },
  glow: { position: 'absolute', width: '150%', height: '210%', left: '-25%', top: '-55%' },
});
