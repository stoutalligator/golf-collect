/**
 * A course's hole map filling the screen, with a top card (hole, previous / next, yards to the front, middle and back
 * of the green) and whatever toolbar the screen puts underneath. Used over the scoring screen (the round's holes, with
 * live location) and by the map preview from the course page (`preview`: everything measured from your tees).
 *
 * On iPhone the map can be switched between our drawing and satellite imagery (remembered). Tap or drag the map to plan a shot. Yardage arcs are a small button at the edge, off until you want them.
 * Controls are always-dark translucent forest chrome: onDark text, the same in light and dark mode.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HoleMap, shotOrigin, teeMarkerColor } from '@/components/hole-map';
import { Icon, type IconName } from '@/components/icons';
import { Key } from '@/components/key';
import { Tap } from '@/components/motion';
import { SATELLITE, SatelliteMap } from '@/components/satellite-map';
import { useHoleMap } from '@/data/hole-maps';
import { greenReach, lineYards, teeSpot, yardsBetween, type LngLat } from '@/domain/holeMap';
import { useLivePosition } from '@/lib/location';
import { useCourse } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed } from '@/theme';

const VIEW_KEY = 'hole-map-view';

export function CourseMap({ courseId, holeNumber, shownNumber, teeId, preview = false, onPrev, onNext, toolbar }: {
  courseId: string;
  /** The hole on the course (the map's numbering). */
  holeNumber: number;
  /** The number to show for it, when the round counts it differently (nine holes played twice). */
  shownNumber?: number;
  teeId?: string;
  preview?: boolean;
  /** Undefined at the first / last hole. */
  onPrev?: () => void;
  onNext?: () => void;
  toolbar: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { course } = useCourse(courseId);
  const { map, loading, failed, retry } = useHoleMap(courseId);
  const live = useLivePosition(!!map && !preview);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // Heights of the floating card and toolbar, so the hole is laid out in the open space between them.
  const [topH, setTopH] = useState(150);
  const [bottomH, setBottomH] = useState(60);
  const [arcs, setArcs] = useState(false);
  // Drawn unless you've chosen satellite before: the drawing works with no signal.
  const [satellite, setSatellite] = useState(false);
  useEffect(() => {
    if (SATELLITE) AsyncStorage.getItem(VIEW_KEY).then((v) => setSatellite(v === 'satellite')).catch(() => {});
  }, []);
  const choose = (on: boolean) => {
    setSatellite(on);
    AsyncStorage.setItem(VIEW_KEY, on ? 'satellite' : 'drawn').catch(() => {});
  };
  // A planned shot belongs to the hole it was planned on.
  const [plan, setPlan] = useState<{ hole: number; at: LngLat } | null>(null);
  const bottom = Math.max(insets.bottom, space.md);

  const hole = map?.holes[(holeNumber - 1) % (map?.holes.length || 1)];
  const info = course?.holes.find((h) => h.number === hole?.number);
  // Your tees: the round's, else the first on the card with hole yardages, else the first.
  const tee = course?.tees.find((t) => t.id === teeId) ?? course?.tees.find((t) => t.yardages?.length) ?? course?.tees[0];

  let body: ReactNode = null;
  let card: ReactNode = null;
  if (!hole) {
    card = (
      <View style={styles.message}>
        <Text style={styles.messageText}>{loading ? 'Loading hole map…' : failed ? 'Couldn’t load the map. Once it has loaded it works offline.' : 'No map for this course yet.'}</Text>
        {failed ? (
          <Tap onPress={retry} haptic="tap" accessibilityRole="button" style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Tap>
        ) : null}
      </View>
    );
  } else {
    const yards = tee?.yardages?.[hole.number - 1];
    // No yardage on the card: the hole's length measured along its line on the map.
    const length = yards ?? Math.round(lineYards(hole));
    const spot = teeSpot(hole, yards);
    const here = preview ? null : live;
    const { from, isYou } = shotOrigin(hole, here, spot);
    const target = plan?.hole === hole.number ? plan.at : null;
    const reach = greenReach(hole, from);
    const middle = Math.round(reach?.middle ?? yardsBetween(from, hole.greenCenter));
    const source = isYou ? '' : ' from tees';

    const Ground = SATELLITE && satellite ? SatelliteMap : HoleMap;
    body = size.w > 0 ? (
      <Ground
        hole={hole}
        here={here}
        tee={spot}
        teeColor={teeMarkerColor(tee?.name)}
        target={target}
        onTarget={(at) => setPlan({ hole: hole.number, at })}
        arcs={arcs}
        width={size.w}
        height={size.h}
        insetTop={topH}
        insetBottom={bottomH + bottom}
        corner={0}
      />
    ) : null;

    card = (
      <>
        <View style={styles.cardRow}>
          <HoleArrow icon="chevron-left" label="Previous hole" onPress={onPrev} />
          <View style={styles.titleBlock}>
            <Text style={styles.title}>Hole {shownNumber ?? hole.number}</Text>
            <View style={styles.facts}>
              {info ? <Text style={styles.fact}>Par {info.par} ·</Text> : null}
              <Text style={styles.fact}>{length} yds</Text>
              {tee ? (
                <>
                  <Text style={styles.fact}>·</Text>
                  <View style={[styles.teeDot, { backgroundColor: teeMarkerColor(tee.name) }]} />
                  <Text style={styles.fact} numberOfLines={1}>{tee.name}</Text>
                </>
              ) : null}
              {info ? <Text style={styles.fact}>· HCP {info.handicap}</Text> : null}
            </View>
          </View>
          <HoleArrow icon="chevron-right" label="Next hole" onPress={onNext} />
        </View>
        <View style={styles.readouts}>
          {target ? (
            <>
              <Readout big yards={Math.round(yardsBetween(from, target))} label={isYou ? 'From you' : 'From your tees'} />
              <Readout big yards={Math.round(yardsBetween(target, hole.greenCenter))} label="Left to the green" />
              <Tap onPress={() => setPlan(null)} haptic="select" scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Clear planned shot" style={styles.clear}>
                <Icon name="x" size={16} color={colors.onDark} strokeWidth={2} />
              </Tap>
            </>
          ) : (
            <>
              {reach ? <Readout yards={Math.round(reach.front)} label="Front" /> : null}
              <Readout big yards={middle} label={`${reach ? 'Middle' : 'To the green'}${source}`} />
              {reach ? <Readout yards={Math.round(reach.back)} label="Back" /> : null}
            </>
          )}
        </View>
      </>
    );
  }

  return (
    <View style={styles.root} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <StatusBar style="light" />
      {body}

      <View style={[styles.card, { top: insets.top + 4 }]} onLayout={(e) => setTopH(e.nativeEvent.layout.height + insets.top + 4)}>
        {card}
      </View>

      {hole ? (
        <>
          <Tap onPress={() => setArcs((a) => !a)} haptic="select" scaleTo={0.9} hitSlop={8} accessibilityRole="button" accessibilityLabel="Yardage arcs" accessibilityState={{ selected: arcs }} style={[styles.arcs, { top: insets.top + 4 + (topH - insets.top) + 6 }, arcs && styles.arcsOn]}>
            <Text style={[styles.arcsText, arcs && { color: colors.fairwayDeep }]}>150</Text>
          </Tap>
          {SATELLITE ? (
            <View style={[styles.views, { top: topH + 6 }]} accessibilityRole="tablist">
              {([['Drawn', false], ['Satellite', true]] as const).map(([name, on]) => (
                <Tap key={name} onPress={() => choose(on)} haptic={satellite === on ? 'none' : 'select'} scaleTo={0.94} hitSlop={6} accessibilityRole="tab" accessibilityState={{ selected: satellite === on }} style={[styles.view, satellite === on && styles.viewOn]}>
                  <Text style={[styles.viewText, satellite === on && { color: colors.fairwayDeep }]}>{name}</Text>
                </Tap>
              ))}
            </View>
          ) : null}
          <Text style={[styles.credit, { bottom: bottom + bottomH + 8 }]}>© OpenStreetMap contributors</Text>
        </>
      ) : null}

      <View style={[styles.toolbar, { bottom }]} onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
        {toolbar}
      </View>
    </View>
  );
}

