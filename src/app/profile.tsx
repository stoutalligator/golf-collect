import { router } from 'expo-router';

import { ProfileLink, ProfileView } from '@/components/profile-view';
import { AvatarStack } from '@/components/social';
import { Group } from '@/components/ui';
import { useAppData } from '@/state/app-data';
import { useAuth } from '@/state/auth';
import { space } from '@/theme';

export default function Profile() {
  const data = useAppData();
  const auth = useAuth();
  const pending = data.requests.incoming.length;

  return (
    <ProfileView pd={data.meData}>
      <Group inset={space.lg}>
        {auth.offline ? null : (
          <ProfileLink icon="user" label="Edit profile" sub={data.me.username ? `@${data.me.username}` : 'Name, username, home course, password'} onPress={() => router.push('/account')} />
        )}
        <ProfileLink
          icon="users"
          label="Friends"
          sub={pending ? `${data.friends.length} friends · ${pending} ${pending === 1 ? 'request' : 'requests'}` : `${data.friends.length} friends`}
          onPress={() => router.push('/friends')}
          right={<AvatarStack players={data.friends.slice(0, 4)} size={24} />}
        />
        <ProfileLink icon="calendar" label="Leagues & events" sub={`${data.events.length} ${data.events.length === 1 ? 'event' : 'events'}`} onPress={() => router.push('/events')} />
        <ProfileLink icon="chart" label="Your stats" sub="Trends, scoring and strokes by category" onPress={() => router.navigate('/stats')} />
        <ProfileLink icon="trophy" label="Badges" sub={`${data.achievements.filter((a) => a.earned).length} of ${data.achievements.filter((a) => !a.locked).length} earned`} onPress={() => router.push('/achievements')} />
        <ProfileLink icon="settings" label="Settings" sub="Appearance, notifications, privacy, account" onPress={() => router.push('/settings')} />
      </Group>
    </ProfileView>
  );
}
