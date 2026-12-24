import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { CollectionArt, openCollectionItem } from '@/components/collection-tile';
import { Tap } from '@/components/motion';
import { Button, Empty, SearchField, SheetScreen } from '@/components/ui';
import { useAppData, type PlayerData } from '@/state/app-data';
import { useCollectionItems, type CollectionType } from '@/state/collection-items';
import { colors, fonts, radius, space, themed, type } from '@/theme';

type Tab = 'all' | CollectionType;
const TABS: { value: Tab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'ball-marker', label: 'Markers' },
  { value: 'pitch-marker', label: 'Pitch' },
  { value: 'bag-tag', label: 'Tags' },
  { value: 'patch', label: 'Patches' },
  { value: 'pin', label: 'Pins' },
  { value: 'framed-scorecard', label: 'Frames' },
  { value: 'cards', label: 'Cards' },
  { value: 'badges', label: 'Badges' },
];

/** Drawn a screenful or two at a time: a long collection is a lot of art. */
const PAGE = 30;

/** Everything a player has collected, by type or by name. Tapping one shows when and how they got it. */
export default function Trophies() {
  const { player } = useLocalSearchParams<{ player: string }>();
  const data = useAppData();
  const { loadPlayer } = data;
  const isMe = player === data.me.id;
  useEffect(() => { if (!isMe) void loadPlayer(player); }, [player, isMe, loadPlayer]);
  const pd = data.playerData(player);
  if (!pd) return <SheetScreen title="Collection" back><Empty title="Player not found" body="" /></SheetScreen>;
  return <Browse pd={pd} mine={isMe} />;
}

function Browse({ pd, mine }: { pd: PlayerData; mine: boolean }) {
  const items = useCollectionItems(pd);
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(PAGE);
  // Three across the screen.
  const width = Math.floor((useWindowDimensions().width - space.lg * 2 - space.sm * 2) / 3);
  const q = query.trim().toLowerCase();
  const list = items.filter((i) => (tab === 'all' || i.type === tab) && `${i.name} ${i.kind}`.toLowerCase().includes(q));
  const tabs = TABS.map((t) => ({ ...t, count: t.value === 'all' ? items.length : items.filter((i) => i.type === t.value).length })).filter((t) => t.value === 'all' || t.count);

  return (
    <SheetScreen
      title={mine ? 'Collection' : `${pd.player.name.split(' ')[0]}’s collection`}
      back
      headerExtra={<SearchField value={query} onChange={(v) => { setQuery(v); setLimit(PAGE); }} placeholder="Search course or badge" />}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rail} contentContainerStyle={styles.pills} keyboardShouldPersistTaps="handled">
        {tabs.map((t) => {
          const on = t.value === tab;
          return (
            <Tap key={t.value} onPress={() => { setTab(t.value); setLimit(PAGE); }} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, on && styles.pillOn]}>
              <Text style={[styles.pillText, on && styles.pillTextOn]}>{t.label} {t.count}</Text>
            </Tap>
          );
        })}
      </ScrollView>

      {!list.length ? (
        <Empty title={items.length ? 'No matches' : 'Nothing yet'} body={items.length ? 'Try another name or tab.' : 'What’s earned on the course shows up here.'} />
      ) : (
        <View style={styles.grid}>
          {list.slice(0, limit).map((i) => (
            <Tap key={i.key} onPress={() => openCollectionItem(i, mine ? undefined : pd.player.id)} scaleTo={0.95} accessibilityRole="button" accessibilityLabel={`${i.name} ${i.kind}`} style={{ width, alignItems: 'center', gap: 3 }}>
              <CollectionArt item={i} size={Math.min(width, 104)} />
              <Text style={styles.name} numberOfLines={1}>{i.name}</Text>
              <Text style={styles.kind} numberOfLines={1}>{i.kind}</Text>
            </Tap>
          ))}
        </View>
      )}
      {list.length > limit ? <Button label="Show more" variant="secondary" onPress={() => setLimit((n) => n + PAGE)} /> : null}
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  rail: { marginHorizontal: -space.lg, flexGrow: 0 },
  pills: { paddingHorizontal: space.lg, gap: space.sm },
  pill: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: space.sm, backgroundColor: colors.paper },
  pillOn: { backgroundColor: colors.fairway },
  pillText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  pillTextOn: { color: colors.cream },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, rowGap: space.lg },
  name: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink, textAlign: 'center' },
  kind: { ...type.caption, fontSize: 11, color: colors.inkMuted, textAlign: 'center' },
}));
