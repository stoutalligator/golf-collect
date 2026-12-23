/**
 * Collectibles trial (docs/plan/course-collectibles.md): all six items for 30 courses, drawn on the phone from code,
 * to check the textures and lettering on iOS and whether scrolling stays smooth. "Saved image" draws each item once,
 * then shows a picture of it. Temporary: reached from Settings until the collectibles go live.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PixelRatio, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { draw, look, LOOKS, type ItemType, type Rim } from '@/components/preview/collectible-kit';
import { Chips, SheetScreen } from '@/components/ui';
import courses from '@/data/preview/collectible-art.json';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

type Mode = 'live' | 'image';
type View_ = 'sets' | ItemType;
type Course = (typeof courses)[number];

const NAMES: Record<ItemType, string> = { marker: 'Ball marker', pitch: 'Pitch marker', tag: 'Bag tag', patch: 'Patch', pin: 'Pin', frame: 'Scorecard' };
const TYPES = Object.keys(NAMES) as ItemType[];
const VIEWS: { value: View_; label: string }[] = [{ value: 'sets', label: 'Full sets' }, ...TYPES.map((t) => ({ value: t, label: NAMES[t] }))];
const RIMS: { value: Rim; label: string }[] = [{ value: 'bronze', label: 'Bronze' }, { value: 'silver', label: 'Silver' }, { value: 'gold', label: 'Gold' }, { value: 'diamond', label: 'Diamond' }];
const MODES: { value: Mode; label: string }[] = [{ value: 'live', label: 'Drawn live' }, { value: 'image', label: 'Saved image' }];
/** Full sets draws six items a course, so it shows a spread of courses with and without maps. */
const SHELVES = [...courses.filter((c) => c.calls).slice(0, 6), ...courses.filter((c) => !c.calls).slice(0, 2)];

/** Pictures already taken this session, by course, item, rim and size. */
const saved = new Map<string, string>();
/** react-native-svg's native root can export itself as a PNG; the web one can't. */
type Exportable = { toDataURL?: (done: (base64: string) => void, size?: { width: number; height: number }) => void };

function Item({ course, item, rim, mode, width }: { course: Course; item: ItemType; rim: Rim; mode: Mode; width: number }) {
  const code = look(course.id, item, LOOKS[item]);
  const xml = useMemo(() => draw(code, course, rim), [code, course, rim]);
  const [, , vw, vh] = (/viewBox="([^"]+)"/.exec(xml)?.[1] ?? '0 0 1 1').split(' ').map(Number);
  const height = Math.round((width * vh) / vw);
  const key = `${course.id}:${code}:${rim}:${width}`;
  const [uri, setUri] = useState(() => saved.get(key));
  const svg = useRef<Exportable | null>(null);
  const image = mode === 'image' ? (saved.get(key) ?? uri) : undefined;

  useEffect(() => {
    if (mode !== 'image' || saved.has(key) || Platform.OS === 'web') return;
    // Give the drawing a moment to reach the screen before photographing it.
    const t = setTimeout(() => {
      // iOS draws at point size and applies the screen's scale itself; Android wants pixels.
      const scale = Platform.OS === 'ios' ? 1 : PixelRatio.get();
      svg.current?.toDataURL?.((base64) => {
        const next = `data:image/png;base64,${base64}`;
        saved.set(key, next);
        setUri(next);
      }, { width: width * scale, height: height * scale });
    }, 300);
    return () => clearTimeout(t);
  }, [mode, key, width, height]);

  if (image) return <Image source={{ uri: image }} style={{ width, height }} />;
  // SvgXml hands a ref on to its Svg root, but its types don't list one.
  return <SvgXml {...({ ref: svg } as object)} xml={xml} width={width} height={height} />;
}

export default function CollectiblesPreview() {
  const [view, setView] = useState<View_>('sets');
  const [rim, setRim] = useState<Rim>('gold');
  const [mode, setMode] = useState<Mode>('live');
  const screen = useWindowDimensions().width - space.lg * 2;
  const third = Math.floor((screen - space.md * 2 - space.sm * 2) / 3);
  const columns = view === 'frame' ? 2 : 3;
  const cell = Math.floor((screen - space.md * (columns - 1)) / columns);

  return (
    <SheetScreen title="Collectibles" back refreshable={false}>
      <Text style={styles.intro}>A trial: {courses.length} real courses, with sample scores. Scroll quickly and look at the lettering.</Text>
      <Chips variant="soft" fit options={VIEWS} value={view} onChange={setView} />
      <Chips options={MODES} value={mode} onChange={setMode} />
      {view === 'sets' || view === 'marker' ? <Chips variant="soft" options={RIMS} value={rim} onChange={setRim} /> : null}
      {view === 'sets' ? (
        SHELVES.map((c) => (
          <View key={c.id} style={{ gap: space.sm }}>
            <Text style={styles.course}>{c.course.name}</Text>
            <View style={styles.shelf}>
              {TYPES.map((t) => (
                <View key={t} style={[styles.cell, { width: third }]}>
                  <Item key={rim} course={c} item={t} rim={rim} mode={mode} width={t === 'frame' ? third : Math.round(third * 0.9)} />
                  <Text style={styles.name}>{NAMES[t]}</Text>
                </View>
              ))}
            </View>
          </View>
        ))
      ) : (
        <View style={styles.grid}>
          {courses.map((c) => (
            <View key={`${view}:${c.id}`} style={[styles.cell, { width: cell }]}>
              <Item key={rim} course={c} item={view} rim={rim} mode={mode} width={cell} />
              <Text style={styles.name} numberOfLines={2}>{c.course.name}</Text>
            </View>
          ))}
        </View>
      )}
      <Text style={styles.credit}>Map shapes © OpenStreetMap contributors.</Text>
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  intro: { ...type.caption, color: colors.inkMuted },
  course: { fontFamily: fonts.display, fontSize: 18, color: colors.fairway },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', rowGap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.creamLight, ...shadow.card },
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.md },
  cell: { alignItems: 'center', gap: 4 },
  name: { ...type.caption, fontSize: 11, color: colors.ink, textAlign: 'center' },
  credit: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
