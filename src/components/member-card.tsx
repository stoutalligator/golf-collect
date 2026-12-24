import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

import { homePaintingKeys } from '@/art';
import { SceneImage } from '@/art/components';
import { Tap } from '@/components/motion';
import { NameMark } from '@/components/premium';
import { Avatar } from '@/components/social';
import { rangeAverage, rangeLabel } from '@/domain/analytics';
import { mostPlayedCourse } from '@/domain/mostPlayed';
import { formatMonthYear, oneDecimal, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData, type PlayerData } from '@/state/app-data';
import { useStatsRange } from '@/state/stats-range';
import { colors, fonts, palettes, radius, shadow, space, themed, type } from '@/theme';

const HEIGHT = 372;

/** The contour lines that rise out of the bottom of the painting. Fixed, built once, on a 370 x 200 field. */
const LINES = ([[320, 190], [40, 260]] as const).flatMap(([cx, cy]) => {
  const rings: string[] = [];
  for (let r = 18; r < 230; r += 17) {
    let d = '';
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const q = r * (1 + 0.13 * Math.sin(3 * a + r / 40) + 0.07 * Math.cos(5 * a));
      d += `${i ? 'L' : 'M'}${(cx + q * 1.25 * Math.cos(a)).toFixed(1)} ${(cy + q * 0.8 * Math.sin(a)).toFixed(1)}`;
    }
    rings.push(`${d}Z`);
  }
  return rings;
}).join('');

/**
 * A profile's header: a club card that turns over. The front is the player's painting with their name and tagline;
 * the back has member since, the headline numbers, and pins for the home course and this year's most played.
 */
