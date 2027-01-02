/**
 * Friends & feed building blocks: avatars, the hole-by-hole "round strip", reactions and the feed card.
 */
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ruleHole } from '@/domain/collection';
import { Collectible } from '@/art/components';
import { Badge, badgeProps } from '@/components/badge';
import { hashString } from '@/art/placeholders';
import { NameMark } from '@/components/premium';
import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { formatToPar, type HoleResult, type RoundSummary } from '@/domain/stats';
import { REACTIONS, roundOwner, type Player, type Reaction, type ReactionEmoji } from '@/domain/types';
import { formatDate, todayISO } from '@/lib/format';
import { useAppData, type FeedPost } from '@/state/app-data';
import { avatarTones, chart, colors, fonts, radius, shadow, space, themed, type } from '@/theme';
import { sideTeamOf } from '@/domain/sideMatch';

// ── Avatars ────────────────────────────────────────────────────────────────

export function Avatar({ player, size = 40, ring = false }: { player: Pick<Player, 'id' | 'initials' | 'isMe' | 'avatarUrl'>; size?: number; ring?: boolean }) {
  const bg = player.isMe ? colors.fairway : avatarTones[hashString(player.id) % avatarTones.length];
  // Profile photo when there is one; initials underneath (and if the photo can't load).
  const [failed, setFailed] = useState<string | undefined>();
  const photo = player.avatarUrl && failed !== player.avatarUrl ? player.avatarUrl : undefined;
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: bg, overflow: 'hidden' },
        ring && { borderWidth: 2, borderColor: colors.gold },
      ]}>
      <Text style={[styles.avatarText, { fontSize: size * 0.38 }, !player.isMe && { color: colors.onDark }]}>{player.initials}</Text>
      {photo ? (
        <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={120} onError={() => setFailed(photo)} accessibilityIgnoresInvertColors />
      ) : null}
    </View>
  );
}

/** Overlapping avatars (played with …). */
export function AvatarStack({ players, size = 22 }: { players: Player[]; size?: number }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {players.map((p, i) => (
        <View key={p.id} style={{ marginLeft: i ? -size * 0.3 : 0, borderRadius: size, borderWidth: 1.5, borderColor: colors.creamLight }}>
          <Avatar player={p} size={size} />
        </View>
      ))}
    </View>
  );
}

// ── Round strip ────────────────────────────────────────────────────────────

const toParColor = (t: number) => (t <= -2 ? chart.eagle : t === -1 ? chart.birdie : t === 0 ? chart.par : t === 1 ? chart.bogey : chart.double);

/** One block per hole, colored on the diverging to-par scale (gold under, gray par, slate over). */
export function RoundStrip({ results, height = 10, toPlay = 0 }: { results: HoleResult[]; height?: number; toPlay?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessibilityLabel={`Hole by hole: ${results.map((r) => formatToPar(r.toPar)).join(', ')}`}>
      {results.map((r) => (
        <View key={r.hole.number} style={{ flex: 1, height, borderRadius: 2, backgroundColor: toParColor(r.toPar) }} />
      ))}
      {Array.from({ length: Math.max(0, toPlay) }, (_, i) => (
        <View key={`to-play-${i}`} style={{ flex: 1, height, borderRadius: 2, borderWidth: 1, borderColor: colors.rule }} />
      ))}
    </View>
  );
}

export function RoundStripLegend() {
  const items = [
    { c: chart.eagle, l: 'Eagle' }, { c: chart.birdie, l: 'Birdie' }, { c: chart.par, l: 'Par' }, { c: chart.bogey, l: 'Bogey' }, { c: chart.double, l: 'Double+' },
  ];
  return (
    <View style={styles.stripLegend}>
      {items.map((i) => (
        <View key={i.l} style={styles.stripLegendItem}>
          <View style={[styles.stripSwatch, { backgroundColor: i.c }]} />
          <Text style={styles.stripLegendText}>{i.l}</Text>
        </View>
      ))}
    </View>
  );
}

// ── Reactions ──────────────────────────────────────────────────────────────

