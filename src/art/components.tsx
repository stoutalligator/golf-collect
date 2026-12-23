import { Image as ExpoImage, type ImageSource } from 'expo-image';
import { useEffect } from 'react';
import { Image, View, type ImageSourcePropType, type ImageStyle, type ViewStyle } from 'react-native';

import { useAppearance } from '@/state/appearance';

import { artKeys, courseEngravingKeys, courseHeroKeys, firstArt, getArt, useArtRevision, type ArtHit } from './index';
import { EmblemMark, EngravingStrip, Landscape, TreeMark } from './placeholders';

export { courseEngravingKeys, courseHeroKeys };
export { Collectible, PrepareCollectible, type FrameCard } from '@/components/collectibles/collectible';

/**
 * A downloaded painting (an uploaded course hero): cached on disk after the first view, with the bundled fallback
 * (e.g. the region hero) showing while it loads or when there's no connection.
 */
export function RemoteArt({ hit, size = 'full', style }: { hit: ArtHit; size?: 'full' | 'thumb'; style?: ImageStyle }) {
  return (
    <ExpoImage
      // Remote art is always { uri }; the placeholder is a bundled require() (a number).
      source={(size === 'thumb' ? hit.thumb : hit.src) as ImageSource}
      placeholder={hit.placeholder as number | undefined}
      placeholderContentFit="cover"
      contentFit="cover"
      cachePolicy="memory-disk"
      transition={120}
      style={style}
    />
  );
}

/**
 * A bundled (or downloaded) art image drawn through expo-image: decoded off the main thread at the size it's shown,
 * and kept in memory, so lists of badges, collectibles and thumbnails scroll and reappear without re-decoding.
 */
export function ArtImage({ source, style, fit = 'contain' }: { source: ImageSourcePropType; style?: ImageStyle; fit?: 'contain' | 'cover' | 'fill' }) {
  return <ExpoImage source={source as ImageSource} style={style} contentFit={fit} cachePolicy="memory-disk" transition={0} />;
}

/** Landscape: first painting found in `artKeys` (e.g. course hero → region), else the vector scene. */
export function SceneImage({ artKeys: keys, seed, style, onReady }: { artKeys?: string | string[]; seed: string; style?: ViewStyle; onReady?: () => void }) {
  useArtRevision();
  const hit = keys ? firstArt(Array.isArray(keys) ? keys : [keys]) : undefined;
  const fill = { width: '100%', height: '100%' } as const;
  // `onReady` fires once the bundled painting has loaded. The vector scene and a downloaded painting (which shows its
  // placeholder first) have nothing to wait for, so they report ready straight away.
  const waits = !!hit && !hit.remote;
  useEffect(() => {
    if (!waits) onReady?.();
  }, [waits, onReady]);
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      {!hit ? <Landscape seed={seed} /> : hit.remote ? <RemoteArt hit={hit} style={fill} /> : <ExpoImage source={hit.src as ImageSource} style={fill} contentFit="cover" cachePolicy="memory-disk" transition={0} onLoad={onReady} />}
    </View>
  );
}

/** Hero/thumbnail for a course: destination override → region hero → vector placeholder (seeded by region). */
export function CourseScene({ course, style }: { course: { id: string; region: string }; style?: ViewStyle }) {
  return <SceneImage artKeys={courseHeroKeys(course)} seed={course.region} style={style} />;
}

// ── Badges & brand ─────────────────────────────────────────────────────────

/** Brand emblem (shield + laurels). On dark backgrounds uses the reversed cream/gold version when available. */
export function Emblem({ size = 40, onDark = true }: { size?: number; onDark?: boolean }) {
  const src = firstArt(onDark ? [artKeys.emblemOnDark, artKeys.emblem] : [artKeys.emblem, artKeys.emblemOnDark])?.src;
  if (src) return <ArtImage source={src} style={{ width: size, height: size }} />;
  return <EmblemMark size={size} flagColor={onDark ? '#F2E6CF' : '#1F3D2F'} />;
}

/**
 * The app mark (engraved tree and flag), drawing only on a transparent background: forest green on light pages, cream
 * on dark. Follows the app's scheme; pass `onDark` for surfaces that are always dark (true) or always light (false).
 */
export function Mark({ size = 40, onDark }: { size?: number; onDark?: boolean }) {
  const { scheme } = useAppearance();
  const dark = onDark ?? scheme === 'dark';
  const src = getArt(dark ? artKeys.markDark : artKeys.markLight);
  if (!src) return <EmblemMark size={size} flagColor={dark ? '#F2E6CF' : '#1F3D2F'} />;
  return <ArtImage source={src} style={{ width: size, height: size * 0.64 }} />;
}

export function Tree({ size = 44 }: { size?: number }) {
  const src = getArt(artKeys.scorecardTree);
  if (src) return <ArtImage source={src} style={{ width: size, height: size * 0.8 }} />;
  return <TreeMark size={size} />;
}

/** Full-width strip at a fixed 3:1 aspect (matches the 1200×400 asset spec): course override → region → vector. */
export function ScorecardEngraving({ course }: { course: { id: string; region: string } }) {
  const hit = firstArt(courseEngravingKeys(course));
  return (
    <View style={{ width: '100%', aspectRatio: 3 }}>
      {hit ? <Image source={hit.src} style={{ width: '100%', height: '100%' }} resizeMode="contain" /> : <EngravingStrip seed={course.region} height="100%" />}
    </View>
  );
}
