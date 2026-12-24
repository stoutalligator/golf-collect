/** Settings → Delete rounds or account. Kept apart from Sign out so neither is a slip of the thumb. */
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { ActionSheet, Button, Card, SheetScreen } from '@/components/ui';
import { useAppData } from '@/state/app-data';
import { useAuth } from '@/state/auth';
import { colors, fonts, space, themed, type } from '@/theme';

export default function AccountData() {
  const data = useAppData();
  const auth = useAuth();
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  return (
    <SheetScreen title="Delete data" back refreshable={false}>
      <Card style={styles.card}>
        <Text style={styles.label}>Rounds</Text>
        <Text style={styles.note}>Removes every round you’ve logged and what you earned from them. Your account stays.</Text>
        <Button variant="secondary" label="Delete all my rounds" icon="trash" haptic="warning" onPress={() => { setClearError(null); setConfirmClear(true); }} />
        {clearError ? <Text style={[styles.note, styles.error]}>{clearError}</Text> : null}
        {auth.offline && data.resetToSample ? <Button variant="secondary" label="Reset sample data" onPress={() => data.resetToSample!()} /> : null}
      </Card>

      {auth.offline ? null : (
        <Card style={styles.card}>
          <Text style={styles.label}>Account</Text>
          <Text style={styles.note}>Signed in as {auth.email}. Deleting your account removes everything in it for good.</Text>
          <Button variant="secondary" label="Delete account" icon="trash" haptic="warning" onPress={() => { setDeleteError(null); setConfirmDelete(true); }} />
          {deleteError ? <Text style={[styles.note, styles.error]}>{deleteError}</Text> : null}
        </Card>
      )}

      <ActionSheet
        visible={confirmClear}
        title="Delete all your rounds?"
        body="Every round you’ve logged is removed, with the stats, collectibles and badges earned from them. This can’t be undone."
        onClose={() => setConfirmClear(false)}
        actions={[{
          label: 'Delete all my rounds',
          icon: 'trash',
          destructive: true,
          onPress: async () => {
            try {
              await data.clearRounds();
            } catch {
              setClearError('Couldn’t delete your rounds. Check your connection and try again.');
            }
            setConfirmClear(false);
          },
        }]}
      />

      <ActionSheet
        visible={confirmDelete}
        title="Delete your account?"
        body="This permanently deletes your account, profile and photo, all your rounds and stats, your collection and badges, your friends, comments and reactions, and any leagues or events you organize (for all their members). Friends’ rounds you were tagged on keep their scores without your name linked. This can’t be undone."
        onClose={() => setConfirmDelete(false)}
        actions={[{
          label: 'Delete my account',
          icon: 'trash',
          destructive: true,
          onPress: async () => {
            const error = await auth.deleteAccount();
            setConfirmDelete(false);
            if (error) setDeleteError(error);
          },
        }]}
      />
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { padding: space.lg, gap: space.md },
  label: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  note: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  error: { color: colors.danger },
}));
