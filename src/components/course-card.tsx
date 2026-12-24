/**
 * A course trading card (docs/plan/trading-cards.md), drawn in code over the course's painting. The set decides the
 * design, the variant's rarity decides the finish (the 2027 base card's frame is in components/cards/frame27.tsx). It tilts as you tilt your phone (the foil and light move with it);
 * tap to turn it over.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { Platform, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Easing, SensorType, useAnimatedReaction, useAnimatedSensor, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { Circle, Path, Rect } from 'react-native-svg';

import { courseHeroKeys, Mark, SceneImage } from '@/art/components';
import {
  CARD_H, CARD_RADIUS, CARD_W, Dots, Drawing, FOIL, Frost, GlareSpot, Gradient, HoleSketch, ink, InsertTag, Line, Pips,
  rarityLevel, Scrim,
} from '@/components/cards/art';
import { FINISHES, Frame27Base, Frame27Foil, Frame27Top, type Finish } from '@/components/cards/frame27';
import { CardSignature } from '@/components/cards/signature';
import { Animated, Tap } from '@/components/motion';
import { cardSet, cardVariant } from '@/data/config/cards';
import { variantTitle, type InsertDesign, type Rarity } from '@/domain/cards';
import type { RoundSummary } from '@/domain/stats';
import { formatDate } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { fonts, palettes } from '@/theme';

export interface CardCourse { id: string; name: string; city: string; state: string; region: string }

type Design = 'poster' | 'winter' | InsertDesign;
interface Box { x: number; y: number; w: number; h: number; r: number }

/** A box on the card grid, as percentages so one drawing works at any width. */
const place = (b: Box, k: number): ViewStyle => ({ position: 'absolute', left: b.x * k, top: b.y * k, width: b.w * k, height: b.h * k, borderRadius: b.r * k, overflow: 'hidden' });
const inset = (by: number, bottom = by, r = CARD_RADIUS - by / 2): Box => ({ x: by, y: by, w: CARD_W - by * 2, h: CARD_H - by - bottom, r: Math.max(0, r) });

/** Where the painting goes. An albatross winter card runs it to the border. */
function artBox(design: Design, level: number): Box {
  const full = level === 4;
  if (design === 'poster') return { x: 16 / 3, y: 16 / 3, w: 268 / 3, h: 340 / 3, r: 10 / 3 };
  if (design === 'winter') return full ? inset(3.6) : inset(4, 4, 3.5);
  if (design === 'yardage') return { x: 6, y: 19, w: 88, h: 74, r: 0.5 };
  if (design === 'postcard') return { x: 8, y: 8, w: 84, h: 102, r: 0.5 };
  return { x: 6, y: 22, w: 88, h: 79, r: 0.5 };
}

/** Something that slides with the tilt: `by` is how far (in card units) it travels edge to edge. */
function Drift({ px, py, by, k, children, style, grow = 0 }: { px: SharedValue<number>; py: SharedValue<number>; by: number; k: number; children: ReactNode; style?: StyleProp<ViewStyle>; grow?: number }) {
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: (px.value - 0.5) * by * k }, { translateY: (py.value - 0.5) * by * k }] }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: -grow * k, right: -grow * k, top: -grow * k, bottom: -grow * k }, style, move]}>{children}</Animated.View>;
}

/** Snow falling or motes rising, looping. Still on small cards. */
function Falling({ k, up, moving, children }: { k: number; up?: boolean; moving: boolean; children: ReactNode }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (moving) t.set(withRepeat(withTiming(1, { duration: 7000, easing: Easing.linear }), -1, false));
  }, [moving, t]);
  // One row pattern is 37 units tall, so moving exactly that far loops without a jump.
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: (up ? -1 : 1) * t.value * 74 * k }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: up ? 0 : -74 * k, width: CARD_W * k, height: (CARD_H + 74) * k }, style]}>
      <Drawing box={`0 0 ${CARD_W} ${CARD_H + 74}`}>{children}</Drawing>
    </Animated.View>
  );
}

/** A foil that shows more as the card tilts its way. */
function Shimmer({ px, side, children }: { px: SharedValue<number>; side: 0 | 1; children: ReactNode }) {
  const fade = useAnimatedStyle(() => {
    const t = Math.max(0, Math.min(1, (px.value - 0.5) * 2.4 + 0.5));
    return { opacity: 0.1 + 0.9 * (side ? t : 1 - t) };
  });
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, fade]}>{children}</Animated.View>;
}