export function MemberCard({ pd }: { pd: PlayerData }) {
  const data = useAppData();
  const p = pd.player;
  const today = todayISO();
  // Average over the Stats range last picked, the same number Stats and Home show.
  const [range] = useStatsRange();
  const courseOf = (id: string) => data.courseById(id) ?? data.courseSummary(id);
  const home = p.homeCourseId ? courseOf(p.homeCourseId) : undefined;
  const top = mostPlayedCourse(pd.rounds, today);
  const topCourse = top ? courseOf(top.courseId) : undefined;
  // A chosen painting is a Premium look; otherwise the seasonal one.
  const painted = p.premium && p.homeHero ? data.courseSummary(p.homeHero) : undefined;
  const keys = homePaintingKeys(!!p.premium, painted);
  const average = oneDecimal(rangeAverage(pd.rounds.map((r) => data.summaries.get(r.id)).filter((s): s is NonNullable<typeof s> => !!s && s.kind === 'course' && s.isComplete), range, today));
  const stats = [
    { value: pd.handicap === null ? '—' : pd.handicap.toFixed(1), label: 'Handicap' },
    { value: average, label: 'Avg score', sub: rangeLabel(range) },
    { value: String(pd.coursesPlayed), label: 'Courses' },
    { value: String(pd.collectiblesEarned), label: 'Collected' },
  ];

  const turn = useSharedValue(0);
  const [flipped, setFlipped] = useState(false);
  // Each face hides itself past the half turn (backfaceVisibility isn't reliable for SVG on every platform).
  const front = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 1 : 0, transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180}deg` }] }));
  const rear = useAnimatedStyle(() => ({ opacity: turn.value < 0.5 ? 0 : 1, transform: [{ perspective: 1200 }, { rotateY: `${turn.value * 180 - 180}deg` }] }));
  const flip = () => {
    turn.value = withTiming(flipped ? 0 : 1, { duration: 600, easing: Easing.out(Easing.cubic) });
    setFlipped(!flipped);
  };

  const spoken = flipped
    ? [p.memberSince ? `Member since ${formatMonthYear(p.memberSince)}` : '', ...stats.map((s) => `${s.label} ${s.value}`), home ? `Home course ${home.name}` : '', topCourse ? `Most played ${topCourse.name}` : ''].filter(Boolean).join(', ')
    : [p.name, p.tagline].filter(Boolean).join(', ');

  return (
    <Tap haptic="press" scaleTo={0.985} onPress={flip} style={styles.card} accessibilityRole="button" accessibilityLabel={`${spoken}. Turn card over`}>
      <Animated.View style={[styles.face, front]}>
        <View style={styles.clip}>
          <SceneImage artKeys={keys} seed={`profile-${p.id}`} style={StyleSheet.absoluteFill} />
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
              <Defs>
                <LinearGradient id="memberShade" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0.4" stopColor={palettes.light.fairway} stopOpacity="0" />
                  <Stop offset="0.64" stopColor={palettes.light.fairway} stopOpacity="0.8" />
                  <Stop offset="0.85" stopColor={palettes.light.fairway} stopOpacity="0.98" />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="1" height="1" fill="url(#memberShade)" />
            </Svg>
          </View>
          <View pointerEvents="none" style={styles.lines}>
            <Svg width="100%" height="100%" viewBox="0 0 370 200" preserveAspectRatio="xMidYMax slice">
              <Defs>
                <LinearGradient id="memberLines" x1="0" y1="0" x2="0" y2="200" gradientUnits="userSpaceOnUse">
                  <Stop offset="0.05" stopColor={palettes.light.onDark} stopOpacity="0" />
                  <Stop offset="0.55" stopColor={palettes.light.onDark} stopOpacity="0.04" />
                  <Stop offset="1" stopColor={palettes.light.onDark} stopOpacity="0.1" />
                </LinearGradient>
              </Defs>
              <Path d={LINES} fill="none" stroke="url(#memberLines)" strokeWidth={1} />
            </Svg>
          </View>
          {painted ? <Text style={styles.caption} numberOfLines={1} maxFontSizeMultiplier={1.2}>{shortCourseName(painted.name)}</Text> : null}
          <Turn label="Stats" />
          <View style={styles.ident}>
            <View style={styles.ring}>
              <Avatar player={p} size={62} />
            </View>
            <View style={{ flex: 1, gap: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1} maxFontSizeMultiplier={1.2}>{p.name}</Text>
                <NameMark player={p} size={20} />
              </View>
              {p.tagline ? <Text style={styles.tagline} numberOfLines={2} maxFontSizeMultiplier={1.2}>{p.tagline}</Text> : null}
              {p.username ? <Text style={styles.handle} numberOfLines={1} maxFontSizeMultiplier={1.2}>@{p.username}</Text> : null}
            </View>
          </View>
        </View>
      </Animated.View>

      <Animated.View style={[styles.face, rear]} pointerEvents="none">
        <View style={[styles.clip, styles.back]}>
          <View style={styles.strip}>
            <SceneImage artKeys={keys} seed={`profile-${p.id}`} style={StyleSheet.absoluteFill} />
            <Turn label="Card" />
          </View>
          {p.memberSince ? (
            <View style={styles.since}>
              <Text style={styles.kicker} maxFontSizeMultiplier={1.2}>Member since</Text>
              <Text style={styles.sinceText} maxFontSizeMultiplier={1.2}>{formatMonthYear(p.memberSince)}</Text>
            </View>
          ) : null}
          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} style={styles.stat}>
                <Text style={styles.value} maxFontSizeMultiplier={1.2}>{s.value}</Text>
                <Text style={styles.label} numberOfLines={1} maxFontSizeMultiplier={1.2}>{s.label}</Text>
                {s.sub ? <Text style={styles.sub} numberOfLines={1} maxFontSizeMultiplier={1.2}>{s.sub}</Text> : null}
              </View>
            ))}
          </View>
          <View style={styles.pins}>
            <Pin kind="home" title="Home course" name={home ? shortCourseName(home.name) : 'Not set'} note={home ? `${home.city}, ${home.state}` : ''} />
            <Pin kind="flag" title={`Most played ${today.slice(0, 4)}`} name={topCourse ? shortCourseName(topCourse.name) : '—'} note={top ? `${top.rounds} ${top.rounds === 1 ? 'round' : 'rounds'}` : 'No rounds yet'} />
          </View>
        </View>
      </Animated.View>
    </Tap>
  );
}

/** The corner cue that the card turns over (the whole card is the button). */
function Turn({ label }: { label: string }) {
  return (
    <View style={styles.turn}>
      <Text style={styles.turnText} maxFontSizeMultiplier={1.2}>↻ {label}</Text>
    </View>
  );
}

/** A map pin over a course: a house for home, a flag for the most played. */
function Pin({ kind, title, name, note }: { kind: 'home' | 'flag'; title: string; name: string; note: string }) {
  return (
    <View style={styles.pin}>
      <Svg width={46} height={55} viewBox="0 0 48 58">
        <Path d="M24 56C24 56 4 36 4 23a20 20 0 1 1 40 0c0 13-20 33-20 33Z" fill={kind === 'home' ? palettes.light.fairway : palettes.light.gold} stroke={palettes.light.gold} strokeWidth={2.5} />
        <Circle cx={24} cy={23} r={13} fill={palettes.light.onDark} />
        <Path d={kind === 'home' ? 'M16 23l8-7 8 7v8h-5v-5h-6v5h-5Z' : 'M19 32V14l13 5-11 5v8Z'} fill={palettes.light.fairway} />
      </Svg>
      <Text style={[styles.kicker, styles.pinTitle]} numberOfLines={1} maxFontSizeMultiplier={1.2}>{title}</Text>
      <Text style={styles.pinName} numberOfLines={1} maxFontSizeMultiplier={1.2}>{name}</Text>
      <Text style={styles.sub} numberOfLines={1} maxFontSizeMultiplier={1.2}>{note}</Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { height: HEIGHT },
  face: { ...StyleSheet.absoluteFill, borderRadius: radius.xl, backgroundColor: colors.creamLight, ...shadow.card },
  clip: { flex: 1, borderRadius: radius.xl, borderWidth: 1.5, borderColor: colors.gold, overflow: 'hidden' },
  lines: { position: 'absolute', left: 0, right: 0, bottom: 0, height: HEIGHT * 0.54 },
  caption: { position: 'absolute', top: space.md, left: space.md, maxWidth: '60%', fontFamily: fonts.bodySemibold, fontSize: 11.5, color: palettes.light.onDark, backgroundColor: 'rgba(15,42,34,0.82)', borderRadius: radius.pill, overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 4 },
  turn: { position: 'absolute', top: space.md, right: space.md, backgroundColor: palettes.light.creamLight, borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5, ...shadow.button },
  turnText: { fontFamily: fonts.bodySemibold, fontSize: 12, color: palettes.light.fairway },
  ident: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg, flexDirection: 'row', alignItems: 'center', gap: space.md },
  ring: { padding: 3, borderRadius: 36, backgroundColor: palettes.light.onDark },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1, fontFamily: fonts.displayBold, fontSize: 25, lineHeight: 31, color: palettes.light.onDark },
  tagline: { fontFamily: fonts.displayItalic, fontSize: 16, lineHeight: 21, color: palettes.light.onDark },
  handle: { ...type.caption, color: palettes.light.onDarkMuted },
  back: { backgroundColor: colors.creamLight },
  strip: { height: 96 },
  since: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.sm },
  kicker: { fontFamily: fonts.bodySemibold, fontSize: 10.5, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.goldText },
  sinceText: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 28, color: colors.fairway, fontVariant: ['lining-nums'] },
  stats: { flexDirection: 'row', marginHorizontal: space.md, paddingVertical: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  stat: { flex: 1, alignItems: 'center' },
  value: { fontFamily: fonts.displayBold, fontSize: 23, lineHeight: 28, color: colors.fairway, fontVariant: ['lining-nums'] },
  label: { ...type.caption, fontSize: 11.5, color: colors.inkMuted },
  sub: { ...type.caption, fontSize: 10.5, color: colors.inkMuted },
  pins: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md },
  pin: { flex: 1, alignItems: 'center' },
  pinTitle: { marginTop: 3, fontSize: 9.5, letterSpacing: 0.8 },
  pinName: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.fairway },
}));
