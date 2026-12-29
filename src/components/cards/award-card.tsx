/**
 * A set award card: painted art (assets/art/awards/<award id>) finished like the insert it rewards. The duck is
 * die-cut with rainbow foil that shows as it tilts; the sign lies flat with reflective sheeting that sends light
 * back. Both tilt with the phone and turn over when tapped.
 */
import { Image, type ImageSource } from 'expo-image';
import { useRef } from 'react';
import { Platform, StyleSheet, View, type ImageStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Path, Text as SvgText } from 'react-native-svg';

import { getArt } from '@/art';
import { AwardSignBack, AwardSignFront } from '@/components/cards/sign';
import { face, PhoneTilt, Shimmer } from '@/components/course-card';
import { Tap } from '@/components/motion';
import type { CardAwardDef } from '@/domain/awards';
import { SIGN_INSERT } from '@/domain/cards';
import { appName } from '@/lib/legal';
import { fonts } from '@/theme';

const DUCK_RATIO = 657 / 600;
const SIGN_RATIO = 995 / 1500;

const isSign = (awardId: string) => awardId.endsWith('signage');
/** Height over width: a die-cut card stands up, a sign card lies flat. */
export const awardRatio = (awardId: string) => (isSign(awardId) ? SIGN_RATIO : DUCK_RATIO);

function Art({ name, tint, style }: { name: string; tint?: string; style?: ImageStyle }) {
  const source = getArt(`awards/${name}`) as ImageSource | undefined;
  return source ? <Image source={source} tintColor={tint} contentFit="fill" style={style ?? StyleSheet.absoluteFill} /> : null;
}

/** The die-cut card's back: its own outline, mirrored, in the app's green with a gold rim. */
function DuckAwardBack({ award, earned, width, height }: { award: CardAwardDef; earned?: string; width: number; height: number }) {
  return (
    <View style={StyleSheet.absoluteFill}>
      <View style={[StyleSheet.absoluteFill, styles.mirrored]}>
        <Art name={award.id} tint="#d9b86a" />
        <Art name={award.id} tint="#14322a" style={{ position: 'absolute', left: width * 0.025, top: height * 0.025, width: width * 0.95, height: height * 0.95 }} />
      </View>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 600 657">
        <SvgText x={300} y={190} fontSize={30} letterSpacing={6} fontFamily={fonts.bodyBold} fill="#e3bd6c" textAnchor="middle">SET AWARD</SvgText>
        <SvgText x={300} y={280} fontSize={64} fontFamily={fonts.displayBold} fill="#f8eed8" textAnchor="middle">{award.name}</SvgText>
        <Path d="M190 320H410" stroke="#e3bd6c" strokeWidth={2.5} opacity={0.7} />
        <SvgText x={300} y={375} fontSize={28} fontFamily={fonts.bodySemibold} fill="#c9d6c8" textAnchor="middle">Collected at {award.courses} courses</SvgText>
        <SvgText x={300} y={425} fontSize={28} fontFamily={fonts.bodySemibold} fill="#c9d6c8" textAnchor="middle">{earned ? `Achieved ${earned}` : 'Sample'}</SvgText>
        <SvgText x={300} y={520} fontSize={24} letterSpacing={4} fontFamily={fonts.bodyBold} fill="#e3bd6c" textAnchor="middle">{appName().toUpperCase()}</SvgText>
      </Svg>
    </View>
  );
}

export function AwardCard({ award, width, earned, interactive = true, pull }: {
  award: CardAwardDef;
  width: number;
  /** The date achieved, already formatted, for the back. */
  earned?: string;
  /** Tilt and flip. Off for thumbnails. */
  interactive?: boolean;
  /** A sign card coming out of its pack: sweeps headlights across it (see SignLight). */
  pull?: SharedValue<number>;
}) {
  const sign = award.variant === SIGN_INSERT;
  const height = width * awardRatio(award.id);
  const px = useSharedValue(0.5);
  const py = useSharedValue(0.5);
  const flip = useSharedValue(0);
  const turns = useRef(0);
  const still = useReducedMotion();
  const turnOver = () => {
    turns.current += 1;
    flip.set(withTiming(turns.current * 180, { duration: 480, easing: Easing.out(Easing.cubic) }));
  };
  // The tilt and turn are read inside each style, so the animation library sees what it depends on.
  const frontStyle = useAnimatedStyle(() => face(flip.value, px.value, py.value));
  const backStyle = useAnimatedStyle(() => face(flip.value + 180, px.value, py.value));
  const label = `${award.name} set award card`;

  const front = sign ? (
    <AwardSignFront art={<Art name={award.id} />} glints={[<Art key="a" name={`${award.id}-glint-a`} />, <Art key="b" name={`${award.id}-glint-b`} />]} px={px} py={py} pull={pull} detail={interactive || !!pull}
      bands={[1, 2, 3].map((n) => ({ lit: <Art name={`${award.id}-scales-${n}`} />, shade: <Art name={`${award.id}-dim-${n}`} /> }))} />
  ) : (
    <>
      <Art name={`${award.id}-shadow`} style={{ position: 'absolute', left: '-6.7%', top: '-6.1%', width: '113.4%', height: '112.2%', opacity: 0.55 }} />
      <Art name={award.id} />
      {interactive ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.overlay]}>
          <Shimmer px={px} side={0}><Art name={`${award.id}-foil-a`} /></Shimmer>
          <Shimmer px={px} side={1}><Art name={`${award.id}-foil-b`} /></Shimmer>
        </View>
      ) : null}
    </>
  );

  if (!interactive) {
    return <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width, height }}>{front}</View>;
  }
  return (
    <Tap haptic="select" scaleTo={0.99} onPress={turnOver} accessibilityRole="button" accessibilityLabel={`${label}. Turn over`} style={{ width, height }}>
      {still || Platform.OS === 'web' ? null : <PhoneTilt px={px} py={py} />}
      <Animated.View pointerEvents="none" style={[styles.face, frontStyle]}>{front}</Animated.View>
      <Animated.View pointerEvents="none" style={[styles.face, backStyle]}>
        {sign ? <AwardSignBack name={award.name} earned={earned} courses={award.courses} /> : <DuckAwardBack award={award} earned={earned} width={width} height={height} />}
      </Animated.View>
    </Tap>
  );
}

const styles = StyleSheet.create({
  face: { ...StyleSheet.absoluteFill, backfaceVisibility: 'hidden' },
  overlay: { mixBlendMode: 'overlay' },
  mirrored: { transform: [{ scaleX: -1 }] },
});