/** One face of the card at a given turn and tilt; it's hidden once it faces away. */
function face(turn: number, x: number, y: number) {
  'worklet';
  const ry = turn + (x - 0.5) * 26;
  return {
    opacity: Math.cos((ry * Math.PI) / 180) >= 0 ? 1 : 0,
    transform: [{ perspective: 1100 }, { rotateX: `${(0.5 - y) * 20}deg` }, { rotateY: `${ry}deg` }],
  };
}

/** How far the phone turns (radians, either way) to take the card to its full tilt. */
const TILT_REACH = 0.35;

/**
 * Moves the card with the phone. It's measured from however you're holding it, and that resting position slowly
 * follows you, so the card settles flat again. Gravity reads the same way on iOS and Android here.
 */
function PhoneTilt({ px, py }: { px: SharedValue<number>; py: SharedValue<number> }) {
  const gravity = useAnimatedSensor(SensorType.GRAVITY, { interval: 'auto' });
  const rest = useSharedValue<{ roll: number; pitch: number } | null>(null);
  useAnimatedReaction(
    () => gravity.sensor.value,
    ({ x, y, z }) => {
      // Nothing from the sensor yet.
      if (Math.hypot(x, y, z) < 1) return;
      const roll = Math.asin(Math.max(-1, Math.min(1, x / 9.81)));
      const pitch = Math.atan2(-z, -y);
      const from = rest.get() ?? { roll, pitch };
      rest.set({ roll: from.roll + (roll - from.roll) * 0.01, pitch: from.pitch + (pitch - from.pitch) * 0.01 });
      const toX = Math.max(0, Math.min(1, 0.5 + (roll - from.roll) / (TILT_REACH * 2)));
      const toY = Math.max(0, Math.min(1, 0.5 - (pitch - from.pitch) / (TILT_REACH * 2)));
      px.set(px.get() + (toX - px.get()) * 0.25);
      py.set(py.get() + (toY - py.get()) * 0.25);
    },
  );
  return null;
}

const FRONT_NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const nine = (s?: RoundSummary) => FRONT_NINE.map((n) => s?.results.find((r) => r.hole.number === n));

/** The pencil note on the yardage page, from the round that earned the card. */
function roundNote(s?: RoundSummary): [string, string] {
  if (!s) return ['A good day', 'on the course'];
  const birdie = s.results.find((r) => r.toPar < 0);
  return [birdie ? `Birdie on ${birdie.hole.number}!` : `${s.pars} ${s.pars === 1 ? 'par' : 'pars'} today`, `Shot ${s.strokes}`];
}

