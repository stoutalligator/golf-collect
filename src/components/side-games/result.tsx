/** How a side game finished: the winner's photo in the green block, and (on the reveal) where everyone ended up. */
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FadeIn, FadeInDown, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming, Easing } from 'react-native-reanimated';

import { Animated, CountUp, popIn } from '@/components/motion';
import { gameName } from '@/components/side-games/board';
import { ContourPlate, Faces, plateText, RingAvatar, shortName } from '@/components/side-games/parts';
import { segmentText, sideLeaders, sideStandings } from '@/domain/sideGames';
import { haptics } from '@/lib/haptics';
import type { SideGameView } from '@/state/app-data';
import { fonts, palettes, radius, space, themed } from '@/theme';

/** "Wins · 7 skins", "Tied · 56 points", "Wins 3 & 2". Never a name: the photo says who. */
function headline(view: SideGameView): string {
  const { sg, result } = view;
  if (result.segments.length) {
    const all = result.segments[result.segments.length - 1];
    return all.up === 0 ? (all.over ? 'Halved' : 'All square') : `${result.sides[0].length > 1 ? 'Win' : 'Wins'} ${segmentText(all)}`;
  }
  const { ids } = sideLeaders(result);
  const top = sideStandings(result)[0]?.total ?? 0;
  const unit = sg.game === 'skins' ? (top === 1 ? 'skin' : 'skins') : 'points';
  return `${ids.length > 1 ? 'Tied' : 'Wins'} · ${top} ${unit}`;
}

/** Winners, or everyone when nobody finished ahead. */
function winners(view: SideGameView) {
  const ids = sideLeaders(view.result).ids;
  return view.players.filter((p) => !ids.length || ids.includes(p.id));
}

export function SideGameResultBlock({ view, meId, size = 52, animate }: { view: SideGameView; meId: string; size?: number; animate?: boolean }) {
  const { sg, result } = view;
  const who = winners(view);
  const nassau = sg.game === 'nassau';
  const sideName = (s: 0 | 1) => result.sides[s].map((id) => shortName(view.players[sg.players.indexOf(id)], meId)).join(' & ');
  return (
    <Animated.View entering={animate ? FadeInDown.duration(500).delay(150) : undefined}>
      <ContourPlate style={{ gap: space.sm }}>
        <Text style={plateText.kicker}>{gameName(sg.game)} · {sg.basis}</Text>
        <Animated.View entering={animate ? popIn(560, { from: 0.5, duration: 520 }) : undefined} accessibilityLabel={who.map((p) => shortName(p, meId)).join(' and ')}>
          {animate ? <Burst delay={600} /> : null}
          <Faces players={who} size={who.length > 2 ? size * 0.7 : size} />
        </Animated.View>
        <Animated.Text entering={animate ? FadeInDown.duration(320).delay(860) : undefined} style={plateText.big}>{headline(view)}</Animated.Text>
        {nassau ? (
          <View style={styles.three}>
            {(['Front', 'Back', '18'] as const).map((label, i) => {
              const s = result.segments[i];
              return (
                <View key={label} style={styles.col}>
                  <Text style={plateText.kicker}>{label}</Text>
                  <Text style={styles.colText} numberOfLines={2}>{s.up === 0 ? 'Halved' : `${sideName(s.up > 0 ? 0 : 1)} ${segmentText(s)}`}</Text>
                </View>
              );
            })}
          </View>
        ) : null}
      </ContourPlate>
    </Animated.View>
  );
}

/** The full table on the result screen, filling in one row at a time. Match and Nassau have nothing to rank. */
export function SideGameStandings({ view, meId }: { view: SideGameView; meId: string }) {
  if (view.result.segments.length) return null;
  return (
    <Animated.View entering={FadeIn.duration(300).delay(1100)} style={styles.board}>
      {sideStandings(view.result).map((row, n) => {
        const p = view.players[view.sg.players.indexOf(row.id)];
        return (
          <Animated.View key={row.id} entering={FadeInRight.duration(280).delay(1200 + n * 170)} style={[styles.row, n > 0 && styles.rule]}>
            <Text style={styles.place}>{row.place}</Text>
            <RingAvatar player={p} size={30} color={palettes.light.goldSoft} />
            <Text style={styles.name} numberOfLines={1}>{shortName(p, meId)}</Text>
            <CountUp value={row.total} style={styles.total} duration={1300 + n * 170} />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

/** A ring of sparks behind the winner, with the success buzz. */
function Burst({ delay }: { delay: number }) {
  const still = useReducedMotion();
  useEffect(() => {
    const t = setTimeout(() => haptics.success(), delay);
    return () => clearTimeout(t);
  }, [delay]);
  if (still) return null;
  return (
    <View style={styles.burst} pointerEvents="none">
      {Array.from({ length: 14 }, (_, i) => <Spark key={i} i={i} delay={delay} />)}
    </View>
  );
}

function Spark({ i, delay }: { i: number; delay: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(delay, withTiming(1, { duration: 750, easing: Easing.out(Easing.cubic) }));
  }, [t, delay]);
  const angle = (i / 14) * Math.PI * 2;
  const reach = 60 + (i % 3) * 20;
  const style = useAnimatedStyle(() => ({
    opacity: t.value === 0 ? 0 : 1 - t.value,
    transform: [{ translateX: Math.cos(angle) * reach * t.value }, { translateY: Math.sin(angle) * reach * t.value }, { scale: 1 - 0.7 * t.value }],
  }));
  return <Animated.View style={[styles.spark, style]} />;
}

const styles = themed(() => StyleSheet.create({
  burst: { position: 'absolute', left: '50%', top: '50%' },
  spark: { position: 'absolute', width: 7, height: 7, marginLeft: -3.5, marginTop: -3.5, borderRadius: 4, backgroundColor: palettes.light.goldSoft },
  three: { flexDirection: 'row', alignSelf: 'stretch', gap: space.sm, marginTop: space.xs, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(233,220,190,0.3)' },
  col: { flex: 1, alignItems: 'center', gap: 2 },
  colText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: palettes.light.onDark, textAlign: 'center' },
  board: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(233,220,190,0.3)', paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(233,220,190,0.2)' },
  place: { fontFamily: fonts.bodySemibold, fontSize: 13, color: palettes.light.goldSoft, width: 14 },
  name: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 15, color: palettes.light.onDark },
  total: { fontFamily: fonts.displayBold, fontSize: 22, color: palettes.light.onDark, fontVariant: ['tabular-nums'] },
}));
