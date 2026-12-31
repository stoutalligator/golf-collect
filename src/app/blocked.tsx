import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Avatar } from '@/components/social';
import { Tap } from '@/components/motion';
import { Empty, Group, SheetScreen } from '@/components/ui';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

/** Settings → Blocked players. */
export default function Blocked() {
  const data = useAppData();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const blocked = data.blocked ?? [];

  const unblock = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      await data.unblockPlayer(id);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <SheetScreen title="Blocked players" back>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {blocked.length ? (
        <>
          <Group inset={space.lg}>
            {blocked.map((p) => (
              <View key={p.id} style={styles.row}>
                <Avatar player={p} size={42} />
                <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
                <Tap onPress={() => void unblock(p.id)} disabled={!!busy} haptic="tap" scaleTo={0.94} accessibilityRole="button" accessibilityLabel={`Unblock ${p.name}`} style={[styles.button, busy === p.id && { opacity: 0.5 }]}>
                  <Text style={styles.buttonText}>Unblock</Text>
                </Tap>
              </View>
            ))}
          </Group>
          <Text style={styles.note}>Unblocking doesn’t make you friends again: send a new request if you want to.</Text>
        </>
      ) : <Empty title="Nobody blocked" body="You can block a player from their profile, a friend request or one of their comments." />}
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  name: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.ink },
  button: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.rule, paddingHorizontal: space.md, paddingVertical: 8 },
  buttonText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  error: { ...type.body, fontSize: 14, color: colors.danger, textAlign: 'center' },
}));
