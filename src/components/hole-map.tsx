/**
 * An illustrated map of one hole (docs/plan/hole-maps.md): rough, fairways, water, bunkers, tees and the green from
 * OpenStreetMap shapes, rotated so your tee is centred at the bottom and the green centred at the top, with markers in
 * your tee colour, the flag at the centre of the green, and the player's position (when they're on or near this hole)
 * with a line to the flag. A position off the drawn area sits at the edge, pointing the way to you.
 *
 * Plan a shot: tap or drag anywhere on the hole to drop a target. Lines run from where you're hitting (you when you're
 * on the hole, else your tees) to the target and on to the flag, each with its yards.
 */
import { StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Rect } from 'react-native-svg';

import { clampToView, holeView, NEAR_HOLE_YARDS, yardsBetween, yardsFromLine, type HoleMapShapes, type LngLat } from '@/domain/holeMap';
import type { LatLng } from '@/domain/geo';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, themed } from '@/theme';

/** Marker colour for a tee by its name ("Blue", "Gold/White" → the first colour named); white when unknown. */
export function teeMarkerColor(name?: string): string {
  const n = (name ?? '').toLowerCase();
  const found = ([['blue', colors.teeBlue], ['white', colors.teeWhite], ['red', colors.teeRed], ['gold', colors.teeGold], ['yellow', colors.teeGold], ['black', colors.teeBlack], ['green', colors.teeGreen], ['silver', colors.teeSilver]] as const)
    .map(([k, c]) => ({ i: n.indexOf(k), c }))
    .filter((x) => x.i >= 0)
    .sort((a, b) => a.i - b.i)[0];
  return found?.c ?? colors.teeWhite;
}

/** Where a shot is played from: you when you're on or near the hole, else your tees. */
export function shotOrigin(hole: HoleMapShapes, here: LatLng | null | undefined, tee: LngLat): { from: LngLat; isYou: boolean } {
  const me: LngLat | undefined = here ? [here.lng, here.lat] : undefined;
  return me && yardsFromLine(hole, me) <= NEAR_HOLE_YARDS ? { from: me, isYou: true } : { from: tee, isYou: false };
}

const CHIP_W = 84;