export function CourseCard({ course, variant, setId = '2027', date, roundId, width = 300, interactive = true, copies = 1, unsigned, style }: {
  course: CardCourse;
  /** A variant id from the set (e.g. 'eagle' or 'insert-postcard'). */
  variant: string;
  setId?: string;
  /** The date shown on the card (ISO), normally the round's play date. */
  date: string;
  /** The round that earned it, for the back (and the yardage and scorecard inserts). */
  roundId?: string;
  width?: number;
  /** Tilt and flip. Off for thumbnails, which sit inside their own buttons. */
  interactive?: boolean;
  /** How many of this card you have: from two up, a pill in the corner says so. */
  copies?: number;
  /** Still in its pack: a signed card hasn't been signed yet, so it can sign itself as it comes out. */
  unsigned?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const data = useAppData();
  const set = cardSet(setId);
  const def = cardVariant(setId, variant);

  const k = width / CARD_W;
  const height = CARD_H * k;

  const px = useSharedValue(0.5);
  const py = useSharedValue(0.5);
  const flip = useSharedValue(0);
  // Kept in a ref: a shared value set from here can't be read back straight away, which cost the first tap.
  const turns = useRef(0);
  const still = useReducedMotion();
  const turnOver = () => {
    turns.current += 1;
    flip.set(withTiming(turns.current * 180, { duration: 480, easing: Easing.out(Easing.cubic) }));
  };

  // The tilt and turn are read inside each style, so the animation library sees what it depends on.
  const frontStyle = useAnimatedStyle(() => face(flip.value, px.value, py.value));
  const backStyle = useAnimatedStyle(() => face(flip.value + 180, px.value, py.value));

  if (!set || !def) {
    // A card from a set or variant this version doesn't know: a plain card, so nothing breaks.
    return <View style={[{ width, height, borderRadius: CARD_RADIUS * k, backgroundColor: ink.forest }, style]} />;
  }

  const rarity: Rarity = def.rarity;
  const design: Design = rarity === 'insert' ? (def.id.replace('insert-', '') as InsertDesign) : set.design;
  const level = rarityLevel(rarity);
  const summary = roundId ? data.summaries.get(roundId) : undefined;
  const art = artBox(design, level);
  const moving = interactive;
  // The 2027 base card has its own frame; inserts and event cards are drawn as before.
  const finish: Finish | undefined = design === 'poster' && rarity !== 'insert' ? FINISHES[rarity] : undefined;
  // Small cards skip the fine grain and the moving foil, which can't be seen at that size.
  const detail = width >= 130;

  const front = (
    <>
      {finish ? null : <Surface design={design} level={level} k={k} px={px} py={py} />}

      <View style={place(art, k)}>
        <View style={{ position: 'absolute', left: -art.x * k, top: -art.y * k, width: CARD_W * k, height }}>
          <Drift px={px} py={py} by={-3} k={k} style={place({ x: art.x - 4, y: art.y - 4, w: art.w + 8, h: art.h + 8, r: 0 }, k)}>
            <SceneImage artKeys={courseHeroKeys(course)} seed={course.region} style={{ width: '100%', height: '100%' }} />
          </Drift>
        </View>
        {design === 'winter' ? (
          <>
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.cold]}><Gradient colors={['#5b93cb', '#c3dcf5', '#3a6190']} opacity={0.8} /></View>
            <Frost />
          </>
        ) : null}
        {level >= 3 && !finish ? (
          <Drift px={px} py={py} by={90} k={k} grow={50} style={[styles.holo, { opacity: level === 4 ? 0.4 : 0.65 }]}>
            <Gradient colors={level === 4 ? FOIL.holoGold : design === 'winter' ? FOIL.holoIce : FOIL.holo} />
          </Drift>
        ) : null}
        {level >= 3 && !finish ? (
          <Drift px={px} py={py} by={26} k={k} grow={15} style={styles.sparkle}>
            <Drawing><Dots step={[17, 21]} r={0.45} color="#fff" /></Drawing>
          </Drift>
        ) : null}
        {design === 'winter' ? <Scrim bottom="#0a2546" /> : null}
        {design !== 'winter' ? null : level === 4 ? (
          <View style={{ position: 'absolute', left: -art.x * k, top: -art.y * k }}>
            <Falling k={k} up moving={moving}><Dots step={[27, 37]} r={0.7} color="#ffe9a3" /></Falling>
          </View>
        ) : null}
        {design === 'winter' ? (
          <View style={{ position: 'absolute', left: -art.x * k, top: -art.y * k }}>
            <Falling k={k} moving={moving}><Dots step={[31, 37]} r={0.9} color="#ffffff" /><Dots step={[19, 37]} r={0.45} color="#ffffffbb" offset={7} /></Falling>
          </View>
        ) : null}
      </View>

      {finish ? (
        <>
          <Frame27Base finish={finish} courseId={course.id} detail={detail} />
          {finish.texture && detail ? (
            <>
              <Shimmer px={px} side={0}><Frame27Foil finish={finish} courseId={course.id} side={0} /></Shimmer>
              <Shimmer px={px} side={1}><Frame27Foil finish={finish} courseId={course.id} side={1} /></Shimmer>
            </>
          ) : null}
          <Frame27Top finish={finish} name={course.name} place={`${course.city}, ${course.state}`} detail={detail} />
          <View pointerEvents="none" style={{ position: 'absolute', left: width * 0.087, top: height * 0.056 }}>
            <Mark size={width * 0.19} onDark />
          </View>
          {finish.signature ? (
            <CardSignature courseName={course.name} ink={finish.signature.ink[0]} glow={finish.signature.glow} shade={finish.body[1]} play={interactive} hidden={unsigned} />
          ) : null}
        </>
      ) : (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Drawing>
            <FrontInk design={design} level={level} rarity={def.name} course={course} date={date} year={set.start.slice(0, 4)} setName={set.name} summary={summary} />
          </Drawing>
        </View>
      )}

      {level !== 0 ? (
        // the light that moves as you tilt (a Bogey is matte)
        <Drift px={px} py={py} by={130} k={k} grow={25} style={styles.glare}><GlareSpot /></Drift>
      ) : null}

      {copies > 1 ? (
        <View style={[styles.copies, finish ? { top: height * 0.15, left: width * 0.09 } : { top: height * 0.035, right: width * 0.055 }, { paddingHorizontal: width * 0.035, borderRadius: width }]}>
          <Text style={[styles.copiesText, { fontSize: Math.max(9, width * 0.07), lineHeight: Math.max(13, width * 0.1) }]}>{copies}×</Text>
        </View>
      ) : null}
    </>
  );

  const radius = CARD_RADIUS * k;
  const label = `${shortCourseName(course.name)} trading card, ${variantTitle(def)}, ${set.name}${copies > 1 ? `, you have ${copies}` : ''}`;
  const faces = (
    <>
      <Animated.View pointerEvents="none" style={[styles.face, { borderRadius: radius }, frontStyle]}>{front}</Animated.View>
      {interactive ? (
        <Animated.View pointerEvents="none" style={[styles.face, { borderRadius: radius }, backStyle]}>
          <Drawing><Back design={design} finish={finish} course={course} date={date} title={variantTitle(def)} setName={set.name} odds={def.odds} summary={summary} /></Drawing>
        </Animated.View>
      ) : null}
    </>
  );
  // Thumbnails sit inside their own buttons, so they're just the picture.
  if (!interactive) {
    return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[{ width, height }, style]}>{faces}</View>;
  }
  return (
    <Tap haptic="select" scaleTo={0.99} onPress={turnOver} accessibilityRole="button" accessibilityLabel={`${label}. Turn over`} style={[{ width, height }, style]}>
      {still || Platform.OS === 'web' ? null : <PhoneTilt px={px} py={py} />}
      {faces}
    </Tap>
  );
}

