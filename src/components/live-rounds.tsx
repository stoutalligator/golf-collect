/**
 * Friends' rounds in progress: keeping them fresh, and on a live scorecard the choice of hole alerts.
 * Alerts themselves are sent by the database as scores land (migration …live_rounds).
 */
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Chips } from '@/components/ui';
import type { FollowLevel } from '@/data/repository';
import { isLive } from '@/domain/live';
import { roundGroupKey, roundOwner, type Round } from '@/domain/types';
import { todayISO } from '@/lib/format';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

const REFRESH_MS = 45_000;
/** The newest value, for timers and effects that shouldn't restart every time it changes. */
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => { ref.current = value; });
  return ref;
}

/** While Home is on screen, keeps the feed's live rounds up to date. */
export function useLiveFeed(posts: { round: Round }[]) {
  const data = useAppData();
  const keys = useLatest([...new Set(posts.filter((p) => p.round.status === 'active').map((p) => roundGroupKey(p.round)))]);
  const refresh = useLatest(data.refreshGroup);
  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => keys.current.forEach((k) => void refresh.current(k)), REFRESH_MS);
    return () => clearInterval(timer);
  }, [keys, refresh]));
}

/** Keeps an open scorecard of a live round fresh, and fetches a round this phone hasn't seen. True while looking. */
export function useLiveRefresh(id: string, round: Round | undefined): boolean {
  const data = useAppData();
  const refresh = useLatest(data.refreshGroup);
  const missing = !round;
  /** The id last looked for, so "not found" only shows once the fetch has come back. */
  const [looked, setLooked] = useState<string>();
  useEffect(() => {
    if (!missing) return;
    let on = true;
    void refresh.current(id).finally(() => { if (on) setLooked(id); });
    return () => { on = false; };
  }, [id, missing, refresh]);
  const key = round && round.status === 'active' && roundOwner(round) !== data.me.id ? roundGroupKey(round) : undefined;
  useFocusEffect(useCallback(() => {
    if (!key) return;
    void refresh.current(key);
    const timer = setInterval(() => void refresh.current(key), REFRESH_MS);
    return () => clearInterval(timer);
  }, [key, refresh]));
  return missing && looked !== id;
}

type Choice = FollowLevel | 'off';

/** The bell on a friend's live scorecard. */
export function HoleAlerts({ round }: { round: Round }) {
  const data = useAppData();
  const show = isLive(round, todayISO()) && round.format !== 'scramble' && !round.playerIds.includes(data.me.id) && round.scoredBy !== data.me.id;
  const [choice, setChoice] = useState<Choice>('off');
  const [error, setError] = useState(false);
  const api = useLatest(data);
  useEffect(() => {
    if (!show) return;
    let on = true;
    api.current.roundFollow(round.id).then((level) => { if (on) setChoice(level ?? 'off'); }).catch(() => {});
    return () => { on = false; };
  }, [round.id, show, api]);
  if (!show) return null;
  const first = data.playerById(roundOwner(round))?.name.split(' ')[0] ?? 'your friend';
  const pick = (next: Choice) => {
    const before = choice;
    setChoice(next);
    setError(false);
    data.setRoundFollow(round.id, next === 'off' ? null : next).catch(() => { setChoice(before); setError(true); });
  };
  return (
    <View style={styles.alerts}>
      <View style={styles.alertsHead}>
        <Icon name="bell" size={18} color={choice === 'off' ? colors.inkMuted : colors.fairway} />
        <Text style={styles.name}>Hole alerts</Text>
      </View>
      <Chips<Choice> fit value={choice} onChange={pick} options={[{ value: 'off', label: 'Off' }, { value: 'big', label: 'Big moments' }, { value: 'all', label: 'Every hole' }]} />
      <Text style={styles.sub}>
        {error ? 'Couldn’t save that. Check your connection and try again.'
          : choice === 'all' ? `You’ll hear about every hole ${first} finishes.`
            : choice === 'big' ? `Only ${first}’s birdies or better, and double bogeys or worse.`
              : `Get a notification as ${first} plays.`}
      </Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  name: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  sub: { ...type.caption, color: colors.inkMuted },
  alerts: { backgroundColor: colors.creamLight, borderRadius: radius.lg, padding: space.lg, gap: space.md, ...shadow.card },
  alertsHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
}));
