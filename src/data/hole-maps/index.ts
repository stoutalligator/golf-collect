/**
 * Hole maps (docs/plan/hole-maps.md), served from Supabase Storage (bucket `hole-maps`) instead of bundled.
 *
 * Which courses have a map comes from three places, newest wins (the Map buttons show only for these):
 *   1. ./maps.json, shipped with the app (written by scripts/courses/build-hole-maps.mjs --upload);
 *   2. the last list read from the database, kept on this phone;
 *   3. the `hole_maps` table, read with the course index at launch (`setHoleMaps`).
 * A course's map file downloads the first time it's opened (or ahead of time for your active round and home course)
 * and is kept on the phone, so it works without signal on the course. © OpenStreetMap contributors, ODbL.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState, useSyncExternalStore } from 'react';

import type { CourseHoleMap } from '@/domain/holeMap';

import shipped from './maps.json';

/** A row of `hole_maps` as the repository reads it. */
export interface HoleMapRow {
  course_id: string;
  path: string;
}

const LIST_KEY = 'gk.holeMaps';
const FILE_KEY = (path: string) => `gk.holeMap:${path}`;
const base = `${process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''}/storage/v1/object/public/hole-maps/`;
const enabled = !!process.env.EXPO_PUBLIC_SUPABASE_URL;

let paths = new Map<string, string>(enabled ? Object.entries(shipped as Record<string, string>) : []);
let revision = 0;
const listeners = new Set<() => void>();
/** Maps already read this session, by path. */
const loaded = new Map<string, CourseHoleMap>();
const inflight = new Map<string, Promise<CourseHoleMap>>();

function merge(rows: HoleMapRow[], replace: boolean) {
  const next = replace ? new Map<string, string>() : new Map(paths);
  for (const r of rows) next.set(r.course_id, r.path);
  const same = next.size === paths.size && [...next].every(([k, v]) => paths.get(k) === v);
  if (same) return;
  paths = next;
  revision++;
  for (const l of listeners) l();
}

// The list from the last launch, so maps added since this build show without a connection.
if (enabled) {
  AsyncStorage.getItem(LIST_KEY)
    .then((raw) => raw && merge(JSON.parse(raw) as HoleMapRow[], false))
    .catch(() => {});
}

/** Called by the repository with the `hole_maps` rows it read at launch (the full, current list). */
export function setHoleMaps(rows: HoleMapRow[]) {
  merge(rows, true);
  AsyncStorage.setItem(LIST_KEY, JSON.stringify(rows)).catch(() => {});
}

/** Whether this course has a hole map (show the Map button). */
export const hasHoleMap = (courseId: string | undefined): boolean => !!courseId && paths.has(courseId);

/** `hasHoleMap`, re-rendering when the list changes. */
export function useHasHoleMap(courseId: string | undefined): boolean {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => revision,
    () => revision,
  );
  return hasHoleMap(courseId);
}

/** Read a map: this session's copy, the copy saved on the phone, or download it (and save it). */
function fetchMap(path: string): Promise<CourseHoleMap> {
  const have = loaded.get(path);
  if (have) return Promise.resolve(have);
  const pending = inflight.get(path);
  if (pending) return pending;
  const p = (async () => {
    const saved = await AsyncStorage.getItem(FILE_KEY(path)).catch(() => null);
    if (saved) {
      const map = JSON.parse(saved) as CourseHoleMap;
      loaded.set(path, map);
      return map;
    }
    const res = await fetch(base + path);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const map = JSON.parse(text) as CourseHoleMap;
    loaded.set(path, map);
    AsyncStorage.setItem(FILE_KEY(path), text).catch(() => {});
    return map;
  })().finally(() => inflight.delete(path));
  inflight.set(path, p);
  return p;
}

/** A course's hole map, downloading it if needed. */
export function useHoleMap(courseId: string | undefined): { map: CourseHoleMap | undefined; loading: boolean; failed: boolean; retry: () => void } {
  const has = useHasHoleMap(courseId);
  const path = courseId ? paths.get(courseId) : undefined;
  // Re-render when a download finishes or fails; the map itself is read from `loaded`.
  const [, setDone] = useState(0);
  const [failedPath, setFailedPath] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const map = path ? loaded.get(path) : undefined;
  const failed = !!path && failedPath === path;
  useEffect(() => {
    if (!path || loaded.has(path)) return;
    let live = true;
    fetchMap(path)
      .then(() => live && setDone((n) => n + 1))
      .catch(() => live && setFailedPath(path));
    return () => {
      live = false;
    };
  }, [path, attempt]);
  const retry = () => {
    setFailedPath(null);
    setAttempt((n) => n + 1);
  };
  return { map: has ? map : undefined, loading: has && !map && !failed, failed: has && !map && failed, retry };
}

/** Download these courses' maps ahead of time (soonest needed first), for play without signal and quicker drawings. */
export function prefetchHoleMaps(courseIds: string[]) {
  for (const id of [...new Set(courseIds)].filter(hasHoleMap).slice(0, 30)) {
    const path = paths.get(id);
    if (path) fetchMap(path).catch(() => {});
  }
}