/** Emoji counts + your own reaction toggle. */
export function ReactionBar({ roundId, reactions, comments, onComment }: { roundId: string; reactions: Reaction[]; comments: number; onComment?: () => void }) {
  const data = useAppData();
  const mine = reactions.find((r) => r.playerId === data.me.id)?.emoji;
  const counts = new Map<ReactionEmoji, number>();
  reactions.forEach((r) => counts.set(r.emoji, (counts.get(r.emoji) ?? 0) + 1));
  return (
    <View style={styles.reactRow}>
      {REACTIONS.map((e) => {
        const n = counts.get(e) ?? 0;
        const on = mine === e;
        return (
          <Tap
            key={e}
            haptic="select"
            scaleTo={0.9}
            onPress={() => { data.react(roundId, e).catch(() => {}); }}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={`React ${e}${n ? `, ${n}` : ''}`}
            style={[styles.reactChip, on && styles.reactChipOn]}>
            <Text style={styles.reactEmoji}>{e}</Text>
            {n ? <Text style={[styles.reactCount, on && styles.reactCountOn]}>{n}</Text> : null}
          </Tap>
        );
      })}
      <View style={{ flex: 1 }} />
      {onComment ? (
        <Tap haptic="tap" scaleTo={0.92} onPress={onComment} accessibilityRole="button" accessibilityLabel={`${comments} comments`} style={styles.commentBtn}>
          <Icon name="message" size={17} color={colors.inkMuted} />
          <Text style={styles.reactCount}>{comments || ''}</Text>
        </Tap>
      ) : null}
    </View>
  );
}

// ── Feed card ──────────────────────────────────────────────────────────────

/** Score in a soft paper box: strokes in serif numerals over to-par (mockup "78 (+7)"). */
export function ScoreBox({ strokes, toPar, note, size = 'md' }: { strokes: number; toPar: number; note?: string; size?: 'md' | 'lg' }) {
  const lg = size === 'lg';
  return (
    <View style={[styles.scoreBox, lg && styles.scoreBoxLg]} accessible accessibilityLabel={`${strokes}, ${formatToPar(toPar)} to par`}>
      <Text style={[styles.scoreBoxValue, lg && styles.scoreBoxValueLg]}>{strokes}</Text>
      <Text style={styles.scoreBoxToPar}>({formatToPar(toPar)}){note ? ` ${note}` : ''}</Text>
    </View>
  );
}

/** Inline stats separated by hairlines (no boxes). */
function InlineStats({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={styles.inlineStats}>
      {items.map((q, i) => (
        <View key={q.label} style={[styles.inlineStat, i > 0 && styles.inlineStatRule]}>
          <Text style={styles.inlineValue}>{q.value}</Text>
          <Text style={styles.inlineLabel}>{q.label}</Text>
        </View>
      ))}
    </View>
  );
}

// A percentage of only a few holes overstates it ("100% GIR" from one hole): show the count until 9 holes have it.
const pctOf = (hit: number, entered: number) =>
  !entered ? null : entered < 9 ? `${hit}/${entered}` : `${Math.round((hit / entered) * 100)}%`;

function quickStats(s: RoundSummary) {
  const out: { label: string; value: string }[] = [];
  if (s.putts.entered === s.holesPlayed && s.putts.entered) out.push({ label: 'Putts', value: String(s.putts.total) });
  const fir = pctOf(s.fairways.hit, s.fairways.entered);
  if (fir) out.push({ label: 'FIR', value: fir });
  const gir = pctOf(s.gir.hit, s.gir.entered);
  if (gir) out.push({ label: 'GIR', value: gir });
  const birdies = s.birdies + s.eagles;
  if (birdies) out.push({ label: birdies === 1 ? 'Birdie' : 'Birdies', value: String(birdies) });
  return out.slice(0, 4);
}

/**
 * Whether you can add your own scores to a friend's round ("I played too"): a real-course round, not yours, and
 * you don't already have a round in its group. `tagged` means they listed you as playing with them.
 */
export function joinableRound(data: ReturnType<typeof useAppData>, round: FeedPost['round']): { ok: boolean; tagged: boolean; recent: boolean } {
  const owner = roundOwner(round);
  const mine = owner === data.me.id || data.roundGroup(round).some((r) => roundOwner(r) === data.me.id);
  // A scramble already has its whole team on one card.
  const ok = !data.offline && round.kind === 'course' && round.format !== 'scramble' && !mine;
  const days = (Date.parse(`${todayISO()}T12:00:00`) - Date.parse(`${round.date}T12:00:00`)) / 864e5;
  return { ok, tagged: ok && round.playerIds.includes(data.me.id), recent: ok && days <= 7 };
}