/** What the card is printed on. The poster's border is simply this, left showing round the painting. */
function Surface({ design, level, k, px, py }: { design: Design; level: number; k: number; px: SharedValue<number>; py: SharedValue<number> }) {
  const foil = (colors: string[]) => <Drift px={px} py={py} by={-60} k={k} grow={35}><Gradient colors={colors} /></Drift>;
  const panel = (by: number, child: ReactNode) => <View style={place(inset(by), k)}>{child}</View>;
  const fill = (color: string) => <View style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />;

  if (design === 'winter') {
    const ice = <Gradient colors={['#dbeefb', '#8fb6d6', '#2c5379']} />;
    if (level === 0) return ice;
    const width = level === 1 ? 1.5 : level === 4 ? 3.6 : 2.6;
    return <>{foil(level === 1 || level === 4 ? FOIL.gold : FOIL.silver)}{panel(width, ice)}</>;
  }
  if (design === 'postcard') return <>{fill(ink.postcard)}</>;
  return fill(design === 'yardage' ? ink.yardage : ink.scorecard);
}

/** The lettering and linework over the painting. */
function FrontInk({ design, level, rarity, course, date, year, setName, summary }: {
  design: Design; level: number; rarity: string; course: CardCourse; date: string; year: string; setName: string; summary?: RoundSummary;
}) {
  const name = shortCourseName(course.name);
  const town = `${course.city}, ${course.state}`;
  const day = formatDate(date);
  const short = `’${year.slice(2)}`;

  if (design === 'winter') {
    return (
      <>
        <G24 />
        <Rect x={9} y={104} width={82} height={33} rx={3.5} fill="#ffffff24" stroke="#ffffff88" strokeWidth={0.4} />
        <Line text={setName.toUpperCase()} y={113} size={4.6} color={ink.ice} room={74} spacing={0.9} />
        <Line text={name} y={124} size={9} font="serif" color={ink.white} room={74} shadow="#0005" />
        <Line text={`${town} · ${day}`.toUpperCase()} y={132} size={3.4} color={ink.white} room={74} spacing={0.4} />
        <Pips level={level} label={rarity} y={143.4} color={ink.white} />
      </>
    );
  }

  if (design === 'yardage') {
    const [first, second] = roundNote(summary);
    return (
      <>
        <Path d="M9 0V150" stroke="#B8452F55" strokeWidth={0.4} />
        {Array.from({ length: 27 }, (_, i) => <Path key={i} d={`M0 ${(i + 1) * 5.4}H100`} stroke="#6b7f9a22" strokeWidth={0.25} />).filter((_, i) => i > 16)}
        <Rect x={6} y={19} width={88} height={74} fill="none" stroke={ink.yardageInk} strokeWidth={0.6} />
        <Line text={name} x={11} y={13.5} size={8.6} font="serif" color={ink.yardageInk} room={68} anchor="start" />
        <Line text={short} x={88} y={13.5} size={7} font="hand" color={ink.red} />
        <HoleSketch />
        <Line text={first} x={68} y={110} size={6.4} font="hand" color={ink.pencil} room={52} />
        <Line text={second} x={68} y={118} size={6.4} font="hand" color={ink.pencil} room={52} />
        <Line text={`${town} · ${day}`.toUpperCase()} x={68} y={129} size={3.2} color={ink.yardageInk} room={52} />
        <InsertTag />
      </>
    );
  }

  if (design === 'postcard') {
    // The airmail edge: short slanted stripes round the card.
    const stripes = [];
    for (let i = 0; i < 9; i++) {
      stripes.push(<Path key={`t${i}`} d={`M${i * 12 + 2} 0h5l-4 4h-5z`} fill={i % 2 ? '#3D5F7E' : ink.red} />);
      stripes.push(<Path key={`b${i}`} d={`M${i * 12 + 2} 146h5l-4 4h-5z`} fill={i % 2 ? ink.red : '#3D5F7E'} />);
    }
    for (let i = 0; i < 12; i++) {
      stripes.push(<Path key={`l${i}`} d={`M0 ${i * 12 + 8}l4-4v5l-4 4z`} fill={i % 2 ? '#3D5F7E' : ink.red} />);
      stripes.push(<Path key={`r${i}`} d={`M96 ${i * 12 + 8}l4-4v5l-4 4z`} fill={i % 2 ? ink.red : '#3D5F7E'} />);
    }
    return (
      <>
        {stripes}
        <Line text="Greetings" x={11} y={20} size={11} font="hand" color={ink.white} anchor="start" shadow="#0009" />
        <Line text="from" x={11} y={31} size={11} font="hand" color={ink.white} anchor="start" shadow="#0009" />
        <Line text={name} x={39} y={127} size={8.4} font="serif" color={ink.navy} room={58} />
        <Line text={town.toUpperCase()} x={39} y={134} size={3.4} color={ink.navy} room={56} />
        <Circle cx={78} cy={105} r={11} fill={ink.postcard} fillOpacity={0.85} stroke={ink.navy} strokeWidth={0.7} />
        <Line text={course.city.slice(0, 9).toUpperCase()} x={78} y={104} size={3} color={ink.navy} />
        <Line text={day.toUpperCase()} x={78} y={108.5} size={3} color={ink.navy} />
        <Rect x={71} y={114} width={19} height={22} fill="#A5583A" stroke={ink.postcard} strokeWidth={1.4} strokeDasharray="1.4 1.4" />
        <Line text={short} x={80.5} y={127.5} size={7} font="serif" color={ink.postcard} />
        <InsertTag />
      </>
    );
  }

  const holes = nine(summary);
  const played = holes.filter(Boolean);
  const total = played.reduce((a, r) => a + (r?.score.strokes ?? 0), 0);
  const cell = 90 / 9;
  return (
    <>
      <Rect x={6} y={22} width={88} height={79} fill="none" stroke={ink.forest} strokeWidth={0.8} />
      <Line text={name} y={12} size={8.4} font="serif" color={ink.forest} />
      <Line text={`${town} · ${day}`.toUpperCase()} y={18} size={3.3} color={ink.forest} />
      <Line text={played.length === 9 ? `Front nine · ${total}` : 'Front nine'} y={112} size={5.4} font="serif" color={ink.forest} />
      <Rect x={5} y={117} width={90} height={21} fill={ink.postcard} stroke={ink.forest} strokeWidth={0.5} />
      <Rect x={5} y={117} width={90} height={8} fill={ink.forest} />
      {holes.map((r, i) => (
        <CardHole key={i} x={5 + cell * i + cell / 2} n={i + 1} strokes={r?.score.strokes} under={!!r && r.toPar < 0} />
      ))}
      <InsertTag />
    </>
  );
}

