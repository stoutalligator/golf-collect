import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, badgeBack, badgeProps, FlipBadge } from '@/components/badge';
import { Icon } from '@/components/icons';
import { Animated, popIn, Tap } from '@/components/motion';
import { Avatar } from '@/components/social';
import { Card, Empty, IconButton, ProgressBar } from '@/components/ui';
import { tierLine, tierName } from '@/domain/achievements';
import { formatDate } from '@/lib/format';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

/** Background circle and the badge drawn inside it (~75%, so every shape keeps an even margin). */
const DISC = 236;
const ART = 178;

const CATEGORY = { scoring: 'Scoring', green: 'Tee to green', courses: 'Rounds and courses', friends: 'Friends and tournaments', sim: 'Simulator' } as const;

export default function AchievementDetail() {
  const { id, player } = useLocalSearchParams<{ id: string; player?: string }>();
  const insets = useSafeAreaInsets();
  const data = useAppData();
  // With `player`, a friend's badge: when they earned it.
  const theirs = !!player && player !== data.me.id ? data.playerData(player) : undefined;
  const a = (theirs?.achievements ?? data.achievements).find((x) => x.def.id === id);
  if (!a) return <Empty title="Badge not found" body="" />;
  // Repeat badges point at the latest time; one-offs at the round that earned them.
  const roundId = a.def.repeat ? a.log?.[a.log.length - 1] : a.earnedRoundId;
  const round = roundId ? data.roundById(roundId) : undefined;
  const back = badgeBack(a);
  const friends = data.friends.map((f) => ({ f, s: data.playerData(f.id)?.achievements.find((x) => x.def.id === id) }));
  // A secret badge you haven't earned stays a mystery (friends who have it are still listed).
  const hidden = !!a.def.secret && !a.earned;

  return (
    <View style={styles.root}>
      <View style={[styles.stage, { paddingTop: insets.top + space.sm }]}>
        <View style={[styles.topRow, { top: insets.top + space.sm }]}>
          <IconButton name="chevron-left" label="Back" onPress={() => router.back()} />
        </View>
        {/* The circle and the art share one box, so the art is always centered in it with an even margin. */}
        <View style={styles.disc}>
          <Animated.View entering={popIn(0, { from: 0.9, duration: 420 })}>
            {back ? <FlipBadge {...badgeProps(a)} size={ART} back={back} label={a.def.name} /> : <Badge {...badgeProps(a)} size={ART} />}
          </Animated.View>
        </View>
      </View>

      <ScrollView style={styles.sheet} contentContainerStyle={styles.sheetContent}>
        <Text style={styles.title}>{hidden ? 'Secret badge' : a.def.name}</Text>
        <Text style={styles.subtitle}>{theirs ? `${theirs.player.name.split(' ')[0]} · ` : ''}{CATEGORY[a.def.category]}{a.def.repeat ? ' · every time' : ''}{a.def.track === 'sim' ? ' · sim track' : ''}</Text>
        <Text style={styles.body}>{hidden ? 'Hidden until you earn it. It happens on the course, so keep playing.' : a.def.description}</Text>

        {a.def.tiers ? (
          // Tier ladder: each tier with the date it was reached, then the running count toward the next.
          <Card style={styles.progress}>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>{a.tier ? tierName(a.tier).toUpperCase() : 'NOT YET RANKED'}</Text>
              <Text style={styles.progressValue}>{tierLine(a)}</Text>
            </View>
            <ProgressBar value={Math.min(a.current, a.target)} max={a.target} />
            {a.def.tiers.map((t) => {
              const reached = a.tierRounds?.[t.tier];
              return (
                <View key={t.tier} style={styles.tierRow}>
                  <Badge id={a.def.id} tier={reached ? t.tier : undefined} earned={!!reached} size={30} />
                  <Text style={[styles.tierName, !reached && { color: colors.inkMuted }]}>{tierName(t.tier)}</Text>
                  <Text style={styles.tierAt}>{t.at.toLocaleString('en-US')}</Text>
                  <Text style={styles.tierWhen}>{reached ? formatDate(reached.date) : '—'}</Text>
                </View>
              );
            })}
          </Card>
        ) : a.earned ? (
          <Card style={styles.earned} onPress={round ? () => router.push(`/round/${round.id}`) : undefined}>
            <Icon name="check" size={18} color={colors.fairway} strokeWidth={2.2} />
            <View style={{ flex: 1 }}>
              <Text style={styles.earnedText}>{a.def.repeat ? `Earned ${a.times === 1 ? 'once' : `${a.times} times`} · last ${a.lastOn ? formatDate(a.lastOn) : ''}` : `Earned ${a.earnedOn ? formatDate(a.earnedOn) : ''}`}</Text>
              {round ? <Text style={styles.earnedSub}>{data.roundCourseName(round)}</Text> : null}
            </View>
            {round ? <Icon name="chevron-right" size={16} color={colors.inkMuted} /> : null}
          </Card>
        ) : hidden ? null : (
          <Card style={styles.progress}>
            <View style={styles.progressHead}>
              <Text style={styles.progressLabel}>PROGRESS</Text>
              <Text style={styles.progressValue}>{a.current} / {a.target}</Text>
            </View>
            <ProgressBar value={a.current} max={a.target} />
          </Card>
        )}

        <Text style={styles.section}>Friends</Text>
        <Card style={{ paddingHorizontal: space.lg }}>
          {friends.map(({ f, s }, i) => (
            <Tap key={f.id} onPress={() => router.push(`/player/${f.id}`)} scaleTo={0.985} accessibilityRole="button" style={[styles.friendRow, i > 0 && styles.friendRule]}>
              <Avatar player={f} size={32} />
              <Text style={styles.friendName}>{f.name}</Text>
              {s?.earned ? (
                <Text style={styles.friendHave}>{s.def.tiers ? tierLine(s) : s.def.repeat ? `×${s.times}` : `Earned ${s.earnedOn ? formatDate(s.earnedOn) : ''}`}</Text>
              ) : (
                <Text style={styles.friendProgress}>{hidden ? 'Not yet' : s ? `${s.current}/${s.target}` : '—'}</Text>
              )}
            </Tap>
          ))}
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  tierRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  tierName: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
  tierAt: { width: 56, ...type.caption, color: colors.inkMuted, textAlign: 'right', fontVariant: ['tabular-nums'] },
  tierWhen: { width: 92, ...type.caption, color: colors.inkMuted, textAlign: 'right' },
  root: { flex: 1, backgroundColor: colors.cream },
  stage: { height: 320, backgroundColor: colors.cream, alignItems: 'center', justifyContent: 'center' },
  topRow: { position: 'absolute', left: space.lg, right: space.lg, flexDirection: 'row', zIndex: 2 },
  disc: { width: DISC, height: DISC, borderRadius: DISC / 2, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, backgroundColor: colors.cream },
  sheetContent: { padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2 },
  title: { fontFamily: fonts.displayBold, fontSize: 30, lineHeight: 36, color: colors.fairway, textAlign: 'center' },
  subtitle: { ...type.caption, fontSize: 13, color: colors.inkMuted, textAlign: 'center', marginTop: -space.sm },
  body: { ...type.body, color: colors.ink, textAlign: 'center' },
  earned: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md },
  earnedText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  earnedSub: { ...type.caption, color: colors.inkMuted },
  progress: { padding: space.lg, gap: space.sm },
  progressHead: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { ...type.label, fontSize: 10, color: colors.goldText },
  progressValue: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
  section: { ...type.displayS, color: colors.ink, marginTop: space.sm },
  friendRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 10, borderRadius: radius.sm },
  friendRule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  friendName: { flex: 1, ...type.body, color: colors.ink },
  friendHave: { ...type.caption, color: colors.fairway, fontFamily: fonts.bodySemibold },
  friendProgress: { ...type.caption, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
}));
