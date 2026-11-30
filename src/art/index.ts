import { Platform, type ImageSourcePropType } from 'react-native';

import type { Tier } from '@/domain/types';
import { SEASONS, seasonFor, type Season } from '@/lib/season';

import overrides from '@/data/config/art-overrides.json';

import { ART_REGISTRY } from './registry.generated';
import { remoteHero } from './remote';

export { prefetchCourseArt, setCourseArt, useArtRevision, type CourseArtRow } from './remote';

const bundled = (key: string) => (ART_REGISTRY as Record<string, ImageSourcePropType>)[key];

/** Course heroes uploaded to Storage: `courses/<id>/hero` → the remote image (full size, or the thumbnail). */
function remote(key: string, size: 'full' | 'thumb'): ImageSourcePropType | undefined {
  const id = /^courses\/([^/]+)\/hero$/.exec(key)?.[1];
  const hero = id ? remoteHero(id) : undefined;
  return hero ? { uri: size === 'thumb' ? hero.thumbUri : hero.uri } : undefined;
}

/**
 * Art lookup. Keys are paths under assets/art without the extension,
 * e.g. "regions/new-england/hero" or "badges/break-80".
 * Bundled images first; course heroes may instead come from Storage (`src/art/remote.ts`).
 * Returns undefined until the image exists (+ `npm run art:sync` or `npm run art:upload`), so
 * components fall back to their SVG placeholder. Components showing course heroes call `useArtRevision()`
 * so they update when the list of uploaded heroes arrives.
 */
export function getArt(key: string): ImageSourcePropType | undefined {
  return bundled(key) ?? remote(key, 'full');
}

export interface ArtHit {
  key: string;
  src: ImageSourcePropType;
  /** Smaller copy for cards and lists (the same image when there isn't one). */
  thumb: ImageSourcePropType;
  /** Downloaded rather than bundled: may take a moment the first time. */
  remote: boolean;
  /** The next bundled image in the list (e.g. the region hero), to show while a remote one loads. */
  placeholder?: ImageSourcePropType;
}

/** First key in the list that has art. */
export function firstArt(keys: string[]): ArtHit | undefined {
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const local = bundled(key);
    if (local) return { key, src: local, thumb: local, remote: false };
    const src = remote(key, 'full');
    if (src) {
      const placeholder = keys.slice(i + 1).map(bundled).find(Boolean);
      return { key, src, thumb: remote(key, 'thumb') ?? src, remote: true, placeholder };
    }
  }
  return undefined;
}

export const artKeys = {
  homeHero: 'home/hero',
  splashScene: 'brand/splash-scene',
  emblem: 'brand/emblem',
  emblemOnDark: 'brand/emblem-on-dark',
  appIcon: 'brand/app-icon',
  markLight: 'brand/mark',
  markDark: 'brand/mark-dark',
  premiumMark: 'brand/premium-mark',
  scorecardTree: 'scorecard/tree-emblem',
  // Shared, per region
  regionHero: (region: string) => `regions/${region}/hero`,
  regionEngraving: (region: string) => `regions/${region}/scorecard-engraving`,
  regionVignette: (region: string) => `regions/${region}/vignette`,
  // Standard collectible frames
  frame: (kind: string, tier?: Tier | null) => (tier ? `collectibles/frames/${kind}-${tier}` : `collectibles/frames/${kind}`),
  // Optional one-off overrides for a specific course
  courseHero: (courseId: string) => `courses/${courseId}/hero`,
  courseEngraving: (courseId: string) => `courses/${courseId}/scorecard-engraving`,
  courseCollectible: (courseId: string, id: string) => `courses/${courseId}/collectibles/${id}`,
  badge: (badgeId: string) => `badges/${badgeId}`,
};

// ── Seasons (home hero) ────────────────────────────────────────────────────


/** Web dev aid: `?season=winter` previews a season. */
function seasonOverride(): Season | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  const v = new URLSearchParams(window.location.search).get('season');
  return SEASONS.includes(v as Season) ? (v as Season) : undefined;
}

/** Home hero keys: today's season first, then the other seasons, then the generic hero. */
export function homeHeroKeys(date = new Date()): string[] {
  const now = seasonOverride() ?? seasonFor(date);
  const order = [now, ...SEASONS.filter((s) => s !== now)];
  return [...order.map((s) => `home/hero-${s}`), 'home/hero'];
}

/** Courses that share another course's hero (`heroFrom` in art-overrides.json), e.g. the nines of one club. */
const heroFrom = new Map(
  Object.entries(overrides.courses as Record<string, { heroFrom?: string }>).flatMap(([id, o]) => (o.heroFrom ? [[id, o.heroFrom] as const] : [])),
);

/** Hero for a course: its own painting → a shared one (`heroFrom`) → region hero. */
export const courseHeroKeys = (c: { id: string; region: string }) => {
  const shared = heroFrom.get(c.id);
  return [artKeys.courseHero(c.id), ...(shared ? [artKeys.courseHero(shared)] : []), artKeys.regionHero(c.region)];
};
/**
 * Your painting (Premium look): a course you've played, shown at the top of Home and of your profile while you have
 * Premium; otherwise the seasonal painting.
 */
export const homePaintingKeys = (premium: boolean, course?: { id: string; region: string }): string[] =>
  premium && course ? courseHeroKeys(course) : homeHeroKeys();

export const courseEngravingKeys = (c: { id: string; region: string }) => [artKeys.courseEngraving(c.id), artKeys.regionEngraving(c.region)];