export function FeedCard({ post }: { post: FeedPost }) {
  const data = useAppData();
  const { round, owner, summary, earned } = post;
  const course = round.kind === 'course' ? data.courseById(round.courseId) : undefined;
  const courseName = data.roundCourseName(round);
  const isMe = owner.id === data.me.id;
  const open = () => router.push(`/round/${round.id}`);
  const nine = summary.holesPlanned === 9;
  // Still being played: the same card, with how far they are instead of what they earned.
  const live = round.status === 'active';
  const join = joinableRound(data, round);
  // Side match result for this player: "Won best ball with Mike" / "Halved best ball" (once it's settled).
  const side = data.sideMatchFor(round);
  const sideTeam = side ? sideTeamOf(side.sm, owner.id) : undefined;
  const partner = side && sideTeam !== undefined ? side.sm.teams[sideTeam].find((p) => p !== owner.id) : undefined;
  const partnerName = partner ? (partner === data.me.id ? 'you' : data.playerById(partner)?.name.split(' ')[0] ?? 'partner') : '';
  const sideChip = !side || side.winner === undefined || sideTeam === undefined ? null
    : side.winner === 'halved' ? `Halved best ball with ${partnerName}`
      : side.winner === sideTeam ? `Won best ball with ${partnerName}` : `Lost best ball with ${partnerName}`;

  return (
    <View style={styles.card}>
      <Tap onPress={() => router.push(isMe ? '/profile' : `/player/${owner.id}`)} scaleTo={0.98} dim accessibilityRole="button" accessibilityLabel={`${owner.name} profile`} style={styles.head}>
        <Avatar player={owner} size={40} />
        <View style={{ flex: 1 }}>
          <View style={styles.whoRow}>
            <Text style={[styles.who, { flexShrink: 1 }]} numberOfLines={1}>{isMe ? 'You' : owner.name}</Text>
            <NameMark player={owner} />
          </View>
          <Text style={styles.when} numberOfLines={1}>{formatDate(round.date)} · {course ? `${course.city}, ${course.state}` : 'Simulator'}</Text>
        </View>
        {live ? <Text style={styles.liveTag}>LIVE</Text> : null}
        {round.kind === 'sim' ? <Text style={styles.simTag}>SIM</Text> : round.format === 'scramble' ? <Text style={styles.simTag}>SCRAMBLE</Text> : null}
      </Tap>
      {/* The course name, score and the rest of the card open the scorecard; each "with" player opens their profile
          (kept outside those taps, so no button sits inside another). */}
      <View style={{ gap: space.md }}>

        <View style={styles.scoreRow}>
          <View style={{ flex: 1 }}>
            <Tap onPress={open} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={live ? `${owner.name} is playing ${courseName}, through ${summary.holesPlayed}` : `${owner.name} shot ${summary.strokes} at ${courseName}`}>
              <Text style={styles.course} numberOfLines={2}>{courseName}</Text>
            </Tap>
            {post.with.length ? (
              <View style={styles.withRow}>
                <Text style={styles.withText}>with</Text>
                {post.with.map((p) => (
                  <Tap key={p.id} haptic="tap" scaleTo={0.94} hitSlop={6} onPress={() => router.push(p.id === data.me.id ? '/profile' : `/player/${p.id}`)} accessibilityRole="button" accessibilityLabel={`${p.name} profile`} style={styles.withChip}>
                    <Avatar player={p} size={20} />
                    <Text style={styles.withName} numberOfLines={1}>{p.id === data.me.id ? 'you' : p.name.split(' ')[0]}</Text>
                  </Tap>
                ))}
              </View>
            ) : null}
          </View>
          <Tap onPress={open} scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Open scorecard">
            <ScoreBox strokes={summary.strokes} toPar={summary.toPar} note={live ? `thru ${summary.holesPlayed}` : nine ? '· 9' : undefined} />
          </Tap>
        </View>
        <Tap onPress={open} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={`${owner.name} at ${courseName}: scorecard`} style={{ gap: space.md }}>

        <RoundStrip results={summary.results} toPlay={live ? summary.holesPlanned - summary.holesPlayed : 0} />

        {sideChip ? (
          <View style={styles.sideChip}>
            <Icon name="trophy" size={13} color={colors.gold} />
            <Text style={styles.sideChipText}>{sideChip}</Text>
          </View>
        ) : null}

        {quickStats(summary).length ? <InlineStats items={quickStats(summary)} /> : null}

        {!live && earned.total > 0 && course ? (
          <View style={styles.earned}>
            <View style={{ flexDirection: 'row', gap: 2 }}>
              {earned.tier ? <Collectible courseId={course.id} kind="ball-marker" tier={earned.tier.tier} size={40} /> : null}
              {earned.items.slice(0, 3).map((i) => (
                <Collectible key={i.def.id} courseId={course.id} kind={i.def.kind} size={40} hole={ruleHole(i.def)} />
              ))}
              {earned.badges.slice(0, 2).map((b) => <Badge key={b.def.id} {...badgeProps(b)} size={40} />)}
            </View>
            <Text style={styles.earnedText} numberOfLines={2}>
              <Text style={styles.earnedLead}>{isMe ? 'You earned ' : 'Earned '}</Text>
              {[
                earned.tier ? `${earned.tier.tier[0].toUpperCase()}${earned.tier.tier.slice(1)} marker` : null,
                ...earned.items.map((i) => i.def.name),
                ...earned.badges.map((b) => b.def.name),
              ].filter(Boolean).join(' · ')}
            </Text>
          </View>
        ) : null}
        </Tap>
      </View>

      {join.tagged && !live ? (
        <Tap onPress={() => router.push(`/round/new?join=${round.id}`)} haptic="press" scaleTo={0.98} swish accessibilityRole="button" style={styles.joinTagged}>
          <Icon name="flag" size={16} color={colors.cream} />
          <Text style={styles.joinTaggedText}>You played this round? Add your scores</Text>
        </Tap>
      ) : null}
      <View style={styles.rule} />
      <ReactionBar roundId={round.id} reactions={post.reactions} comments={post.comments.length} onComment={open} />
      {!join.tagged && join.recent && !live ? (
        <Tap onPress={() => router.push(`/round/new?join=${round.id}`)} haptic="tap" scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`Played with ${owner.name.split(' ')[0]}? Add your scores`} style={styles.joinLink}>
          <Icon name="plus" size={13} color={colors.fairway} />
          <Text style={styles.joinLinkText}>Played too? Add your scores</Text>
        </Tap>
      ) : null}
      {post.comments.length ? (
        <Tap onPress={open} scaleTo={0.99} accessibilityRole="button" style={styles.commentPreview}>
          <Text style={styles.commentText} numberOfLines={2}>
            <Text style={styles.commentWho}>{data.playerById(post.comments[post.comments.length - 1].playerId)?.name.split(' ')[0] ?? ''} </Text>
            {post.comments[post.comments.length - 1].text}
          </Text>
          {post.comments.length > 1 ? <Text style={styles.moreComments}>View all {post.comments.length} comments</Text> : null}
        </Tap>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  sideChip: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.tint, borderRadius: radius.pill, paddingVertical: 4, paddingHorizontal: 10 },
  sideChipText: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.fairway },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: fonts.bodySemibold, color: colors.cream, letterSpacing: 0.5 },
  stripLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stripLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stripSwatch: { width: 10, height: 10, borderRadius: 2 },
  stripLegendText: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  reactRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reactChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 30, borderRadius: radius.pill, backgroundColor: colors.paper },
  reactChipOn: { backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.gold },
  reactEmoji: { fontSize: 14 },
  reactCount: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  reactCountOn: { color: colors.ink },
  commentBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 6, height: 30 },
  card: { backgroundColor: colors.creamLight, borderRadius: radius.xl, padding: space.lg, gap: space.md, ...shadow.card },
  scoreBox: { minWidth: 64, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.md, backgroundColor: colors.paper, alignItems: 'center' },
  scoreBoxLg: { minWidth: 76, paddingVertical: 8 },
  scoreBoxValue: { fontFamily: fonts.displayBold, fontSize: 28, lineHeight: 32, color: colors.ink },
  scoreBoxValueLg: { fontSize: 34, lineHeight: 40 },
  scoreBoxToPar: { fontFamily: fonts.body, fontSize: 12, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  inlineStats: { flexDirection: 'row' },
  inlineStat: { flex: 1, alignItems: 'center', gap: 1 },
  inlineStatRule: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.rule },
  inlineValue: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.ink, fontVariant: ['tabular-nums'] },
  inlineLabel: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  earnedLead: { fontFamily: fonts.bodySemibold, color: colors.fairway },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  whoRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  who: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  when: { ...type.caption, color: colors.inkMuted },
  simTag: { ...type.label, fontSize: 9, color: colors.slate, borderWidth: 1, borderColor: colors.slate, borderRadius: 4, paddingHorizontal: 4, paddingVertical: 1 },
  liveTag: { fontFamily: fonts.bodySemibold, fontSize: 9, letterSpacing: 0.8, color: colors.cream, backgroundColor: colors.fairway, borderRadius: 4, overflow: 'hidden', paddingHorizontal: 6, paddingVertical: 2 },
  scoreRow: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  course: { fontFamily: fonts.display, fontSize: 20, lineHeight: 25, color: colors.ink },
  withRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 },
  withChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingRight: 8, paddingVertical: 1, paddingLeft: 1, borderRadius: radius.pill, backgroundColor: colors.paper },
  joinTagged: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, minHeight: 44, borderRadius: radius.pill, backgroundColor: colors.fairway },
  joinTaggedText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.cream },
  joinLink: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', marginTop: -space.xs },
  joinLinkText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  withName: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink },
  withText: { ...type.caption, color: colors.inkMuted, flexShrink: 1 },
  earned: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
  earnedText: { flex: 1, ...type.caption, fontSize: 13, color: colors.ink },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.rule },
  commentPreview: { gap: 2 },
  commentWho: { fontFamily: fonts.bodySemibold, color: colors.ink },
  commentText: { ...type.caption, fontSize: 13, color: colors.ink },
  moreComments: { ...type.caption, color: colors.inkMuted },
}));
