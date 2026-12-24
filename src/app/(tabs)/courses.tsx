import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';

import { CourseRowsSkeleton } from '@/components/skeletons';
import { Icon } from '@/components/icons';
import { Animated, enterItem, Tap } from '@/components/motion';
import { CourseThumb } from '@/components/round-card';
import { AvatarStack } from '@/components/social';
import { Button, Chips, Empty, Group, SearchField, SheetScreen } from '@/components/ui';
import { TIERS } from '@/data/config/game';
import { COURSE_DATA_ATTRIBUTION } from '@/data/repository';
import { distanceMiles, formatMiles } from '@/domain/geo';
import { roundOwner } from '@/domain/types';
import { ACCESS_LABEL } from '@/lib/format';
import { useLocation } from '@/lib/location';
import { useAppData } from '@/state/app-data';
import { colors, fonts, space, themed, type } from '@/theme';

import { useCourseSearch } from '@/state/course-search';

/** How many courses the Courses tab shows before you search (the nearest). */
const NEAR_COUNT = 25;
type Filter = 'all' | 'played' | 'wishlist';
const PAGE = 40;

export default function Courses() {
  const data = useAppData();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [limit, setLimit] = useState(PAGE);

  // Nearest first when location is already allowed; otherwise A–Z with a link to turn it on (no prompt on open).
  const loc = useLocation(false);
  const here = loc.status === 'ready' ? loc.here : null;

  const { results, searching } = useCourseSearch(query);
  const { nearbyCourses } = data;
  // Nearest to you, or to your home course when location isn't allowed.
  const origin = here ?? data.courseSummary(data.me.homeCourseId ?? '')?.location ?? null;
  const originKey = origin ? `${origin.lat},${origin.lng}` : null;
  // Opening this tab looks up the nearest courses. Anything saved from last time shows at once; the list refreshes.
  const [nearbyDoneFor, setNearbyDoneFor] = useState<string | null>(null);
  useEffect(() => {
    if (!origin || !originKey) return;
    nearbyCourses(origin).finally(() => setNearbyDoneFor(originKey));
  }, [origin, originKey, nearbyCourses]);


  // Without a search: the nearest courses (25 at most). With a search or state: what the server found.
  const list = useMemo(() => {
    const pool = (results ?? data.courseIndex).filter((c) => filter === 'all'
      || (filter === 'played' && data.collections.get(c.id)?.played)
      || (filter === 'wishlist' && data.wishlist.includes(c.id)));
    const located = (c: (typeof pool)[number]) => !!c.location && Number.isFinite(c.location.lat) && !(c.location.lat === 0 && c.location.lng === 0);
    const withMiles = pool.map((c) => ({ ...c, miles: origin && located(c) ? distanceMiles(origin, c.location!) : null as number | null }));
    if (results) return withMiles;
    const sorted = origin
      ? withMiles.sort((a, b) => (a.miles ?? Infinity) - (b.miles ?? Infinity))
      : withMiles.sort((a, b) => a.name.localeCompare(b.name));
    return filter === 'all' ? sorted.slice(0, NEAR_COUNT) : sorted;
  }, [results, data.courseIndex, data.collections, data.wishlist, filter, origin]);

  // Which courses each friend has played. Read straight off their rounds: working out their whole collection and
  // badges for this would hold up the tab every time anything changed.
  const { friendRounds, summaries } = data;
  const playedBy = useMemo(() => {
    const by = new Map<string, Set<string>>();
    for (const r of friendRounds) {
      if (r.kind !== 'course' || !summaries.get(r.id)?.isComplete) continue;
      const owner = roundOwner(r);
      by.set(owner, (by.get(owner) ?? new Set()).add(r.courseId));
    }
    return by;
  }, [friendRounds, summaries]);

  const reset = () => setLimit(PAGE);

  return (
    <SheetScreen title="Courses" headerExtra={<SearchField value={query} onChange={(v) => { setQuery(v); reset(); }} placeholder="Search courses or towns" />}>
      <Chips
        value={filter}
        onChange={(v) => { setFilter(v); reset(); }}
        options={[{ value: 'all', label: 'All' }, { value: 'played', label: 'Played' }, { value: 'wishlist', label: 'Wishlist' }]}
      />
      <View style={styles.countRow}>
        <Text style={styles.count}>{list.length.toLocaleString('en-US')} {list.length === 1 ? 'course' : 'courses'}{here ? '  ·  nearest first' : ''}</Text>
        {!here && loc.status === 'denied' ? (
          <Tap haptic="tap" onPress={() => (loc.canAskAgain ? loc.retry() : Linking.openSettings())} accessibilityRole="button" hitSlop={8} style={styles.nearMe}>
            <Icon name="pin" size={13} color={colors.fairway} />
            <Text style={styles.nearMeText}>Sort by distance</Text>
          </Tap>
        ) : null}
      </View>
      {list.length === 0 && (searching || (origin && nearbyDoneFor !== originKey)) ? (
        <CourseRowsSkeleton rows={6} label={searching ? 'Searching' : 'Finding courses near you'} />
      ) : list.length === 0 ? (
        <Empty title="Nothing here yet" body={filter === 'wishlist' ? 'Bookmark a course to add it to your wishlist.' : filter === 'played' && !query.trim() ? 'You haven’t played any courses yet.' : 'No courses match your search.'} />
      ) : (
        <Animated.View entering={enterItem(0)}>
          <Group inset={space.md}>
            {list.slice(0, limit).map((c) => {
              const col = data.collections.get(c.id);
              const played = !!col?.played;
              const tier = col?.tier ? TIERS.find((t) => t.tier === col.tier!.tier)?.name : null;
              const friends = data.friends.filter((f) => playedBy.get(f.id)?.has(c.id));
              const wish = data.wishlist.includes(c.id);
              return (
                <Tap key={c.id} onPress={() => router.push(`/course/${c.id}`)} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={`${c.name}, ${c.city}, ${c.state}${played ? ', played' : ''}`} style={styles.row}>
                  <CourseThumb course={c} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={styles.name} numberOfLines={1}>{c.name}</Text>
                    <Text style={styles.meta} numberOfLines={1}>{c.city}, {c.state}  ·  {ACCESS_LABEL[c.access]}{c.holeCount === 9 ? '  ·  9 holes' : ''}{c.par ? `  ·  Par ${c.par}` : ''}</Text>
                    <View style={styles.status}>
                      {played ? (
                        <View style={styles.inline}>
                          <Icon name="check" size={12} color={colors.fairway} strokeWidth={2.4} />
                          <Text style={styles.played}>{tier ? `${tier}  ·  ` : 'Played  ·  '}{col!.earnedCount}/{col!.items.filter((i) => !i.locked).length} collected</Text>
                        </View>
                      ) : wish ? (
                        <View style={styles.inline}>
                          <Icon name="bookmark" size={12} color={colors.inkMuted} />
                          <Text style={styles.quiet}>Wishlist</Text>
                        </View>
                      ) : null}
                      <View style={{ flex: 1 }} />
                      {friends.length ? <AvatarStack players={friends.slice(0, 3)} size={18} /> : null}
                    </View>
                  </View>
                  {c.miles !== null ? <Text style={styles.miles}>{formatMiles(c.miles)}</Text> : null}
                  <Icon name="chevron-right" size={16} color={colors.inkMuted} />
                </Tap>
              );
            })}
          </Group>
        </Animated.View>
      )}
      {list.length > limit ? <Button variant="secondary" label={`Show more (${(list.length - limit).toLocaleString('en-US')} left)`} onPress={() => setLimit((l) => l + PAGE)} /> : null}
      <Text style={styles.attribution}>Course data {COURSE_DATA_ATTRIBUTION}</Text>
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  countRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -space.md },
  count: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  nearMe: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nearMeText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  miles: { ...type.caption, fontSize: 12, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  name: { fontFamily: fonts.display, fontSize: 17, color: colors.ink },
  meta: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  status: { flexDirection: 'row', alignItems: 'center', minHeight: 20, marginTop: 2 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  played: { fontFamily: fonts.bodyMedium, fontSize: 12, color: colors.fairway },
  quiet: { ...type.caption, color: colors.inkMuted },
  attribution: { ...type.caption, fontSize: 10, color: colors.inkMuted, textAlign: 'center' },
}));
