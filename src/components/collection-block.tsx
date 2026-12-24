import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { CollectionArt, openCollectionItem } from '@/components/collection-tile';
import { Tap } from '@/components/motion';
import { SectionHeader } from '@/components/ui';
import { useAppData, type PlayerData } from '@/state/app-data';
import { useCollectionItems } from '@/state/collection-items';
import { colors, radius, shadow, space, themed, type } from '@/theme';

const SHOWN = 4;

/** The profile's Collection: the newest few things, and the way to all of them. */
export function CollectionBlock({ pd }: { pd: PlayerData }) {
  const data = useAppData();
  const items = useCollectionItems(pd);
  const owner = pd.player.id === data.me.id ? undefined : pd.player.id;
  const all = () => router.push(`/trophies?player=${pd.player.id}`);
  const [width, setWidth] = useState(0);
  const size = Math.floor((width - space.sm * (SHOWN - 1)) / SHOWN);

  return (
    <View style={{ gap: space.md }}>
      <SectionHeader title="Collection" action={items.length ? 'See all' : undefined} onAction={all} />
      <View style={styles.block}>
        <View style={styles.row} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          {width ? items.slice(0, SHOWN).map((i) => (
            <Tap key={i.key} onPress={() => openCollectionItem(i, owner)} scaleTo={0.93} accessibilityRole="button" accessibilityLabel={`${i.name} ${i.kind}`}>
              <CollectionArt item={i} size={Math.min(size, 80)} />
            </Tap>
          )) : null}
        </View>
        <Text style={styles.count}>{items.length ? `${items.length} ${items.length === 1 ? 'piece' : 'pieces'}` : 'Nothing collected yet.'}</Text>
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  block: { backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.md, gap: space.sm, ...shadow.card },
  row: { flexDirection: 'row', gap: space.sm },
  count: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
}));
