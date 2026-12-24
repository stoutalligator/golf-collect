import { router } from 'expo-router';
import { Share, StyleSheet, Text, View } from 'react-native';

import { Icon, type IconName } from '@/components/icons';
import { Tap } from '@/components/motion';
import { ProfileView } from '@/components/profile-view';
import { IconButton } from '@/components/ui';
import { appName } from '@/lib/legal';
import { useAppData } from '@/state/app-data';
import { useAuth } from '@/state/auth';
import { colors, fonts, shadow, space, themed, type } from '@/theme';

export default function Profile() {
  const data = useAppData();
  const auth = useAuth();
  const pending = data.requests.incoming.length;
  const share = () => {
    const handle = data.me.username ? `@${data.me.username}` : data.me.name;
    Share.share({ message: `Add me on ${appName()}: search for ${handle}.` }).catch(() => {});
  };

  return (
    <ProfileView
      pd={data.meData}
      headerRight={<IconButton name="settings" label="Settings" onPress={() => router.push('/settings')} />}
      actions={
        <View style={styles.actions}>
          {auth.offline ? null : <Action icon="pencil" label="Edit" onPress={() => router.push('/account')} />}
          <Action icon="users" label="Friends" count={pending} onPress={() => router.push('/friends')} />
          <Action icon="trophy" label="Badges" onPress={() => router.push('/achievements')} />
          {auth.offline ? null : <Action icon="share" label="Share" onPress={share} />}
        </View>
      }
    />
  );
}

/** A round button with its name under it; `count` marks something waiting. */
function Action({ icon, label, count = 0, onPress }: { icon: IconName; label: string; count?: number; onPress: () => void }) {
  return (
    <Tap onPress={onPress} scaleTo={0.92} accessibilityRole="button" accessibilityLabel={count ? `${label}, ${count} waiting` : label} style={styles.action}>
      <View style={styles.circle}>
        <Icon name={icon} size={22} color={colors.fairway} strokeWidth={1.8} />
        {count ? <View style={styles.count}><Text style={styles.countText} maxFontSizeMultiplier={1.1}>{count}</Text></View> : null}
      </View>
      <Text style={styles.label} maxFontSizeMultiplier={1.2}>{label}</Text>
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'space-around', marginTop: -space.xs },
  action: { alignItems: 'center', gap: 4, minWidth: 64 },
  circle: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.creamLight, alignItems: 'center', justifyContent: 'center', ...shadow.button },
  count: { position: 'absolute', top: 0, right: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: fonts.bodyBold, fontSize: 11, color: colors.white },
  label: { ...type.caption, color: colors.inkMuted },
}));