function CardHole({ x, n, strokes, under }: { x: number; n: number; strokes?: number; under: boolean }) {
  return (
    <>
      <Line text={String(n)} x={x} y={122.6} size={3.2} color={ink.postcard} />
      {under ? <Circle cx={x} cy={131.6} r={3.4} fill="none" stroke="#A5583A" strokeWidth={0.5} /> : null}
      <Line text={strokes ? String(strokes) : '–'} x={x} y={133.2} size={4.4} color={ink.forest} />
    </>
  );
}

/** The winter card's snowflake. */
function G24() {
  return (
    <Path
      d="M42 16h16M50 8v16m5.3-4.8-3.2-3.200 3.2-3.200M44.700 12.800l3.200 3.200-3.2 3.200M53.200 10.700 50 13.900l-3.2-3.200M46.800 21.300l3.2-3.200 3.2 3.200"
      stroke="#fff" strokeWidth={0.9} strokeLinecap="round" strokeLinejoin="round" fill="none"
    />
  );
}

/** The back: what you shot, and what you pulled. */
function Back({ design, finish, course, date, title, setName, odds, summary }: {
  design: Design; finish?: Finish; course: CardCourse; date: string; title: string; setName: string; odds: number; summary?: RoundSummary;
}) {
  const light = design === 'yardage' || design === 'postcard' || design === 'scorecard';
  const bg = finish ? finish.body[1] : light ? ink.yardage : '#1d4064';
  const fg = light ? ink.yardageInk : ink.cream;
  const edge = finish ? finish.m[1] : light ? ink.yardageInk : ink.ice;
  const facts: [string, string][] = summary
    ? [['Score', String(summary.strokes)], ['Holes', String(summary.holesPlayed)], ['Birdies', String(summary.birdies + summary.eagles)], ['Odds', `${odds}%`]]
    : [['Odds', `${odds}%`]];
  return (
    <>
      <Rect width={100} height={150} fill={bg} />
      <Rect x={1} y={1} width={98} height={148} rx={5} fill="none" stroke={edge} strokeWidth={1.6} />
      <Line text={title.toUpperCase()} y={15} size={3.6} color={fg} spacing={0.8} />
      <Line text={shortCourseName(course.name)} y={29} size={10} font="serif" color={fg} />
      <Line text={`${course.city}, ${course.state} · ${formatDate(date)}`.toUpperCase()} y={38} size={3.4} color={fg} />
      {facts.map(([label, value], i) => {
        const x = facts.length === 1 ? 29 : 8 + (i % 2) * 43;
        const y = 50 + Math.floor(i / 2) * 28;
        return (
          <FactBox key={label} x={x} y={y} label={label} value={value} color={fg} />
        );
      })}
      <Line text={setName.toUpperCase()} y={134} size={3.4} color={fg} spacing={0.6} />
      <Line text="Pulled from packs you earn by playing" y={141} size={3.2} color={fg} />
    </>
  );
}

function FactBox({ x, y, label, value, color }: { x: number; y: number; label: string; value: string; color: string }) {
  return (
    <>
      <Rect x={x} y={y} width={41} height={25} rx={3} fill="#8881" stroke="#8886" strokeWidth={0.3} />
      <Line text={label.toUpperCase()} x={x + 20.5} y={y + 8} size={3} color={color} spacing={0.5} />
      <Line text={value} x={x + 20.5} y={y + 20} size={9} font="serif" color={color} room={36} />
    </>
  );
}

const styles = StyleSheet.create({
  copies: { position: 'absolute', backgroundColor: palettes.light.cream, borderWidth: 1, borderColor: palettes.light.gold },
  copiesText: { fontFamily: fonts.bodyBold, color: palettes.light.fairway },
  face: { ...StyleSheet.absoluteFill, overflow: 'hidden', backfaceVisibility: 'hidden' },
  cold: { mixBlendMode: 'multiply' },
  holo: { mixBlendMode: 'overlay' },
  sparkle: { mixBlendMode: 'overlay' },
  glare: { mixBlendMode: 'soft-light' },
});
