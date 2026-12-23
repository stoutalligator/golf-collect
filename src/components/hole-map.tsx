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
import Svg, { Circle, Defs, Ellipse, G, Line, Path, Pattern, Polygon, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { clampToView, holeView, NEAR_HOLE_YARDS, yardsBetween, yardsFromLine, type HoleMapShapes, type LngLat } from '@/domain/holeMap';
import type { LatLng } from '@/domain/geo';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, shadow, themed } from '@/theme';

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

const CHIP_W = 96;

/**
 * The ground: rough, fairways, water, tees, the green and bunkers, drawn with some depth. A speckled rough; each
 * fairway raised on a soft shadow with mowing stripes across the line of play where it lies; speckled sand with a shaded
 * lip; rippled water with a sandy edge; a fringe collar round a gently domed green. Everything is a vector pattern from
 * theme colours. (Painted tiles were tried and set aside: assets/map-textures/README.md.)
 */
function Ground({ hole, v, pts, green, width, height, corner }: { hole: HoleMapShapes; v: (p: LngLat) => [number, number]; pts: (ring: LngLat[]) => string; green: [number, number]; width: number; height: number; corner: number }) {
  const id = (name: string) => `${name}-${hole.number}`;
  const shift = (ring: LngLat[], dx: number, dy: number) => pts(ring).split(' ').map((p) => p.split(',').map(Number)).map(([x, y]) => `${x + dx},${y + dy}`).join(' ');
  const playing = hole.line.map(v);
  const stripeAngle = (ring: LngLat[]) => {
    const [cx, cy] = ring.map(v).reduce(([ax, ay], [x, y]) => [ax + x / ring.length, ay + y / ring.length], [0, 0]);
    let best = Infinity, angle = 0;
    for (let i = 1; i < playing.length; i++) {
      const [ax, ay] = playing[i - 1], [bx, by] = playing[i];
      const d = Math.hypot((ax + bx) / 2 - cx, (ay + by) / 2 - cy);
      if (d < best) { best = d; angle = (Math.atan2(bx - ax, ay - by) * 180) / Math.PI; }
    }
    return Math.round(angle);
  };
  return (
    <>
      <Defs>
        {hole.fairways.map((r, i) => (
          <Pattern key={i} id={id(`fairway${i}`)} patternUnits="userSpaceOnUse" width={30} height={24} patternTransform={`rotate(${stripeAngle(r)})`}>
            <Rect width={30} height={24} fill={colors.mapFairway} />
            <Rect width={30} height={12} fill={colors.mapFairwayStripe} />
          </Pattern>
        ))}
        <Pattern id={id('rough')} patternUnits="userSpaceOnUse" width={14} height={14}>
          <Rect width={14} height={14} fill={colors.mapRough} />
          <Circle cx={3} cy={4} r={1.3} fill={colors.mapRoughDot} />
          <Circle cx={10} cy={11} r={1.7} fill={colors.mapRoughDot} />
          <Circle cx={11} cy={3} r={0.8} fill={colors.fairwayDeep} opacity={0.2} />
        </Pattern>
        <RadialGradient id={id('dome')} cx="0.5" cy="0.5" r="0.6">
          <Stop offset="0" stopColor={colors.white} stopOpacity="0.22" />
          <Stop offset="1" stopColor={colors.fairwayDeep} stopOpacity="0.1" />
        </RadialGradient>
        <Pattern id={id('green')} patternUnits="userSpaceOnUse" width={width} height={10}>
          <Rect width={width} height={10} fill={colors.mapGreen} />
          <Rect width={width} height={5} fill={colors.white} opacity={0.07} />
        </Pattern>
        <Pattern id={id('sand')} patternUnits="userSpaceOnUse" width={6} height={6}>
          <Rect width={6} height={6} fill={colors.mapSand} />
          <Circle cx={1.5} cy={2} r={0.6} fill={colors.inkMuted} opacity={0.22} />
          <Circle cx={4.5} cy={4.6} r={0.5} fill={colors.white} opacity={0.5} />
        </Pattern>
        <Pattern id={id('water')} patternUnits="userSpaceOnUse" width={24} height={10}>
          <Rect width={24} height={10} fill={colors.mapWater} />
          <Path d="M0 6 Q6 3 12 6 T24 6" stroke={colors.white} strokeOpacity={0.35} strokeWidth={1} fill="none" />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} rx={corner} fill={`url(#${id('rough')})`} />
      <G>
        {hole.fairways.map((r, i) => (
          <G key={`f${i}`}>
            <Polygon points={shift(r, 3, 5)} fill={colors.fairwayDeep} opacity={0.28} />
            <Polygon points={pts(r)} fill={`url(#${id(`fairway${i}`)})`} stroke={colors.mapGreen} strokeOpacity={0.45} strokeWidth={1.5} strokeLinejoin="round" />
          </G>
        ))}
        {hole.water.map((r, i) => (
          <G key={`w${i}`}>
            <Polygon points={pts(r)} fill="none" stroke={colors.mapSand} strokeOpacity={0.5} strokeWidth={5} strokeLinejoin="round" />
            <Polygon points={pts(r)} fill={`url(#${id('water')})`} />
          </G>
        ))}
        {hole.tees.map((r, i) => (
          <G key={`t${i}`}>
            <Polygon points={shift(r, 2, 3)} fill={colors.fairwayDeep} opacity={0.25} />
            <Polygon points={pts(r)} fill={colors.mapTee} stroke={colors.mapGreen} strokeOpacity={0.5} strokeWidth={1} />
          </G>
        ))}
        {hole.green ? (
          <>
            {/* Soft shadow, then the collar (a ring of fringe), then the putting surface. */}
            <Polygon points={shift(hole.green, 3, 5)} fill={colors.fairwayDeep} opacity={0.3} />
            <Polygon points={pts(hole.green)} fill={colors.mapCollar} stroke={colors.mapCollar} strokeWidth={9} strokeLinejoin="round" />
            <Polygon points={pts(hole.green)} fill={`url(#${id('green')})`} stroke={colors.white} strokeOpacity={0.3} strokeWidth={1} />
            <Polygon points={pts(hole.green)} fill={`url(#${id('dome')})`} />
          </>
        ) : (
          <Circle cx={green[0]} cy={green[1]} r={14} fill={`url(#${id('green')})`} />
        )}
        {hole.bunkers.map((r, i) => (
          <G key={`b${i}`}>
            {/* A shaded lip on the far side, then the sand. */}
            <Polygon points={shift(r, 0, -1.5)} fill={colors.fairwayDeep} opacity={0.22} />
            <Polygon points={pts(r)} fill={`url(#${id('sand')})`} />
          </G>
        ))}
      </G>
    </>
  );
}

