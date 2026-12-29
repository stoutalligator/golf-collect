/**
 * A sealed trading card pack, "Black Label": matte black stamped with contour lines, the course's painting in an
 * arched window, foil lettering and a metal edge (gold; silver-blue for winter). The wrapper is bundled art
 * (assets/art/packs, made by docs/brand/pack-mocks/export.py); the painting and lettering are drawn here. Every pack
 * of a course and set looks the same, so nothing gives away what's inside. `part` draws just the tear-off strip or
 * just the body, for the opening.
 */
import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { getArt } from '@/art';
import { courseHeroKeys, SceneImage } from '@/art/components';
import { CARD_H, CARD_W, Gradient, Line, useSvgId } from '@/components/cards/art';
import type { CardCourse } from '@/components/course-card';
import { cardSet } from '@/data/config/cards';
import { appName } from '@/lib/legal';
import { shortCourseName } from '@/lib/names';

/** Where the foil tears, on the card grid. */
export const TEAR_Y = 30;
/** How far the wrapper's sides are drawn in at the tear, on the card grid. */
export const TEAR_INSET = 2.4;

/** `edge` is the colour of the torn foil, `foil` the stamped lettering. */
const LOOK = {
  poster: { ground: '#0b1410', edge: '#e9c465', foil: ['#fff6cf', '#e9c465', '#b57f22', '#f3d683', '#fff1bd'], text: '#efe3c6' },
  winter: { ground: '#0c2038', edge: '#d8ecfb', foil: ['#ffffff', '#cfe6f6', '#7fb0d4', '#e2f2fc', '#ffffff'], text: '#e3f1fb' },
};

export const packEdge = (setId: string) => LOOK[cardSet(setId)?.design ?? 'poster'].edge;

/** The arched window the painting sits in, on the card grid. */
const ARCH = { x: 17, top: 38, w: 66, h: 63.5 };

/** Below this width only the course name can be read, so it's set bigger and the rest is left off. */
const SMALL = 100;

function Layer({ name }: { name: string }) {
  return <Image source={getArt(`packs/${name}`) as ImageSource} contentFit="fill" style={StyleSheet.absoluteFill} />;
}

export function CardPack({ course, setId, width, part = 'whole' }: { course?: CardCourse; setId: string; width: number; part?: 'whole' | 'strip' | 'body' }) {
  const id = useSvgId();
  const set = cardSet(setId);
  const design = set?.design ?? 'poster';
  const look = LOOK[design];
  const k = width / CARD_W;
  const small = width < SMALL;
  const [from, to] = part === 'strip' ? [0, TEAR_Y] : part === 'body' ? [TEAR_Y, CARD_H] : [0, CARD_H];
  const whole = { position: 'absolute', left: 0, top: -from * k, width, height: CARD_H * k } as const;
  const foil = `url(#${id})`;
  const name = course ? shortCourseName(course.name) : '';

  return (
    <View style={{ width, height: (to - from) * k, overflow: 'hidden' }} accessibilityElementsHidden>
      <View style={whole}>
        <Layer name={`${design}-base`} />

        {course ? (
          <View style={{ position: 'absolute', left: ARCH.x * k, top: ARCH.top * k, width: ARCH.w * k, height: ARCH.h * k, borderTopLeftRadius: (ARCH.w / 2) * k, borderTopRightRadius: (ARCH.w / 2) * k, overflow: 'hidden', backgroundColor: look.ground }}>
            <SceneImage artKeys={courseHeroKeys(course)} seed={course.region} style={{ width: '100%', height: '100%' }} />
            {design === 'winter' ? <View pointerEvents="none" style={StyleSheet.absoluteFill}><Gradient colors={['#3f7ab8', '#bcd8f4', '#24466e']} opacity={0.45} /></View> : null}
          </View>
        ) : null}

        <Layer name={`${design}-over`} />

        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
          <Defs>
            <LinearGradient id={id} x1="12" y1="0" x2="88" y2="0" gradientUnits="userSpaceOnUse">
              {look.foil.map((c, i) => <Stop key={i} offset={i / (look.foil.length - 1)} stopColor={c} />)}
            </LinearGradient>
          </Defs>
          {small ? (
            <Line text={name} y={121} size={15} font="serif" color={look.edge} room={90} shadow="#000" />
          ) : (
            <>
              <Line text={appName().toUpperCase()} y={27.1} size={4.1} font="serif" color={foil} room={80} spacing={0.75} shadow="#000" />
              <Line text={name} y={118} size={11.5} font="serif" color={foil} room={84} shadow="#000" />
              {course ? <Line text={`${course.city}, ${course.state}`.toUpperCase()} y={124.6} size={3.5} color={look.text} room={78} spacing={0.75} shadow="#000" /> : null}
              <Line text={(set?.name ?? setId).toUpperCase()} y={135.6} size={3.9} color={look.text} room={78} spacing={0.95} shadow="#000" />
            </>
          )}
          {/* Nothing to press the foil onto if the art is missing. */}
          {getArt(`packs/${design}-base`) ? null : <Rect width={CARD_W} height={CARD_H} fill={look.ground} opacity={0.6} />}
        </Svg>

        <Layer name="light" />
      </View>
    </View>
  );
}
