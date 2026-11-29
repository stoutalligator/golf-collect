import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { useAppData } from '@/state/app-data';
import { colors, radius, space, themed, type } from '@/theme';

/**
 * Saves the server refused (e.g. a friend finished their round before your edit to their card uploaded). They're
 * dropped instead of retried forever, so the player is told once here. `roundIds` limits them to some rounds.
 */
export function SyncNotices({ roundIds }: { roundIds?: string[] }) {
  const data = useAppData();
  const notices = data.sync.rejected.filter((n) => !roundIds || roundIds.includes(n.roundId));
  if (!notices.length) return null;
  return (
    <View style={styles.wrap}>
      {notices.map((n) => (
        <View key={n.id} style={styles.notice} accessibilityLiveRegion="polite">
          <Icon name="bell" size={14} color={colors.gold} />
          <Text style={styles.text}>{n.text}</Text>
          <Tap haptic="tap" scaleTo={0.9} onPress={() => data.dismissSyncNotice(n.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Dismiss">
            <Icon name="x" size={16} color={colors.inkMuted} />
          </Tap>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { gap: space.sm },
  notice: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.goldSoft },
  text: { flex: 1, ...type.caption, fontSize: 12, color: colors.ink },
}));
