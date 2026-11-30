/**
 * Hole map (free; docs/plan/hole-maps.md): one hole at a time, tee at the bottom and green at the top, with the flag
 * at the centre of the green and your position with the yards to it. Tap or drag the map to plan a shot. Opened from
 * the scoring screen (`?hole=n&tee=id`, live location) and the course page (`?preview=1`: no location, everything is
 * measured from your tees), only for courses that have a map.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HoleMap, shotOrigin, teeMarkerColor } from '@/components/hole-map';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { Button, Empty, IconButton, Loading } from '@/components/ui';
import { useHoleMap } from '@/data/hole-maps';
import { lineYards, teeSpot, yardsBetween, type LngLat } from '@/domain/holeMap';
import { useLivePosition } from '@/lib/location';
import { shortCourseName } from '@/lib/names';
import { useCourse } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

export default function HoleMapScreen() {
  const { courseId, hole: holeParam, tee: teeParam, preview } = useLocalSearchParams<{ courseId: string; hole?: string; tee?: string; preview?: string }>();
  const insets = useSafeAreaInsets();
  const { course } = useCourse(courseId);
  const { map, loading, failed, retry } = useHoleMap(courseId);
  const [n, setN] = useState(() => Math.max(1, Number(holeParam) || 1));
  const [size, setSize] = useState({ w: 0, h: 0 });
  const previewing = preview === '1';
  // Previewing from the course page doesn't use your location: distances are from your tees.
  const live = useLivePosition(!!map && !previewing);
  const here = previewing ? null : live;
  // A planned shot belongs to the hole it was planned on.
  const [plan, setPlan] = useState<{ hole: number; at: LngLat } | null>(null);

  if (loading) return <Loading label="Loading hole map…" />;
  if (failed) {
    return (
      <View style={[styles.root, styles.center, { paddingTop: insets.top }]}>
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
  const spot = teeSpot(hole, yards);
  const { from, isYou } = shotOrigin(hole, here, spot);
  const toPin = isYou ? Math.round(yardsBetween(from, hole.greenCenter)) : null;
  const target = plan?.hole === hole.number ? plan.at : null;
  const go = (d: number) => setN((x) => ((x - 1 + d + count) % count) + 1);

  return (
    <View style={[styles.root, { paddingTop: insets.top + space.xs }]}>
      <View style={styles.header}>
        <IconButton name="chevron-left" label="Back" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>Hole {hole.number}</Text>
          <Text style={styles.sub} numberOfLines={1}>
            {[course ? shortCourseName(course.name) : null, info ? `Par ${info.par}` : null, yards ? `${yards} yds${tee ? ` (${tee.name})` : ''}` : null, info ? `HCP ${info.handicap}` : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
      </View>

      <View style={styles.mapArea} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {size.w > 0 ? <HoleMap hole={hole} here={here} tee={spot} teeColor={teeMarkerColor(tee?.name)} target={target} onTarget={(at) => setPlan({ hole: hole.number, at })} width={size.w} height={size.h} /> : null}
        {target ? (
          <Tap onPress={() => setPlan(null)} haptic="tap" accessibilityRole="button" accessibilityLabel="Clear the planned shot" style={styles.clear}>
            <Icon name="x" size={14} color={colors.fairway} />
            <Text style={styles.clearText}>Clear shot</Text>
          </Tap>
        ) : null}
      </View>

      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <Tap onPress={() => go(-1)} haptic="select" scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Previous hole" style={styles.navBtn}>
          <Icon name="chevron-left" size={20} color={colors.fairway} />
        </Tap>
        <View style={{ flex: 1, alignItems: 'center' }}>
          {target ? (
            <>
              <Text style={styles.big}>{Math.round(yardsBetween(from, target))}<Text style={styles.unit}> yds</Text></Text>
              <Text style={styles.sub}>
                {isYou ? 'from you' : 'from your tees'} · {Math.round(yardsBetween(target, hole.greenCenter))} left to the green
              </Text>
            </>
          ) : toPin !== null ? (
            <>
              <Text style={styles.big}>{toPin}<Text style={styles.unit}> yds</Text></Text>
              <Text style={styles.sub} numberOfLines={1}>to the centre of the green · tap to plan a shot</Text>
            </>
          ) : (
            <>
              <Text style={styles.big}>{yards ?? measured}<Text style={styles.unit}> yds</Text></Text>
              <Text style={styles.sub} numberOfLines={1}>
                {measured ? 'Measured on the map · tap to plan a shot' : previewing || here ? 'Tap the map to plan a shot' : 'Turn on location to see your distance'}
              </Text>
            </>
          )}
        </View>
        <Tap onPress={() => go(1)} haptic="select" scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Next hole" style={styles.navBtn}>
          <Icon name="chevron-right" size={20} color={colors.fairway} />
        </Tap>
      </View>
      <Text style={[styles.credit, { bottom: Math.max(insets.bottom, space.md) + 74 }]}>© OpenStreetMap contributors</Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  center: { justifyContent: 'center', paddingHorizontal: space.lg, gap: space.lg },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  title: { fontFamily: fonts.display, fontSize: 24, color: colors.fairway },
  sub: { ...type.caption, color: colors.inkMuted },
  mapArea: { flex: 1, marginHorizontal: space.lg, borderRadius: 18, overflow: 'hidden' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md },
  navBtn: { width: 48, height: 48, borderRadius: radius.pill, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  big: { fontFamily: fonts.displayBold, fontSize: 32, color: colors.fairway, fontVariant: ['tabular-nums'] },
  unit: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.inkMuted },
  clear: { position: 'absolute', top: space.md, right: space.md, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.paper },
  clearText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  credit: { position: 'absolute', right: space.lg + 6, ...type.caption, fontSize: 10, color: colors.inkMuted, backgroundColor: colors.cream, opacity: 0.85, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.pill, overflow: 'hidden' },
}));
