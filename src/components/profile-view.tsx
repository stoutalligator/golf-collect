import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { homePaintingKeys } from '@/art';
import { SceneImage } from '@/art/components';
import { Animated, enterItem } from '@/components/motion';
import { Backdrop } from '@/components/backdrop';
import type { IconName } from '@/components/icons';
import { RoundRow } from '@/components/round-card';
import { TrophyCase } from '@/components/showcase';
import { Avatar } from '@/components/social';
import { NameMark } from '@/components/premium';
import { Group, IconButton, ListRow, SectionHeader, StatStrip, usePullToRefresh } from '@/components/ui';
import { formatMonthYear, oneDecimal, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, type PlayerData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';
import { rangeAverage, rangeLabel } from '@/domain/analytics';
import { useStatsRange } from '@/state/stats-range';

/** Profile layout shared by your own profile and a friend's. */
export function ProfileView({ pd, headerRight, children }: { pd: PlayerData; headerRight?: ReactNode; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const pull = usePullToRefresh();
  const p = pd.player;
  const isMe = p.id === data.me.id;
  // Average over the Stats range last picked, the same number Stats and Home show.
  const [range] = useStatsRange();
  const home = p.homeCourseId ? data.courseById(p.homeCourseId) ?? data.courseSummary(p.homeCourseId) : undefined;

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
          <View>
            <View style={styles.cover}>
              <SceneImage artKeys={homePaintingKeys(!!p.premium, p.homeHero ? data.courseSummary(p.homeHero) : undefined)} seed={`profile-${p.id}`} style={StyleSheet.absoluteFill} />
            </View>
            <View style={styles.avatarWrap}>
              <Avatar player={p} size={88} />
            </View>
          </View>

          <View style={styles.identity}>
            <View style={styles.nameRow}>
              <Text style={styles.name}>{p.name}</Text>
              <NameMark player={p} size={22} />
            </View>
            {p.username ? <Text style={styles.since}>@{p.username}</Text> : null}
            {p.tagline ? <Text style={styles.tagline}>{p.tagline}</Text> : null}
            <Text style={styles.since}>
              {p.memberSince ? `Member since ${formatMonthYear(p.memberSince)}` : ''}
              {home ? `  ·  Home: ${shortCourseName(home.name)}` : ''}
            </Text>
          </View>

          <Animated.View entering={enterItem(0)}>
            <StatStrip
              compact
              items={[
                { label: 'Handicap', value: pd.handicap === null ? '—' : pd.handicap.toFixed(1) },
                { label: 'Avg score', sub: rangeLabel(range), value: oneDecimal(rangeAverage(pd.rounds.map((r) => data.summaries.get(r.id)).filter((s): s is NonNullable<typeof s> => !!s && s.kind === 'course' && s.isComplete), range, todayISO())) },
                { label: 'Courses', value: String(pd.coursesPlayed) },
                { label: 'Collected', value: String(pd.collectiblesEarned) },
              ]}
            />
          </Animated.View>

          <TrophyCase pd={pd} />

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

/** Row for profile links (friends, stats, badges); kept as a named export for existing callers. */
export function ProfileLink({ icon, label, sub, onPress, right }: { icon: IconName; label: string; sub?: string; onPress: () => void; right?: ReactNode }) {
  return <ListRow icon={icon} label={label} sub={sub} onPress={onPress} right={right} />;
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.md },
  headerTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.fairway },
  body: { paddingHorizontal: space.lg, gap: space.xl },
  cover: { height: 150, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: colors.paper },
  avatarWrap: { alignSelf: 'center', marginTop: -48, padding: 4, borderRadius: 52, backgroundColor: colors.cream, ...shadow.control },
  identity: { alignItems: 'center', gap: 2, marginTop: -space.md },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.fairway, textAlign: 'center' },
  tagline: { fontFamily: fonts.displayItalic, fontSize: 16, color: colors.ink, textAlign: 'center' },
  since: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center', marginTop: 4 },
  caseEmpty: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center', paddingVertical: space.sm },
}));
