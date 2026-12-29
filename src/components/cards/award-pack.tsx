/**
 * The sealed pack a finished set earns: the Black Label wrapper in rainbow foil with a holographic dawn behind the
 * tree. It names the set and nothing else, so the award stays a mystery until it's opened.
 */
import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop } from 'react-native-svg';

import { getArt } from '@/art';
import { CARD_H, CARD_W, Line, useSvgId } from '@/components/cards/art';
import { TEAR_Y } from '@/components/cards/card-pack';
import { cardSet } from '@/data/config/cards';
import type { CardAwardDef } from '@/domain/awards';
import { appName } from '@/lib/legal';

const HOLO = ['#ffb3d1', '#ffe9a6', '#b4ffd0', '#a4e2ff', '#d3bbff', '#ffb3d1'];

const Layer = ({ name }: { name: string }) => <Image source={getArt(`packs/${name}`) as ImageSource} contentFit="fill" style={StyleSheet.absoluteFill} />;

export function AwardPack({ award, width, part = 'whole' }: { award: CardAwardDef; width: number; part?: 'whole' | 'strip' | 'body' }) {
  const id = useSvgId();
  const k = width / CARD_W;
  const [from, to] = part === 'strip' ? [0, TEAR_Y] : part === 'body' ? [TEAR_Y, CARD_H] : [0, CARD_H];
  const foil = `url(#${id})`;
  const season = `${cardSet(award.setId)?.start.slice(0, 4) ?? ''} SEASON`;

  return (
    <View style={{ width, height: (to - from) * k, overflow: 'hidden' }} accessibilityElementsHidden>
      <View style={{ position: 'absolute', left: 0, top: -from * k, width, height: CARD_H * k }}>
        <Layer name="award" />
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox={`0 0 ${CARD_W} ${CARD_H}`}>
          <Defs>
            <LinearGradient id={id} x1="12" y1="0" x2="88" y2="0" gradientUnits="userSpaceOnUse">
              {HOLO.map((c, i) => <Stop key={i} offset={i / (HOLO.length - 1)} stopColor={c} />)}
            </LinearGradient>
          </Defs>
          {width < 100 ? (
            <Line text={award.name} y={121} size={15} font="serif" color="#ffffff" room={90} shadow="#000" />
          ) : (
            <>
              <Line text={appName().toUpperCase()} y={27.1} size={4.1} font="serif" color={foil} room={80} spacing={0.75} shadow="#000" />
              <Line text={award.name} y={118} size={11.5} font="serif" color={foil} room={84} shadow="#000" />
              <Line text="SET AWARD" y={124.6} size={3.9} color="#ffffff" room={78} spacing={0.75} shadow="#000" />
              <Line text={season} y={135.6} size={3.9} color={foil} room={78} spacing={0.95} shadow="#000" />
            </>
          )}
        </Svg>
        <Layer name="light" />
      </View>
    </View>
  );
}