export function HoleMap({ hole, here, tee, teeColor, target, onTarget, width, height }: {
  hole: HoleMapShapes;
  /** Live position; null/undefined when previewing (lines then start at your tees). */
  here?: LatLng | null;
  tee: LngLat;
  teeColor: string;
  /** A planned shot's landing spot. */
  target?: LngLat | null;
  onTarget?: (p: LngLat) => void;
  width: number;
  height: number;
}) {
  const { from, isYou } = shotOrigin(hole, here, tee);
  const view = holeView(hole, width, height, { tee });
  const v = (p: LngLat) => view.toView(p);
  const pts = (ring: LngLat[]) => ring.map((p) => v(p).map((n) => n.toFixed(1)).join(',')).join(' ');
  const [fx, fy] = v(hole.greenCenter);
  const line = hole.line.map((p, i) => `${i ? 'L' : 'M'}${v(p).map((n) => n.toFixed(1)).join(' ')}`).join(' ');
  const raw = isYou ? v(from) : null;
  const pos = raw ? clampToView(raw, width, height, 22) : null;
  const you = pos?.at ?? null;
  // Off the map: an arrow from the edge dot toward where you really are.
  const arrow = pos?.clamped && raw && you ? Math.atan2(raw[1] - you[1], raw[0] - you[0]) : null;
  const [tx, ty] = v(tee);
  // Where the lines start on screen: your dot, or your tees.
  const start: [number, number] = you ?? [tx, ty];
  const aim = target ? v(target) : null;

  // Distances shown on the map: start → target → flag with a plan, start → flag when you're on the hole.
  const chips: { at: [number, number]; yards: number }[] = aim && target
    ? [
        { at: [(start[0] + aim[0]) / 2, (start[1] + aim[1]) / 2], yards: Math.round(yardsBetween(from, target)) },
        { at: [(aim[0] + fx) / 2, (aim[1] + fy) / 2], yards: Math.round(yardsBetween(target, hole.greenCenter)) },
      ]
    : isYou && you
      ? [{ at: [(you[0] + fx) / 2, (you[1] + fy) / 2], yards: Math.round(yardsBetween(from, hole.greenCenter)) }]
      : [];

  const place = (e: GestureResponderEvent, first: boolean) => {
    if (!onTarget) return;
    const x = Math.min(width - 8, Math.max(8, e.nativeEvent.locationX));
    const y = Math.min(height - 8, Math.max(8, e.nativeEvent.locationY));
    if (first) haptics.select();
    onTarget(view.fromView([x, y]));
  };

  return (
    <View style={{ width, height }}>
      <Svg width={width} height={height}>
        <Rect x={0} y={0} width={width} height={height} rx={18} fill={colors.mapRough} />
        <G>
          {hole.fairways.map((r, i) => <Polygon key={`f${i}`} points={pts(r)} fill={colors.mapFairway} />)}
          {hole.water.map((r, i) => <Polygon key={`w${i}`} points={pts(r)} fill={colors.mapWater} />)}
          {hole.tees.map((r, i) => <Polygon key={`t${i}`} points={pts(r)} fill={colors.mapTee} stroke={colors.mapFairway} strokeWidth={1} />)}
          {hole.green ? <Polygon points={pts(hole.green)} fill={colors.mapGreen} stroke={colors.mapFairway} strokeWidth={1.5} /> : <Circle cx={fx} cy={fy} r={14} fill={colors.mapGreen} />}
          {hole.bunkers.map((r, i) => <Polygon key={`b${i}`} points={pts(r)} fill={colors.mapSand} />)}
        </G>
        {/* The playing line, faint. */}
        <Path d={line} stroke={colors.white} strokeOpacity={0.55} strokeWidth={1.5} strokeDasharray="4 6" fill="none" />
        {/* Your tees: a pair of markers in the tee colour. */}
        <Rect x={tx - 17} y={ty - 9} width={34} height={18} rx={9} fill={colors.fairwayDeep} opacity={0.35} />
        <Circle cx={tx - 7} cy={ty} r={5.5} fill={teeColor} stroke={colors.white} strokeWidth={1.5} />
        <Circle cx={tx + 7} cy={ty} r={5.5} fill={teeColor} stroke={colors.white} strokeWidth={1.5} />
        {/* The shot lines: start → target → flag with a plan, else you → flag. */}
        {aim ? (
          <>
            <Line x1={start[0]} y1={start[1]} x2={aim[0]} y2={aim[1]} stroke={colors.white} strokeWidth={2.5} />
            <Line x1={aim[0]} y1={aim[1]} x2={fx} y2={fy} stroke={colors.white} strokeWidth={2} strokeDasharray="6 5" />
          </>
        ) : you ? (
          <Line x1={you[0]} y1={you[1]} x2={fx} y2={fy} stroke={colors.white} strokeWidth={2} strokeDasharray="6 5" />
        ) : null}
        {/* Flag at the centre of the green. */}
        <Line x1={fx} y1={fy} x2={fx} y2={fy - 26} stroke={colors.white} strokeWidth={2} />
        <Polygon points={`${fx},${fy - 26} ${fx + 15},${fy - 21} ${fx},${fy - 16}`} fill={colors.pennant} />
        <Circle cx={fx} cy={fy} r={2.5} fill={colors.white} />
        {/* The target: a ring where the shot lands. */}
        {aim ? (
          <>
            <Circle cx={aim[0]} cy={aim[1]} r={16} fill={colors.white} opacity={0.22} />
            <Circle cx={aim[0]} cy={aim[1]} r={11} fill="none" stroke={colors.white} strokeWidth={2.5} />
            <Circle cx={aim[0]} cy={aim[1]} r={3} fill={colors.white} />
          </>
        ) : null}
        {you ? (
          <>
            {arrow !== null ? (
              <Polygon
                points={[[17, 0], [9, -6], [9, 6]].map(([x, y]) => `${(you[0] + x * Math.cos(arrow) - y * Math.sin(arrow)).toFixed(1)},${(you[1] + x * Math.sin(arrow) + y * Math.cos(arrow)).toFixed(1)}`).join(' ')}
                fill={colors.slate}
              />
            ) : (
              <Circle cx={you[0]} cy={you[1]} r={13} fill={colors.slate} opacity={0.25} />
            )}
            <Circle cx={you[0]} cy={you[1]} r={7} fill={colors.slate} stroke={colors.white} strokeWidth={2.5} />
          </>
        ) : null}
      </Svg>
      {/* Touch layer for planning (under the distance chips, which ignore touches). */}
      {onTarget ? (
        <View
          style={StyleSheet.absoluteFill}
          onStartShouldSetResponder={() => true}
          onMoveShouldSetResponder={() => true}
          onResponderTerminationRequest={() => false}
          onResponderGrant={(e) => place(e, true)}
          onResponderMove={(e) => place(e, false)}
          accessibilityRole="adjustable"
          accessibilityLabel="Hole map. Tap or drag to plan a shot."
        />
      ) : null}
      {chips.map((c, i) => (
        <View key={i} pointerEvents="none" style={[styles.chip, { left: Math.min(width - CHIP_W - 8, Math.max(8, c.at[0] - CHIP_W / 2)), top: Math.min(height - 36, Math.max(8, c.at[1] - 14)) }]}>
          <Text style={styles.chipText}>{c.yards} yds</Text>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  chip: { position: 'absolute', width: CHIP_W, alignItems: 'center', paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.fairwayDeep },
  chipText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.onDark, fontVariant: ['tabular-nums'] },
}));
