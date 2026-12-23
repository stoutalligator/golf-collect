/**
 * Ball marker trial (docs/brand/collectible-mocks): 30 courses drawn on the phone from code, to check the textures
 * and curved lettering on iOS and whether scrolling stays smooth. "Saved image" draws each coin once, then shows a
 * picture of it. Temporary: reached from Settings until the collectibles are decided.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, PixelRatio, Platform, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SvgXml } from 'react-native-svg';

import { markerSvg } from '@/components/preview/marker-kit';
import { Chips, SheetScreen } from '@/components/ui';
import courses from '@/data/preview/marker-art.json';
import { colors, space, themed, type } from '@/theme';

type Rim = 'bronze' | 'silver' | 'gold' | 'diamond';
type Mode = 'live' | 'image';
type Course = (typeof courses)[number];

const RIMS: { value: Rim; label: string }[] = [{ value: 'bronze', label: 'Bronze' }, { value: 'silver', label: 'Silver' }, { value: 'gold', label: 'Gold' }, { value: 'diamond', label: 'Diamond' }];
const MODES: { value: Mode; label: string }[] = [{ value: 'live', label: 'Drawn live' }, { value: 'image', label: 'Saved image' }];

/** Pictures already taken this session, by course and rim. */
const saved = new Map<string, string>();
/** react-native-svg's native root can export itself as a PNG; the web one can't. */
type Exportable = { toDataURL?: (done: (base64: string) => void, size?: { width: number; height: number }) => void };

function Marker({ course, rim, mode, size }: { course: Course; rim: Rim; mode: Mode; size: number }) {
  const key = `${course.id}:${rim}:${size}`;
  const xml = useMemo(() => markerSvg(course, rim), [course, rim]);
  const [uri, setUri] = useState(() => saved.get(key));
  const svg = useRef<Exportable | null>(null);
  const image = mode === 'image' ? (saved.get(key) ?? uri) : undefined;

  useEffect(() => {
    if (mode !== 'image' || saved.has(key) || Platform.OS === 'web') return;
    // Give the drawing a moment to reach the screen before photographing it.
    const t = setTimeout(() => {
      const px = PixelRatio.getPixelSizeForLayoutSize(size);
      svg.current?.toDataURL?.((base64) => {
        const next = `data:image/png;base64,${base64}`;
        saved.set(key, next);
        setUri(next);
      }, { width: px, height: px });
    }, 300);
    return () => clearTimeout(t);
  }, [mode, key, size]);

  if (image) return <Image source={{ uri: image }} style={{ width: size, height: size }} />;
  // SvgXml hands a ref on to its Svg root, but its types don't list one.
  return <SvgXml {...({ ref: svg } as object)} xml={xml} width={size} height={size} />;
}

export default function MarkersPreview() {
  const [rim, setRim] = useState<Rim>('gold');
  const [mode, setMode] = useState<Mode>('live');
  const size = Math.floor((useWindowDimensions().width - space.lg * 2 - space.md * 2) / 3);

  return (
    <SheetScreen title="Marker trial" back refreshable={false}>
      <Text style={styles.intro}>{courses.length} courses. Scroll quickly in both modes and look at the lettering round each rim.</Text>
      <Chips options={MODES} value={mode} onChange={setMode} />
      <Chips variant="soft" options={RIMS} value={rim} onChange={setRim} />
      <View style={styles.grid}>
        {courses.map((c) => (
          <View key={c.id} style={{ width: size, alignItems: 'center', gap: 4 }}>
            <Marker key={rim} course={c} rim={rim} mode={mode} size={size} />
            <Text style={styles.name} numberOfLines={2}>{c.course.name}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.credit}>Map shapes © OpenStreetMap contributors.</Text>
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  intro: { ...type.caption, color: colors.inkMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  name: { ...type.caption, fontSize: 11, color: colors.ink, textAlign: 'center' },
  credit: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