/** Shared with the satellite view (satellite-map.ios.tsx), which frames and marks the hole the same way. */
export interface HoleMapProps {
  hole: HoleMapShapes;
  /** Space covered by overlays (header, bottom card) when the map runs full screen: the hole is laid out between. */
  insetTop?: number;
  insetBottom?: number;
  /** Corner radius of the map (0 when it fills the screen). */
  corner?: number;
  /** Live position; null/undefined when previewing (lines then start at your tees). */
  here?: LatLng | null;
  tee: LngLat;
  teeColor: string;
  /** Yardage arcs at 100, 150 and 200 yards from the centre of the green. */
  arcs?: boolean;
  /** A planned shot's landing spot. */
  target?: LngLat | null;
  onTarget?: (p: LngLat) => void;
  width: number;
  height: number;
}

export function HoleMap({ hole, here, tee, teeColor, target, onTarget, width, height, insetTop = 0, insetBottom = 0, corner = 18, arcs = false }: HoleMapProps) {
  const { from, isYou } = shotOrigin(hole, here, tee);
  const view = holeView(hole, width, height, { tee, top: insetTop + 56, bottom: insetBottom + 44 });
  const v = (p: LngLat) => view.toView(p);
  const pts = (ring: LngLat[]) => ring.map((p) => v(p).map((n) => n.toFixed(1)).join(',')).join(' ');
  const [fx, fy] = v(hole.greenCenter);
  const line = hole.line.map((p, i) => `${i ? 'L' : 'M'}${v(p).map((n) => n.toFixed(1)).join(' ')}`).join(' ');
  const raw = isYou ? v(from) : null;
  // Kept in the visible band between the overlays.
  const band = height - insetTop - insetBottom;
  const pos = raw ? (({ at, clamped }) => ({ at: [at[0], at[1] + insetTop] as [number, number], clamped }))(clampToView([raw[0], raw[1] - insetTop], width, band, 22)) : null;
  const you = pos?.at ?? null;
  // Off the map: an arrow from the edge dot toward where you really are.
  const arrow = pos?.clamped && raw && you ? Math.atan2(raw[1] - you[1], raw[0] - you[0]) : null;
  const [tx, ty] = v(tee);
  // Where the lines start on screen: your dot, or your tees.
  const start: [number, number] = you ?? [tx, ty];
  const aim = target ? v(target) : null;
  // Arcs that fit between your tees and the green, curving round the flag.
  const holeYards = yardsBetween(tee, hole.greenCenter);
  const perYard = holeYards ? Math.hypot(tx - fx, ty - fy) / holeYards : 0;
  const rings = arcs ? [100, 150, 200].filter((n) => n < holeYards - 20).map((n) => {
    const r = n * perYard;
    const dx = Math.min(r * 0.9, width / 2 - 30, 100);
    return { n, r, dx, dy: Math.sqrt(r * r - dx * dx) };
  }) : [];

  // Distances shown on the map: start → target → flag with a plan, start → flag when you're on the hole.
  // A chip sits at the middle of its segment; a segment too short on screen to hold one without covering the
  // markers at its ends gets none (the distance panel shows the same number).
  const roomy = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1]) >= 90;
  const chips: { at: [number, number]; yards: number }[] = (aim && target
    ? [
        { from: start, to: aim, yards: Math.round(yardsBetween(from, target)) },
        { from: aim, to: [fx, fy] as [number, number], yards: Math.round(yardsBetween(target, hole.greenCenter)) },
      ]
    : isYou && you
      ? [{ from: you, to: [fx, fy] as [number, number], yards: Math.round(yardsBetween(from, hole.greenCenter)) }]
      : []
  ).filter((c) => roomy(c.from, c.to)).map((c) => ({ at: [(c.from[0] + c.to[0]) / 2, (c.from[1] + c.to[1]) / 2], yards: c.yards }));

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
        <Ground hole={hole} v={v} pts={pts} green={[fx, fy]} width={width} height={height} corner={corner} />
        {rings.map(({ n, r, dx, dy }) => (
          <G key={n}>
            <Path d={`M${fx - dx} ${fy + dy} A${r} ${r} 0 0 0 ${fx + dx} ${fy + dy}`} fill="none" stroke={colors.white} strokeOpacity={0.55} strokeWidth={1.2} strokeDasharray="2 5" />
            <SvgText x={fx + dx + 3} y={fy + dy} fontSize={10} fontFamily={fonts.bodySemibold} fill={colors.white} opacity={0.85}>{n}</SvgText>
          </G>
        ))}
        {/* The playing line, faint; out of the way while you plan a shot. */}
        {aim ? null : <Path d={line} stroke={colors.white} strokeOpacity={0.4} strokeWidth={1.5} strokeDasharray="3 7" fill="none" />}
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
        <Ellipse cx={fx + 3} cy={fy + 1} rx={7} ry={2.5} fill={colors.fairwayDeep} opacity={0.35} />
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
        <View key={i} pointerEvents="none" style={[styles.chip, { left: Math.min(width - CHIP_W - 8, Math.max(8, c.at[0] - CHIP_W / 2)), top: Math.min(height - insetBottom - 40, Math.max(insetTop + 8, c.at[1] - 16)) }]}>
          <Text style={styles.chipText}>{c.yards}<Text style={styles.chipUnit}> yds</Text></Text>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  chip: { position: 'absolute', width: CHIP_W, alignItems: 'center', paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.onDark, ...shadow.floatSmall },
  chipText: { fontFamily: fonts.display, fontSize: 16, color: colors.fairwayDeep, fontVariant: ['tabular-nums'] },
  chipUnit: { fontFamily: fonts.body, fontSize: 12, color: colors.fairwayDeep },
}));
