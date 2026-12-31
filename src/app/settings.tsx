/**
 * Settings (the gear on your profile): your account, appearance, notifications, Premium, course data credits, privacy
 * policy and terms, and sign out. Deleting rounds or the account is on its own page (account-data).
 */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { PremiumMark, PremiumTag } from '@/components/premium';
import { Avatar } from '@/components/social';
import { Button, Card, Chips, Group, ListRow, SheetScreen } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { pushEnabled, pushSupported, setPushEnabled } from '@/lib/push';
import { useAppData } from '@/state/app-data';
import { useAppearance, type AppearancePref } from '@/state/appearance';
import { useAuth } from '@/state/auth';
import { ACCENTS, colors, fonts, space, themed, type } from '@/theme';

export default function Settings() {
  const data = useAppData();
  const auth = useAuth();
  const appearance = useAppearance();
  const [signingOut, setSigningOut] = useState(false);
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
        <Card onPress={() => router.push('/account')} style={styles.account}>
          <Avatar player={data.me} size={52} />
          <View style={{ flex: 1 }}>
            <Text style={styles.accountName} numberOfLines={1}>{data.me.name}</Text>
            <Text style={styles.note}>Edit profile</Text>
          </View>
          <Icon name="chevron-right" size={16} color={colors.inkMuted} />
        </Card>
      )}
      <Card style={styles.card}>
        <Text style={styles.label}>Appearance</Text>
        <Chips<AppearancePref>
          value={appearance.pref}
          onChange={appearance.setPref}
          options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]}
        />
        <Text style={styles.note}>System follows your iPhone’s Light/Dark setting.</Text>
        <Text style={[styles.label, { marginTop: space.sm }]}>Color</Text>
        <View style={styles.swatches}>
          {ACCENTS.map((a) => {
            const on = a.id === appearance.accent;
            return (
              <Tap key={a.id} haptic={on ? 'none' : 'select'} scaleTo={0.92} onPress={() => appearance.setAccent(a.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={a.name} style={styles.swatch}>
                <View style={[styles.swatchRing, on && styles.swatchRingOn]}>
                  <View style={[styles.swatchDot, { backgroundColor: appearance.scheme === 'dark' ? a.dark.main : a.light.main }]} />
                </View>
                <Text style={[styles.swatchName, on && styles.swatchNameOn]} numberOfLines={1}>{a.name}</Text>
              </Tap>
            );
          })}
        </View>
        {pushSupported && notify !== null ? (
          <>
            <Text style={[styles.label, { marginTop: space.sm }]}>Notifications</Text>
            <Button variant="secondary" label={notify ? 'Notifications: on' : 'Notifications: off'} icon="bell" onPress={toggleNotify} />
            <Text style={styles.note}>Friend requests, event invites, comments and reactions, plus a reminder 2 hours before tee times.</Text>
            {notifyNote ? <Text style={styles.note}>{notifyNote}</Text> : null}
          </>
        ) : null}
      </Card>

      {auth.offline ? null : (
        <Group>
          <ListRow label="Personalize" sub="Your painting on Home and your profile" onPress={() => router.push('/looks')} right={data.premium ? undefined : <PremiumTag />} />
          <ListRow label="Premium" sub={data.premium ? (data.premiumStatus.until ? `Active until ${formatDate(data.premiumStatus.until.slice(0, 10))}` : 'You have Premium') : 'Side matches, leagues, every stats window and more'} onPress={() => router.push('/premium')} right={<PremiumMark size={22} />} />
        </Group>
      )}

      <Group>
        {auth.offline ? null : <ListRow icon="user" label="Blocked players" onPress={() => router.push('/blocked')} />}
        <ListRow icon="book" label="Course data & credits" sub="OpenStreetMap · OpenGolfAPI · license" onPress={() => router.push('/data-sources')} />
        <ListRow icon="layers" label="Trading card preview" sub="See each finish and open a test pack (temporary)" onPress={() => router.push('/cards-preview')} />
        <ListRow icon="lock" label="Privacy policy" onPress={() => router.push('/privacy')} />
        <ListRow icon="book" label="Terms of service" onPress={() => router.push('/terms')} />
      </Group>

      <View style={{ gap: space.md }}>
        {auth.offline ? (
          <Text style={[styles.note, styles.center]}>Offline demo: running on bundled sample data (Supabase isn’t configured).</Text>
        ) : (
          <Button
            variant="secondary"
            label={signingOut ? 'Signing out…' : 'Sign out'}
            icon="lock"
            haptic="warning"
            disabled={signingOut}
            onPress={async () => {
              setSigningOut(true);
              await auth.signOut();
            }}
          />
        )}
        <Tap onPress={() => router.push('/account-data')} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>{auth.offline ? 'Delete rounds or reset data' : 'Delete rounds or account'}</Text>
        </Tap>
      </View>
    </SheetScreen>
  );
}

const styles = themed(() => StyleSheet.create({
  swatches: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.sm },
  swatch: { width: '33.33%', alignItems: 'center', gap: 4 },
  swatchRing: { padding: 3, borderRadius: 25, borderWidth: 2, borderColor: 'transparent' },
  swatchRingOn: { borderColor: colors.gold },
  swatchDot: { width: 40, height: 40, borderRadius: 20 },
  swatchName: { ...type.caption, color: colors.inkMuted },
  swatchNameOn: { color: colors.ink, fontFamily: fonts.bodySemibold },
  card: { padding: space.lg, gap: space.md },
  label: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  note: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  account: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md },
  accountName: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  center: { textAlign: 'center' },
  link: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway, textAlign: 'center' },
}));
