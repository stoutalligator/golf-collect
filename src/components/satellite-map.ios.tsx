/**
 * A hole on Apple's satellite imagery with our own shapes faintly over it (fairways, water, green, bunkers, tees), the
 * flag, the shot lines and distances. Framed the same way as the drawn map (hole-map.tsx): your tee at the bottom, the
 * green at the top, fixed in place. Tap or drag to plan a shot. This is the only view on iPhone; the imagery needs a signal.
 */
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline, type Camera, type LatLng as Coordinate } from 'react-native-maps';

import { shotOrigin, type HoleMapProps } from '@/components/hole-map';
import { frame, holeView, yardsBetween, type LngLat } from '@/domain/holeMap';
import { haptics } from '@/lib/haptics';
import { colors, fonts, radius, shadow, themed } from '@/theme';

export const SATELLITE = true;

const at = ([longitude, latitude]: LngLat): Coordinate => ({ latitude, longitude });
const ring = (r: LngLat[]) => r.map(at);
const between = (a: LngLat, b: LngLat): LngLat => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

export function SatelliteMap({ hole, here, tee, teeColor, target, onTarget, width, height, insetTop = 0, insetBottom = 0, arcs = false }: HoleMapProps) {
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const { from, isYou } = shotOrigin(hole, here, tee);
  const view = holeView(hole, width, height, { tee, top: insetTop + 56, bottom: insetBottom + 44 });

  // Where the camera looks: the middle of the screen, turned so tee → green points up.
  const centre = view.fromView([width / 2, height / 2]);
  const [gx, gy] = frame(tee)(hole.greenCenter);
  const heading = ((Math.atan2(gx, gy) * 180) / Math.PI + 360) % 360;
  // Height above the ground that shows the same stretch as the drawn map (a first guess: MapKit looks down through
  // about 30°); corrected below against where the tee and green actually land.
  const spanMetres = yardsBetween(view.fromView([width / 2, 0]), view.fromView([width / 2, height])) * 0.9144;
  const camera: Camera = { center: at(centre), heading, pitch: 0, altitude: spanMetres / (2 * Math.tan(Math.PI / 12)) };

  // Re-aim only when the framing changes (another hole, tee or screen size), not when you move or plan a shot.
  const framing = `${hole.number}:${tee.join()}:${width}x${height}:${insetTop}:${insetBottom}`;
  const aim = useRef({ camera, tee, green: hole.greenCenter, wanted: 0 });
  useEffect(() => {
    const [a, b] = [view.toView(tee), view.toView(hole.greenCenter)];
    aim.current = { camera, tee, green: hole.greenCenter, wanted: Math.hypot(a[0] - b[0], a[1] - b[1]) };
  });
  useEffect(() => {
    if (!ready) return;
    let live = true;
    const { camera: first, tee: t, green, wanted } = aim.current;
    (async () => {
      let altitude = first.altitude!;
      for (let pass = 0; pass < 3 && live; pass++) {
        map.current?.setCamera({ ...first, altitude });
        await new Promise((done) => setTimeout(done, 200));
        if (!live || !map.current || !wanted) return;
        const [p, q] = await Promise.all([map.current.pointForCoordinate(at(t)), map.current.pointForCoordinate(at(green))]);
        const off = Math.hypot(p.x - q.x, p.y - q.y) / wanted;
        if (!Number.isFinite(off) || !off || Math.abs(off - 1) < 0.05) return;
        altitude *= off;
      }
    })().catch(() => {});
    return () => { live = false; };
  }, [ready, framing]);

  // Arcs at 100, 150 and 200 yards from the green, curving round it on your tee's side.
  const kx = frame(hole.greenCenter)([hole.greenCenter[0] + 1, hole.greenCenter[1]])[0];
  const ky = frame(hole.greenCenter)([hole.greenCenter[0], hole.greenCenter[1] + 1])[1];
  const back = ((heading + 180) * Math.PI) / 180;
  const holeYards = yardsBetween(tee, hole.greenCenter);
  const rings = arcs ? [100, 150, 200].filter((n) => n < holeYards - 20).map((n) => {
    const spread = Math.min(Math.PI / 3, 60 / n);
    const points = Array.from({ length: 17 }, (_, i): LngLat => {
      const a = back - spread + (spread * i) / 8;
      return [hole.greenCenter[0] + (n * Math.sin(a)) / kx, hole.greenCenter[1] + (n * Math.cos(a)) / ky];
    });
    return { n, points };
  }) : [];

  const distances: { id: string; spot: LngLat; yards: number }[] = target
    ? [
        { id: 'to', spot: between(from, target), yards: Math.round(yardsBetween(from, target)) },
        { id: 'on', spot: between(target, hole.greenCenter), yards: Math.round(yardsBetween(target, hole.greenCenter)) },
      ]
    : isYou ? [{ id: 'flag', spot: between(from, hole.greenCenter), yards: Math.round(yardsBetween(from, hole.greenCenter)) }] : [];

  const plan = (c: Coordinate, first: boolean) => {
    if (!onTarget) return;
    if (first) haptics.select();
    onTarget([c.longitude, c.latitude]);
  };
  const shapes = (list: LngLat[][], id: string, stroke: string, fill: string) =>
    list.map((r, i) => (r.length > 2 ? <Polygon key={`${hole.number}-${id}${i}`} coordinates={ring(r)} strokeColor={stroke} fillColor={fill} strokeWidth={1.5} /> : null));

  return (
    <MapView
      ref={map}
      style={{ width, height }}
      mapType="satellite"
      initialCamera={camera}
      onMapReady={() => setReady(true)}
      scrollEnabled={false}
      zoomEnabled={false}
      zoomTapEnabled={false}
      rotateEnabled={false}
      pitchEnabled={false}
      showsCompass={false}
      showsScale={false}
      showsPointsOfInterests={false}
      showsBuildings={false}
      // Apple's own marks have to stay visible, so they sit above the toolbar.
      legalLabelInsets={{ top: 0, left: 16, right: 0, bottom: insetBottom + 8 }}
      appleLogoInsets={{ top: 0, left: 16, right: 0, bottom: insetBottom + 24 }}
      onPress={(e) => plan(e.nativeEvent.coordinate, true)}
      onPanDrag={(e) => plan(e.nativeEvent.coordinate, false)}>
      {shapes(hole.fairways, 'fairway', colors.satFairway, colors.satFairwayFill)}
      {shapes(hole.water, 'water', colors.satWater, colors.satWaterFill)}
      {shapes(hole.green ? [hole.green] : [], 'green', colors.satGreen, colors.satGreenFill)}
      {shapes(hole.bunkers, 'bunker', colors.satSand, colors.satSandFill)}
      {shapes(hole.tees, 'tee', colors.satTee, colors.satTeeFill)}

      {rings.map(({ n, points }) => <Polyline key={`${hole.number}-arc${n}`} coordinates={ring(points)} strokeColor={colors.satTee} strokeWidth={1.5} lineDashPattern={[3, 6]} />)}
      {rings.map(({ n, points }) => (
        <Marker key={`${hole.number}-arclabel${n}`} coordinate={at(points[points.length - 1])}>
          <Text style={styles.arcText}>{n}</Text>
        </Marker>
      ))}

      {target ? (
        <>
          <Polyline coordinates={[at(from), at(target)]} strokeColor={colors.white} strokeWidth={2.5} />
          <Polyline coordinates={[at(target), at(hole.greenCenter)]} strokeColor={colors.white} strokeWidth={2} lineDashPattern={[6, 5]} />
        </>
      ) : isYou ? (
        <Polyline coordinates={[at(from), at(hole.greenCenter)]} strokeColor={colors.white} strokeWidth={2} lineDashPattern={[6, 5]} />
      ) : (
        <Polyline coordinates={ring(hole.line)} strokeColor={colors.satTee} strokeWidth={1.5} lineDashPattern={[3, 7]} />
      )}

      <Marker coordinate={at(tee)}>
        <View style={styles.tees}>
          <View style={[styles.teeMark, { backgroundColor: teeColor }]} />
          <View style={[styles.teeMark, { backgroundColor: teeColor }]} />
        </View>
      </Marker>
      {/* The flag's pole ends at the middle of this box, which is what sits on the green's centre. */}
      <Marker coordinate={at(hole.greenCenter)}>
        <View style={styles.flag}>
          <View style={styles.pole} />
          <View style={styles.pennant} />
          <View style={styles.cup} />
        </View>
      </Marker>
      {isYou ? (
        <Marker coordinate={at(from)}>
          <View style={styles.you} />
        </Marker>
      ) : null}
      {target ? (
        <Marker coordinate={at(target)}>
          <View style={styles.target}><View style={styles.targetDot} /></View>
        </Marker>
      ) : null}
      {distances.map((d) => (
        <Marker key={d.id} coordinate={at(d.spot)}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{d.yards}<Text style={styles.chipUnit}> yds</Text></Text>
          </View>
        </Marker>
      ))}
    </MapView>
  );
}

const styles = themed(() => StyleSheet.create({
  tees: { flexDirection: 'row', gap: 3 },
  teeMark: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: colors.white },
  flag: { width: 34, height: 56 },
  pole: { position: 'absolute', left: 16, top: 2, width: 2, height: 26, backgroundColor: colors.white },
  pennant: { position: 'absolute', left: 18, top: 2, width: 0, height: 0, borderTopWidth: 5, borderBottomWidth: 5, borderLeftWidth: 14, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: colors.pennant },
  cup: { position: 'absolute', left: 14, top: 25, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  you: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.slate, borderWidth: 3, borderColor: colors.white },
  target: { width: 26, height: 26, borderRadius: 13, borderWidth: 2.5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  targetDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  chip: { paddingHorizontal: 14, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: colors.onDark, ...shadow.floatSmall },
  chipText: { fontFamily: fonts.display, fontSize: 16, color: colors.fairwayDeep, fontVariant: ['tabular-nums'] },
  chipUnit: { fontFamily: fonts.body, fontSize: 12, color: colors.fairwayDeep },
  arcText: { fontFamily: fonts.bodySemibold, fontSize: 10, color: colors.white },
}));
