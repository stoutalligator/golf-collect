/**
 * The Stats range the player last picked (This year, Last 10, Last 20, …). The same range drives every "average
 * score" in the app (Stats, Home, profiles), so they always agree. Stored on this device. Free players only get This
 * year (`allowedStatsRange`); a Premium pick is kept and comes back if they upgrade.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import { allowedStatsRange, DEFAULT_STATS_RANGE, isStatsRange, type StatsRange } from '@/domain/analytics';
import { useAppData } from '@/state/app-data';

const KEY = 'gk.statsRange';
let current: StatsRange = DEFAULT_STATS_RANGE;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

AsyncStorage.getItem(KEY)
  .then((v) => { if (isStatsRange(v) && v !== current) { current = v; emit(); } })
  .catch(() => {});

export function setStatsRange(r: StatsRange) {
  if (r === current) return;
  current = r;
  emit();
  AsyncStorage.setItem(KEY, r).catch(() => {});
}

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const get = () => current;

/** The shared Stats range (as allowed for this player) and its setter. */
export function useStatsRange(): [StatsRange, (r: StatsRange) => void] {
  const { premium } = useAppData();
  return [allowedStatsRange(useSyncExternalStore(subscribe, get, get), premium), setStatsRange];
}
