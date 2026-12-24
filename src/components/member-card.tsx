import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { homePaintingKeys } from '@/art';
import { SceneImage } from '@/art/components';
import { NameMark } from '@/components/premium';
import { Avatar } from '@/components/social';
import { rangeAverage, rangeLabel } from '@/domain/analytics';
import { formatMonthYear, oneDecimal, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, type PlayerData } from '@/state/app-data';
import { useStatsRange } from '@/state/stats-range';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

/** A profile's header: a club membership card over the player's painting, with handicap up front. */
export function MemberCard({ pd }: { pd: PlayerData }) {
  const data = useAppData();
  const p = pd.player;
  // Average over the Stats range last picked, the same number Stats and Home show.
  const [range] = useStatsRange();
  const home = p.homeCourseId ? data.courseById(p.homeCourseId) ?? data.courseSummary(p.homeCourseId) : undefined;
  const average = oneDecimal(rangeAverage(pd.rounds.map((r) => data.summaries.get(r.id)).filter((s): s is NonNullable<typeof s> => !!s && s.kind === 'course' && s.isComplete), range, todayISO()));
  const about = [p.username ? `@${p.username}` : '', p.memberSince ? `Member since ${formatMonthYear(p.memberSince)}` : ''].filter(Boolean).join('  ·  ');

  return (
    <View style={styles.lift}>
      <View style={styles.card}>
        <SceneImage artKeys={homePaintingKeys(!!p.premium, p.homeHero ? data.courseSummary(p.homeHero) : undefined)} seed={`profile-${p.id}`} style={StyleSheet.absoluteFill} />
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
            <Defs>
              <LinearGradient id="memberShade" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.fairwayDeep} stopOpacity="0.72" />
                <Stop offset="0.45" stopColor={colors.fairwayDeep} stopOpacity="0.3" />
                <Stop offset="0.82" stopColor={colors.fairwayDeep} stopOpacity="0.95" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width="1" height="1" fill="url(#memberShade)" />
          </Svg>
        </View>

        <View style={styles.who}>
          <View style={styles.ring}>
            <Avatar player={p} size={60} />
          </View>
          <View style={{ flex: 1, gap: 1 }}>
            <View style={styles.nameRow}>
              <Text style={styles.name} numberOfLines={1}>{p.name}</Text>
              <NameMark player={p} size={20} />
            </View>
            {about ? <Text style={styles.about}>{about}</Text> : null}
            {home ? <Text style={styles.about} numberOfLines={1}>Home: {shortCourseName(home.name)}</Text> : null}
          </View>
        </View>
        {p.tagline ? <Text style={styles.tagline} numberOfLines={2}>{p.tagline}</Text> : null}

        <View style={styles.stats}>
          <Stat big label="Handicap" value={pd.handicap === null ? '—' : pd.handicap.toFixed(1)} />
          <Stat label="Avg score" sub={rangeLabel(range)} value={average} />
          <Stat label="Courses" value={String(pd.coursesPlayed)} />
          <Stat label="Collected" value={String(pd.collectiblesEarned)} />
        </View>
      </View>
    </View>
  );
}

function Stat({ label, value, sub, big }: { label: string; value: string; sub?: string; big?: boolean }) {
  return (
    <View style={[styles.stat, big && { flex: 1.4 }]} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={[styles.value, big && styles.valueBig]} maxFontSizeMultiplier={1.2}>{value}</Text>
      <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.2}>{label}</Text>
      {sub ? <Text style={styles.sub} numberOfLines={1} maxFontSizeMultiplier={1.2}>{sub}</Text> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  lift: { borderRadius: radius.xl, backgroundColor: colors.fairwayDeep, ...shadow.card },
  card: { minHeight: 228, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.gold, overflow: 'hidden', padding: space.lg, gap: space.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ring: { padding: 2, borderRadius: 34, backgroundColor: colors.onDark },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.displayBold, fontSize: 25, lineHeight: 31, color: colors.onDark },
  about: { ...type.caption, color: colors.onDark },
  tagline: { fontFamily: fonts.displayItalic, fontSize: 15, color: colors.onDark },
  stats: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 'auto', paddingTop: space.lg },
  stat: { flex: 1, alignItems: 'center' },
  value: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 28, color: colors.onDark, fontVariant: ['lining-nums'] },
  valueBig: { fontSize: 42, lineHeight: 48, color: colors.gold },
  label: { ...type.caption, color: colors.onDarkMuted },
  sub: { ...type.caption, fontSize: 10, color: colors.onDarkMuted },
}));
