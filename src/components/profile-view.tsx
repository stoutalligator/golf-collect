import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/backdrop';
import { CollectionBlock } from '@/components/collection-block';
import { MemberCard } from '@/components/member-card';
import { RoundRow } from '@/components/round-card';
import { TrophyCase } from '@/components/showcase';
import { Group, IconButton, SectionHeader, usePullToRefresh } from '@/components/ui';
import { useAppData, type PlayerData } from '@/state/app-data';
import { colors, fonts, space, themed, type } from '@/theme';

/** Profile layout shared by your own profile and a friend's. */
export function ProfileView({ pd, headerRight, actions, children }: {
  pd: PlayerData; headerRight?: ReactNode;
  /** Buttons under the member card. */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const pull = usePullToRefresh();
  const p = pd.player;
  const isMe = p.id === data.me.id;
  const recent = pd.rounds.filter((r) => r.status === 'complete').slice(0, 3);

  return (
    <View style={styles.root}>
      <Backdrop />
      <ScrollView {...pull.scroll} contentContainerStyle={{ paddingTop: insets.top + space.xs, paddingBottom: space.xxl * 3 }}>
        {pull.loader}
        <View style={styles.topRow}>
          <IconButton name="chevron-left" label="Back" onPress={() => router.back()} />
          <Text style={styles.headerTitle}>{isMe ? 'Profile' : 'Friend'}</Text>
          <View style={{ width: 40, alignItems: 'flex-end' }}>{headerRight}</View>
        </View>

        <View style={styles.body}>
          <MemberCard pd={pd} />

          {actions}

          <TrophyCase pd={pd} />

          <CollectionBlock pd={pd} />

          {children}

          <View style={{ gap: space.md }}>
            <SectionHeader title="Recent Rounds" action={isMe ? 'See All' : undefined} onAction={isMe ? () => router.navigate('/stats?view=rounds') : undefined} />
            {recent.length ? (
              <Group inset={space.md}>
                {recent.map((r) => <RoundRow key={r.id} round={r} summary={data.summaries.get(r.id)} name={data.roundCourseName(r)} />)}
              </Group>
            ) : <Text style={styles.caseEmpty}>No rounds yet.</Text>}
          </View>
        </View>
      </ScrollView>
      {/* Keeps the page from scrolling under the clock. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, overflow: 'hidden', backgroundColor: colors.cream }}>
        <Backdrop />
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.md },
  headerTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  body: { paddingHorizontal: space.lg, gap: space.xl },
  caseEmpty: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center', paddingVertical: space.sm },
}));
