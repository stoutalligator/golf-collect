/**
 * Hole map (free; docs/plan/hole-maps.md): one hole at a time on a full-screen map, tee at the bottom and green at
 * the top, with the flag at the centre of the green and your position with the yards to it. Tap or drag the map to
 * plan a shot. Opened from the scoring screen (`?hole=n&tee=id`, live location) and the course page (`?preview=1`:
 * no location, everything is measured from your tees), only for courses that have a map.
 *
 * The map is the whole screen; a compact header and a distance panel float over it as translucent forest controls
 * (always-dark chrome: onDark text, gold accents, the same in light and dark mode).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { HoleMap, shotOrigin, teeMarkerColor } from '@/components/hole-map';
import { Icon, type IconName } from '@/components/icons';
import { Tap } from '@/components/motion';
import { Button, Empty, Loading } from '@/components/ui';
import { useHoleMap } from '@/data/hole-maps';
import { lineYards, teeSpot, yardsBetween, type LngLat } from '@/domain/holeMap';
import { useLivePosition } from '@/lib/location';
import { shortCourseName } from '@/lib/names';
import { useCourse } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed } from '@/theme';

/**
 * A floating surface over the map: a soft shadow beneath (on an outer layer, since iOS clips shadows on clipped
 * views), and a sheen that catches the light at the top edge and fades down, with a hairline gold edge: light on glass.
 */
