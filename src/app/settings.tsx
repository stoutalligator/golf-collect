/**
 * Settings (Profile → Settings): appearance and notifications, course data credits, privacy policy and terms, and
 * account actions (delete all rounds, sign out, delete account).
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { PremiumMark, PremiumTag } from '@/components/premium';
import { ActionSheet, Button, Card, Chips, Group, ListRow, SheetScreen } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { pushEnabled, pushSupported, setPushEnabled } from '@/lib/push';
import { useAppData } from '@/state/app-data';
import { useAppearance, type AppearancePref } from '@/state/appearance';
import { useAuth } from '@/state/auth';
import { colors, fonts, space, themed, type } from '@/theme';

export default function Settings() {
  const data = useAppData();
  const auth = useAuth();
  const appearance = useAppearance();
  const [signingOut, setSigningOut] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notify, setNotify] = useState<boolean | null>(null);
  const [notifyNote, setNotifyNote] = useState<string | null>(null);
  useEffect(() => {
    if (pushSupported) pushEnabled().then(setNotify);
  }, []);
  const toggleNotify = async () => {
    const next = !notify;
    setNotify(next);
    const why = await setPushEnabled(next, auth.offline ? null : auth.userId);
    setNotifyNote(why === 'denied' ? 'Notifications are off for this app in iOS Settings → Notifications.' : why === 'no-token' ? 'Push isn’t available in this build yet.' : null);
  };

  return (
    <SheetScreen title="Settings" back refreshable={false}>
      {auth.offline ? null : (
        <Group>
          <ListRow label="Personalize" sub="Your painting on Home and your profile" onPress={() => router.push('/looks')} right={data.premium ? undefined : <PremiumTag />} />
          <ListRow label="Premium" sub={data.premium ? (data.premiumStatus.until ? `Active until ${formatDate(data.premiumStatus.until.slice(0, 10))}` : 'You have Premium') : 'Side matches, leagues, every stats window and more'} onPress={() => router.push('/premium')} right={<PremiumMark size={22} />} />
        </Group>
      )}
      <Card style={styles.card}>
        <Text style={styles.label}>Appearance</Text>
        <Chips<AppearancePref>
          value={appearance.pref}
          onChange={appearance.setPref}
          options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
        />
        <Text style={styles.note}>System follows your iPhone’s Light/Dark setting.</Text>
        {pushSupported && notify !== null ? (
          <>
            <Text style={[styles.label, { marginTop: space.sm }]}>Notifications</Text>
            <Button variant="secondary" label={notify ? 'Notifications: on' : 'Notifications: off'} icon="bell" onPress={toggleNotify} />
            <Text style={styles.note}>Friend requests, event invites, comments and reactions, plus a reminder 2 hours before tee times.</Text>
            {notifyNote ? <Text style={styles.note}>{notifyNote}</Text> : null}
          </>
        ) : null}
      </Card>

      <Group>
        <ListRow icon="book" label="Course data & credits" sub="OpenStreetMap · OpenGolfAPI · licence" onPress={() => router.push('/data-sources')} />
        <ListRow icon="layers" label="Trading card preview" sub="The 2027 set (temporary)" onPress={() => router.push('/cards-preview')} />
        <ListRow icon="lock" label="Privacy policy" onPress={() => router.push('/privacy')} />
        <ListRow icon="book" label="Terms of service" onPress={() => router.push('/terms')} />
      </Group>

      <Card style={styles.card}>
        <Text style={styles.label}>Account</Text>
        {auth.offline ? (
          <>
            <Text style={styles.note}>Offline demo: running on bundled sample data (Supabase isn’t configured).</Text>
            {data.resetToSample ? <Button variant="secondary" label="Reset sample data" onPress={() => data.resetToSample!()} /> : null}
          </>
        ) : (
          <Text style={styles.note}>Signed in as {auth.email}</Text>
        )}
        <Button
          variant="secondary"
          label={confirmClear ? 'Tap again to delete all your rounds' : 'Delete all my rounds'}
          haptic="warning"
          onPress={async () => {
            if (!confirmClear) return setConfirmClear(true);
            setConfirmClear(false);
            await data.clearRounds();
          }}
        />
        {auth.offline ? null : (
          <>
            <Button
              label={signingOut ? 'Signing out…' : 'Sign out'}
              icon="lock"
              haptic="warning"
              disabled={signingOut}
              onPress={async () => {
                setSigningOut(true);
                await auth.signOut();
              }}
            />
            <View style={styles.dangerZone}>
              <Button variant="secondary" label="Delete account" icon="trash" haptic="warning" onPress={() => { setDeleteError(null); setConfirmDelete(true); }} />
              {deleteError ? <Text style={[styles.note, { color: colors.danger }]}>{deleteError}</Text> : null}
            </View>
          </>
        )}
      </Card>

      <ActionSheet
        visible={confirmDelete}
        title="Delete your account?"
        body="This permanently deletes your account, profile and photo, all your rounds and stats, your collection and badges, your friends, comments and reactions, and any leagues or events you organise (for all their members). Friends’ rounds you were tagged on keep their scores without your name linked. This can’t be undone."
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
  label: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  note: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  dangerZone: { gap: space.sm, marginTop: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
}));