/** A cream key in the toolbar under the map. With `iconOnly` the label is just for screen readers. */
export function MapButton({ icon, label, onPress, iconOnly = false }: { icon: IconName; label: string; onPress: () => void; iconOnly?: boolean }) {
  return (
    <Key onMap label={label} onPress={onPress} style={[styles.button, iconOnly ? styles.buttonSmall : styles.buttonWide]}>
      <Icon name={icon} size={19} color={colors.fairwayDeep} strokeWidth={1.9} />
      {iconOnly ? null : <Text style={styles.buttonText} numberOfLines={1}>{label}</Text>}
    </Key>
  );
}

function HoleArrow({ icon, label, onPress }: { icon: 'chevron-left' | 'chevron-right'; label: string; onPress?: () => void }) {
  return (
    <Key onMap label={label} onPress={onPress} disabled={!onPress} radius={14} style={styles.arrow}>
      <Icon name={icon} size={22} color={colors.fairwayDeep} strokeWidth={2.2} />
    </Key>
  );
}

function Readout({ yards, label, big = false }: { yards: number; label: string; big?: boolean }) {
  return (
    <View style={styles.readout}>
      <Text style={[styles.yards, big && styles.yardsBig]}>{yards}</Text>
      <Text style={styles.label} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{label}</Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.mapRough },
  card: { position: 'absolute', left: space.md, right: space.md, padding: 10, borderRadius: 26, backgroundColor: colors.mapPanel, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.mapGlassBorder, ...shadow.float },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  titleBlock: { flex: 1, alignItems: 'center' },
  title: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.onDark },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  fact: { fontFamily: fonts.bodyMedium, fontSize: 11.5, color: colors.onDarkMuted, flexShrink: 1 },
  teeDot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.onDark },
  arrow: { width: 48, height: 48 },
  readouts: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 8, paddingTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.mapGlassBorder },
  readout: { flex: 1, alignItems: 'center' },
  yards: { fontFamily: fonts.display, fontSize: 24, lineHeight: 34, color: colors.onDarkMuted, fontVariant: ['tabular-nums'] },
  yardsBig: { fontSize: 38, lineHeight: 44, color: colors.onDark },
  label: { fontFamily: fonts.bodySemibold, fontSize: 9, letterSpacing: 0.8, textTransform: 'uppercase', color: colors.onDarkMuted },
  clear: { width: 32, height: 32, borderRadius: 16, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.mapGlassBorder },
  arcs: { position: 'absolute', right: space.md + 2, width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mapGlass, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.mapGlassBorder },
  views: { position: 'absolute', left: space.md + 2, flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: colors.mapGlass, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.mapGlassBorder },
  view: { height: 30, paddingHorizontal: 12, borderRadius: radius.pill, justifyContent: 'center' },
  viewOn: { backgroundColor: colors.onDark },
  viewText: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.onDark },
  arcsOn: { backgroundColor: colors.onDark },
  arcsText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.onDark, fontVariant: ['tabular-nums'] },
  credit: { position: 'absolute', right: space.lg + 4, fontFamily: fonts.body, fontSize: 9.5, color: colors.onDarkMuted, backgroundColor: colors.mapGlass, paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, overflow: 'hidden' },
  toolbar: { position: 'absolute', left: space.md, right: space.md, flexDirection: 'row', gap: space.sm },
  button: { height: 54, flexDirection: 'row', gap: 8, ...shadow.float },
  buttonSmall: { width: 66 },
  buttonWide: { flex: 1 },
  buttonText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.fairwayDeep },
  message: { alignItems: 'center', gap: space.sm, padding: space.md },
  messageText: { fontFamily: fonts.bodyMedium, fontSize: 14, textAlign: 'center', color: colors.onDark },
  retry: { paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: colors.onDark },
  retryText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairwayDeep },
}));
