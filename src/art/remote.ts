/**
 * Course art served from Supabase Storage (bucket `course-art`) instead of bundled. See docs/plan/course-art-storage.md.
 *
 * What's known at any moment comes from three places, newest wins:
 *   1. src/art/remote-art.json, shipped with the app (what had been uploaded when this build or update was made);
 *   2. the last list read from the database, kept on this phone (so a hero seen once works offline);
 *   3. the `course_art` table, read with the course index at launch (`setCourseArt`).
 * Images are shown with expo-image, which caches them on disk, so each one downloads once per phone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { useSyncExternalStore } from 'react';

import shipped from './remote-art.json';

export interface RemoteHero {
  /** Full size (1290×860), for the course page. */
  uri: string;
  /** 600×400, for cards and lists. */
  thumbUri: string;
  version: number;
}

/** A row of `course_art` as the repository reads it. */
export interface CourseArtRow {
  course_id: string;
  kind: string;
  version: number;
  path: string;
  thumb_path: string;
}

const KEY = 'gk.courseArt';
const base = `${process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/course-art/`;
const enabled = !!process.env.EXPO_PUBLIC_SUPABASE_URL;

let heroes = new Map<string, RemoteHero>(
  enabled
    ? Object.entries(shipped.heroes as Record<string, { version: number }>).map(([id, h]) => [
      id,
      { uri: `${base}heroes/${id}/v${h.version}.jpg`, thumbUri: `${base}heroes/${id}/v${h.version}-thumb.jpg`, version: h.version },
    ])
    : [],
);
let revision = 0;
const listeners = new Set<() => void>();

function merge(rows: CourseArtRow[]) {
  const next = new Map(heroes);
  let changed = false;
  for (const r of rows) {
    if (r.kind !== 'hero') continue;
    if ((next.get(r.course_id)?.version ?? 0) >= r.version) continue;
    next.set(r.course_id, { uri: base + r.path, thumbUri: base + r.thumb_path, version: r.version });
    changed = true;
  }
  if (!changed) return;
  heroes = next;
  revision++;
  for (const l of listeners) l();
}

// The list from the last launch, so heroes uploaded since this build still show without a connection.
if (enabled) {
  AsyncStorage.getItem(KEY)
    .then((raw) => raw && merge(JSON.parse(raw) as CourseArtRow[]))
    .catch(() => {});
}

/** Called by the repository with the `course_art` rows it read at launch. */
export function setCourseArt(rows: CourseArtRow[]) {
  merge(rows);
  AsyncStorage.setItem(KEY, JSON.stringify(rows)).catch(() => {});
}

/** The uploaded hero for a course, if any. */
export const remoteHero = (courseId: string): RemoteHero | undefined => heroes.get(courseId);

/** Re-render when the list of uploaded art changes (components that look art up call this). */
export function useArtRevision(): number {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => revision,
    () => revision,
  );
}

/**
 * Download these courses' heroes ahead of time (home course, recent rounds, saved and scheduled courses), so the
 * course you're standing on is there without signal. Thumbnails always; the full size only for the first few.
 */
export function prefetchCourseArt(courseIds: string[], fullFor = 5): Promise<unknown> {
  const list = [...new Set(courseIds)].map((id) => heroes.get(id)).filter((h): h is RemoteHero => !!h);
  if (!list.length) return Promise.resolve();
  const urls = [...list.map((h) => h.thumbUri), ...list.slice(0, fullFor).map((h) => h.uri)];
  return Image.prefetch(urls, 'memory-disk').catch(() => {});
}

/**
 * The heroes the first screen will draw (thumbnails and the first full size), decoded into memory. The splash waits for
 * this, at most `maxMs`, so images are there when the screen appears and nothing swaps in afterwards.
 */
export function warmCourseArt(courseIds: string[], maxMs = 1500): Promise<void> {
  return Promise.race([
    prefetchCourseArt(courseIds, 2).then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, maxMs)),
  ]);
}
