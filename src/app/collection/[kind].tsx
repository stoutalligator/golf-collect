import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ruleHole } from '@/domain/collection';
import { Collectible } from '@/art/components';
import { Icon } from '@/components/icons';
import { Animated, enterItem, Tap } from '@/components/motion';
import { PremiumTag } from '@/components/premium';
import { Button, Chips, Empty, LockMark, ProgressBar, SheetScreen } from '@/components/ui';
import { TIERS } from '@/data/config/game';
import type { CollectibleItem } from '@/domain/types';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { entryLine, FIRST_ROWS, useShelves, type ShelfEntry } from '@/state/collection-view';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

type Filter = 'all' | 'earned' | 'locked';

/** One collectible type: everything you've collected, then what's still out there (with how often you missed it). */
export default function CollectionCase() {
  const { kind } = useLocalSearchParams<{ kind: CollectibleItem }>();
  const data = useAppData();
  const shelf = useShelves(data.meData).find((s) => s.kind === kind);
  const [filter, setFilter] = useState<Filter>('all');
  // The first screenful comes with the screen; the rest follow once it has opened.
  const [everything, setEverything] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setEverything(true), 450);
    return () => clearTimeout(t);
  }, []);
  if (!shelf) return <SheetScreen title="Collection" back><Empty title="Not found" body="" /></SheetScreen>;

  const list = filter === 'earned' ? shelf.earned : filter === 'locked' ? shelf.locked : [...shelf.earned, ...shelf.locked];
  const tierCounts = kind === 'ball-marker'
    ? TIERS.map((t) => ({ name: t.name, n: shelf.earned.filter((e) => e.tier === t.tier).length })).filter((t) => t.n > 0)
    : [];

  return (
    <SheetScreen title={shelf.title} back>
      <View style={styles.summary}>
        <View style={styles.summaryTop}>
          {shelf.premiumLocked ? <PremiumTag /> : <Text style={styles.count}>{shelf.earned.length}<Text style={styles.of}> / {shelf.total}</Text></Text>}
          {tierCounts.length ? <Text style={styles.tiers}>{tierCounts.map((t) => `${t.n} ${t.name}`).join(' · ')}</Text> : null}
        </View>
        {shelf.premiumLocked ? null : <ProgressBar variant="fairway" value={shelf.earned.length} max={shelf.total} />}
        <Text style={styles.hint}>{shelf.hint}</Text>
        {shelf.premiumLocked ? <Button label="See Premium" onPress={() => router.push('/premium?feature=framed-scorecard')} /> : null}
      </View>

      {shelf.premiumLocked || !(shelf.earned.length + shelf.locked.length) ? null : <Chips
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'earned', label: `Collected ${shelf.earned.length}` },
          { value: 'locked', label: `To earn ${shelf.locked.length}` },
        ]}
      />}

      {!(shelf.earned.length + shelf.locked.length) ? (
        <Empty
          title={shelf.premiumLocked ? 'Premium feature' : 'Play courses to fill this shelf'}
          body={shelf.premiumLocked ? 'With Premium, each course you play gets a scorecard framed with your best on every hole.' : 'Each course you play adds its pieces here, earned or still to earn.'}
        />
      ) : list.length === 0 ? (
        <Empty title={filter === 'earned' ? 'None yet' : 'All collected'} body={filter === 'earned' ? shelf.hint : 'You have every one of these. Nice.'} />
      ) : (
        <View style={styles.list}>
          {(everything ? list : list.slice(0, FIRST_ROWS)).map((e, i) => (
            <Animated.View key={`${e.course.id}-${e.def.id}`} entering={enterItem(i)}>
              <Row entry={e} kind={shelf.kind} />
            </Animated.View>
          ))}
        </View>
      )}
    </SheetScreen>
  );
}

/** One piece: its image on the left, the course name and the unlock date (or what you still need) on the right. */
function Row({ entry, kind }: { entry: ShelfEntry; kind: CollectibleItem }) {
  const { course, def, state, tier } = entry;
  const short = shortCourseName(course.name);
  const locked = !state.earned;
  const line = entryLine(entry, kind, entry.rounds);
  return (
    <Tap onPress={() => router.push(`/collectible/${course.id}/${def.id}`)} scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${short} ${def.name}, ${line.text}`} style={styles.row}>
      <View>
        <Collectible courseId={course.id} kind={kind} tier={tier} size={64} dim={locked} hole={ruleHole(def)} />
        {locked ? <View style={styles.lock}><LockMark /></View> : null}
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowName, locked && styles.rowNameLocked]} numberOfLines={2}>{short}</Text>
        <Text style={[styles.rowLine, locked && styles.rowLineLocked]} numberOfLines={2}>{line.text}</Text>
        {state.progress && locked ? <ProgressBar variant="segments" value={state.progress.current} max={state.progress.target} /> : null}
      </View>
      <Icon name="chevron-right" size={16} color={colors.inkMuted} strokeWidth={2} />
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  summary: { gap: space.sm, padding: space.lg, backgroundColor: colors.creamLight, borderRadius: radius.xl, ...shadow.card },
  summaryTop: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  count: { fontFamily: fonts.displayBold, fontSize: 32, color: colors.fairway },
  of: { fontFamily: fonts.body, fontSize: 15, color: colors.inkMuted },
  tiers: { ...type.caption, color: colors.inkMuted },
  hint: { ...type.caption, color: colors.inkMuted },
  list: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, backgroundColor: colors.creamLight, borderRadius: radius.xl, ...shadow.card },
  rowText: { flex: 1, gap: 3 },
  rowName: { fontFamily: fonts.display, fontSize: 17, lineHeight: 21, color: colors.ink },
  rowNameLocked: { color: colors.inkMuted },
  rowLine: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  rowLineLocked: { color: colors.fairway },
  lock: { position: 'absolute', right: 0, bottom: 0 },
}));