function Surface({ id, radius: r, fill, style, innerStyle, children }: { id: string; radius: number; fill: string; style?: object; innerStyle?: object; children?: React.ReactNode }) {
  return (
    <View style={[{ borderRadius: r }, shadow.float, style]}>
      <View style={[styles.surface, { borderRadius: r, backgroundColor: fill }, innerStyle]}>
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
          <Defs>
            <LinearGradient id={`sheen-${id}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.onDark} stopOpacity="0.16" />
              <Stop offset="0.06" stopColor={colors.onDark} stopOpacity="0.08" />
              <Stop offset="0.6" stopColor={colors.onDark} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="1" height="1" fill={`url(#sheen-${id})`} />
        </Svg>
        {children}
      </View>
    </View>
  );
}

/** A round translucent control over the map. */
function GlassButton({ name, label, onPress, size = 40, dim = false }: { name: IconName; label: string; onPress: () => void; size?: number; dim?: boolean }) {
  return (
    <Tap
      onPress={onPress}
      haptic="select"
      scaleTo={0.92}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: dim }}
      style={{ opacity: dim ? 0.6 : 1 }}
    >
      <Surface id={`btn-${name}`} radius={size / 2} fill={colors.mapGlass} innerStyle={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={name} size={18} color={colors.onDark} strokeWidth={1.7} />
      </Surface>
    </Tap>
  );
}

/**
 * One column of the distance panel: a fixed-height number row (number and unit on a shared baseline, centred in the
 * row) over a label. Both columns use the same row height, so their labels share one baseline and a smaller
 * secondary number sits centred, not low.
 */
function Readout({ yards, label, primary }: { yards: number; label: string; primary?: boolean }) {
  return (
    <View style={styles.readout}>
      <View style={styles.numberRow}>
        <Text style={primary ? styles.primary : styles.secondary} numberOfLines={1}>{yards}</Text>
        <Text style={primary ? styles.primaryUnit : styles.secondaryUnit}>yds</Text>
      </View>
      <Text style={[styles.label, primary && styles.labelPrimary]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</Text>
    </View>
  );
}

export default function HoleMapScreen() {
  const { courseId, hole: holeParam, tee: teeParam, preview } = useLocalSearchParams<{ courseId: string; hole?: string; tee?: string; preview?: string }>();
  const insets = useSafeAreaInsets();
  const { course } = useCourse(courseId);
  const { map, loading, failed, retry } = useHoleMap(courseId);
  const [n, setN] = useState(() => Math.max(1, Number(holeParam) || 1));
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Heights of the floating header and panel, so the hole is laid out in the open space between them.
  const [headerH, setHeaderH] = useState(140);
  const [panelH, setPanelH] = useState(100);
  const previewing = preview === '1';
  // Previewing from the course page doesn't use your location: distances are from your tees.
  const live = useLivePosition(!!map && !previewing);
  const here = previewing ? null : live;
  // A planned shot belongs to the hole it was planned on.
  const [plan, setPlan] = useState<{ hole: number; at: LngLat } | null>(null);

  if (loading) return <Loading label="Loading hole map…" />;
  if (failed) {
    return (
      <View style={[styles.state, { paddingTop: insets.top }]}>
        <Empty title="Couldn’t load the map" body="Check your connection. Once a course’s map has loaded, it works offline." />
        <Button label="Try again" variant="secondary" onPress={retry} />
      </View>
    );
  }
  if (!map) return <Empty title="No map for this course yet" body="Hole maps come from OpenStreetMap; this course hasn’t been mapped there." />;
  const count = map.holes.length;
  const hole = map.holes[(n - 1) % count];
  const info = course?.holes.find((h) => h.number === hole.number);
  // Your tees: the round's (`?tee=`), else the first on the card with hole yardages, else the first.
  const tee = course?.tees.find((t) => t.id === teeParam) ?? course?.tees.find((t) => t.yardages?.length) ?? course?.tees[0];
  const yards = tee?.yardages?.[hole.number - 1];
  // No yardage on the card: the hole's length measured along its line on the map.
  const measured = yards ? null : Math.round(lineYards(hole));
  const length = yards ?? measured ?? 0;
  const spot = teeSpot(hole, yards);
  const { from, isYou } = shotOrigin(hole, here, spot);
  const toPin = isYou ? Math.round(yardsBetween(from, hole.greenCenter)) : null;
  const target = plan?.hole === hole.number ? plan.at : null;
  const go = (d: number) => setN((x) => ((x - 1 + d + count) % count) + 1);
  const panelBottom = Math.max(insets.bottom, space.md);

  return (
    <View style={styles.root} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <StatusBar style="light" />
      {size.w > 0 ? (
        <HoleMap
          hole={hole}
          here={here}
          tee={spot}
          teeColor={teeMarkerColor(tee?.name)}
          target={target}
          onTarget={(at) => setPlan({ hole: hole.number, at })}
          width={size.w}
          height={size.h}
          insetTop={headerH}
          insetBottom={panelH + panelBottom}
          corner={0}
        />
      ) : null}

      {/* A light fade at the very top keeps the status bar and header legible over any part of the hole. */}
      <View pointerEvents="none" style={[styles.shade, { height: headerH + 24 }]}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
          <Defs>
            <LinearGradient id="mapTopShade" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.fairwayDeep} stopOpacity="0.6" />
              <Stop offset="1" stopColor={colors.fairwayDeep} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="1" height="1" fill="url(#mapTopShade)" />
        </Svg>
      </View>

      {/* Header: back · course and hole (with previous / next) · close; the hole's facts in one pill. */}
      <View style={[styles.header, { paddingTop: insets.top + 4 }]} onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
        <View style={styles.headerRow}>
          <GlassButton name="chevron-left" label="Back" onPress={() => router.back()} />
          <View style={styles.titleBlock}>
            {course ? <Text style={styles.course} numberOfLines={1}>{shortCourseName(course.name)}</Text> : null}
            <View style={styles.titleRow}>
              <Tap onPress={() => go(-1)} haptic="select" scaleTo={0.85} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous hole" style={styles.step}>
                <Icon name="chevron-left" size={16} color={colors.onDarkMuted} strokeWidth={1.8} />
              </Tap>
              <Text style={styles.title}>Hole {hole.number}</Text>
              <Tap onPress={() => go(1)} haptic="select" scaleTo={0.85} hitSlop={10} accessibilityRole="button" accessibilityLabel="Next hole" style={styles.step}>
                <Icon name="chevron-right" size={16} color={colors.onDarkMuted} strokeWidth={1.8} />
              </Tap>
            </View>
          </View>
          <GlassButton name="x" label="Close map" onPress={() => router.back()} />
        </View>
        {info || yards || tee ? (
          <Surface id="facts" radius={15} fill={colors.mapGlass} style={{ maxWidth: '100%' }} innerStyle={styles.facts}>
            {info ? <Text style={styles.fact}>Par {info.par}</Text> : null}
            {length ? (
              <>
                <View style={styles.rule} />
                <Text style={styles.fact}>{length} yds</Text>
              </>
            ) : null}
            {tee ? (
              <>
                <View style={styles.rule} />
                <View style={[styles.teeDot, { backgroundColor: teeMarkerColor(tee.name) }]} />
                <Text style={styles.fact} numberOfLines={1}>{tee.name}</Text>
              </>
            ) : null}
            {info ? (
              <>
                <View style={styles.rule} />
                <Text style={styles.fact}>HCP {info.handicap}</Text>
              </>
            ) : null}
          </Surface>
        ) : null}
      </View>

      <Text style={[styles.credit, { bottom: panelBottom + panelH + 8 }]}>© OpenStreetMap contributors</Text>

      {/* Distance panel: locate (back to your live distance) · primary distance | to the green · next hole. */}
      <Surface id="panel" radius={26} fill={colors.mapPanel} style={[styles.panelPos, { bottom: panelBottom }]} innerStyle={styles.panel}>
        <View onLayout={(e) => setPanelH(e.nativeEvent.layout.height + 18)}>
        <View style={styles.handle} />
        <View style={styles.panelRow}>
          <GlassButton name="crosshair" label={isYou ? 'Distance from your position' : 'Distance from your tees'} onPress={() => setPlan(null)} dim={!target} size={36} />
          <View style={styles.readouts}>
            {target ? (
              <>
                <Readout primary yards={Math.round(yardsBetween(from, target))} label={isYou ? 'From you' : 'From your tees'} />
                <View style={styles.divider} />
                <Readout yards={Math.round(yardsBetween(target, hole.greenCenter))} label="Left to the green" />
              </>
            ) : toPin !== null ? (
              <>
                <Readout primary yards={toPin} label="To the green" />
                <View style={styles.divider} />
                <Readout yards={length} label={measured ? 'Hole (measured)' : `Hole · ${tee?.name ?? ''}`} />
              </>
            ) : (
              <View style={styles.readout}>
                <Text style={styles.primary}>
                  {length}
                  <Text style={styles.primaryUnit}> yds</Text>
                </Text>
                <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                  {previewing || here ? 'Tap the map to plan a shot' : 'Turn on location for your distance'}
                </Text>
              </View>
            )}
          </View>
          <GlassButton name="flag" label="Next hole" onPress={() => go(1)} size={36} />
        </View>
        </View>
      </Surface>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.mapRough },
  state: { flex: 1, justifyContent: 'center', paddingHorizontal: space.lg, gap: space.lg, backgroundColor: colors.cream },
  shade: { position: 'absolute', top: 0, left: 0, right: 0 },

  header: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: space.lg, gap: space.sm, alignItems: 'center' },
  headerRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  titleBlock: { flex: 1, alignItems: 'center' },
  course: { fontFamily: fonts.bodySemibold, fontSize: 11, letterSpacing: 3, textTransform: 'uppercase', color: colors.gold },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38, color: colors.onDark },
  step: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, height: 30 },
  fact: { fontFamily: fonts.bodyMedium, fontSize: 12.5, color: colors.onDark, flexShrink: 1 },
  rule: { width: StyleSheet.hairlineWidth, height: 12, backgroundColor: colors.onDarkMuted },
  teeDot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: colors.onDark, marginRight: -3 },

  surface: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.mapGlassBorder },
  credit: { position: 'absolute', right: space.lg + 4, fontFamily: fonts.body, fontSize: 9.5, color: colors.onDarkMuted, backgroundColor: colors.mapGlass, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden' },

  panelPos: { position: 'absolute', left: space.md, right: space.md },
  panel: { paddingTop: 6, paddingBottom: 12, paddingHorizontal: 10 },
  handle: { alignSelf: 'center', width: 32, height: 3, borderRadius: 2, backgroundColor: colors.onDarkMuted, opacity: 0.45, marginBottom: 6 },
  panelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  // Bottom-aligned, so both labels sit on one line whatever the number sizes.
  // Two equal columns with the divider exactly between them.
  readouts: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  readout: { flex: 1, minWidth: 0, alignItems: 'center', paddingHorizontal: 5 },
  divider: { width: StyleSheet.hairlineWidth, height: 46, backgroundColor: colors.mapGlassBorder },
  // Same height in both columns: numbers centred in it, labels below on one baseline.
  numberRow: { height: 44, flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: 4 },
  primary: { fontFamily: fonts.display, fontSize: 36, lineHeight: 42, color: colors.onDark, fontVariant: ['tabular-nums'] },
  primaryUnit: { fontFamily: fonts.display, fontSize: 16, color: colors.onDark },
  // ~78% of the primary, muted.
  secondary: { fontFamily: fonts.display, fontSize: 28, lineHeight: 42, color: colors.onDarkMuted, fontVariant: ['tabular-nums'] },
  secondaryUnit: { fontFamily: fonts.display, fontSize: 13, color: colors.onDarkMuted },
  label: { fontFamily: fonts.bodyMedium, fontSize: 9, lineHeight: 12, letterSpacing: 0.6, textTransform: 'uppercase', color: colors.onDarkMuted, marginTop: 6 },
  labelPrimary: { color: colors.onDark },
}));
