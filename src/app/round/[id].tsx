import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ScorecardEngraving, Tree } from '@/art/components';
import { Icon } from '@/components/icons';
import { Avatar, joinableRound, ReactionBar } from '@/components/social';
import { teamNumbers } from '@/domain/teams';
import { DeleteRoundSheet, DiscardRoundSheet } from '@/components/round-actions';
import { NameMark } from '@/components/premium';
import { SafetySheet, type SafetyTarget } from '@/components/safety-sheet';
import { Button, Empty, SheetScreen, StatStrip } from '@/components/ui';
import { formatToPar, type HoleResult } from '@/domain/stats';
import { roundOwner, type Hole, type Round } from '@/domain/types';
import { formatDate, formatTeeTime, oneDecimal } from '@/lib/format';
import { TextBox } from '@/components/text-box';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';
import { EarnedThisRound } from '@/components/earned-this-round';
import { Tap } from '@/components/motion';
import { SyncNotices } from '@/components/sync-notices';
import { HoleAlerts, useLiveRefresh } from '@/components/live-rounds';
import { SideGameResultBlock } from '@/components/side-games/result';
import { SideMatchCard } from '@/components/side-match';
import { ScoreMark } from '@/components/score-mark';

export default function Scorecard() {
  const { id, celebrate } = useLocalSearchParams<{ id: string; celebrate?: string }>();
  const data = useAppData();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const round = data.roundById(id);
  const summary = round ? data.summaries.get(round.id) : undefined;
  const layout = round ? data.layoutFor(round) : undefined;
  // A friend's round in progress keeps itself up to date; one this phone hasn't seen yet (a "teed off" alert) is fetched.
  const looking = useLiveRefresh(id, round);
  if (!round || !summary || !layout) {
    return <SheetScreen title="Scorecard" back><Empty title={looking ? 'Loading round…' : 'Round not found'} body={looking ? 'One moment.' : 'It may have been deleted.'} /></SheetScreen>;
  }

  const name = data.roundCourseName(round);
  const side = data.sideMatchFor(round);
  // Shown once the game's round is finished.
  const game = data.sideGameFor(round);
  const course = round.kind === 'course' ? data.courseById(round.courseId) : undefined;
  const tee = course?.tees.find((t) => t.id === round.teeId);
  const byHole = new Map(summary.results.map((r) => [r.hole.number, r]));
  const showPutts = summary.putts.entered > 0;
  const owner = data.playerById(roundOwner(round));
  const isMine = roundOwner(round) === data.me.id;
  const others = round.playerIds.filter((p) => p !== roundOwner(round)).map((p) => data.playerById(p)).filter((p) => !!p);
  // Resume: your own active round, or the group round you're scoring this friend's round from.
  const resumeId = round.status !== 'active' ? undefined
    : isMine ? round.id
      : round.scoredBy === data.me.id && round.groupId ? data.rounds.find((r) => r.groupId === round.groupId && r.status === 'active')?.id : undefined;
  const scorer = round.scoredBy && round.scoredBy !== roundOwner(round) ? data.playerById(round.scoredBy) : undefined;
  const join = joinableRound(data, round);
  // Holes someone other than the card's owner entered (shared scoring while playing).
  const ownerScores = round.scores[roundOwner(round)] ?? [];
  const byPerson = new Map<string, number[]>();
  ownerScores.forEach((sc, i) => {
    if (sc?.enteredBy && sc.enteredBy !== roundOwner(round) && sc.enteredBy !== round.scoredBy) byPerson.set(sc.enteredBy, [...(byPerson.get(sc.enteredBy) ?? []), round.holeNumbers[i]]);
  });
  const enteredByOthers = [...byPerson].map(([pid, holes]) => [pid === data.me.id ? 'you' : data.playerById(pid)?.name.split(' ')[0] ?? 'a friend', holes] as const);
  const teams = teamNumbers(data.roundGroup(round));
  const together = data.roundGroup(round)
    .map((r) => ({ r, p: data.playerById(roundOwner(r)), s: data.summaries.get(r.id) }))
    .filter((x): x is { r: Round; p: NonNullable<typeof x.p>; s: typeof x.s } => !!x.p)
    .sort((a, b) => (a.s?.strokes ?? 999) - (b.s?.strokes ?? 999));
  const nines = [layout.holes.slice(0, 9), layout.holes.slice(9, 18)].filter((n) => n.some((h) => round.holeNumbers.includes(h.number)));

  return (
    <SheetScreen
      title="Scorecard"
      back
      right={resumeId ? (
        <Tap haptic="press" scaleTo={0.92} onPress={() => router.replace(`/round/play/${resumeId}`)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.headerAction}>Resume</Text>
        </Tap>
      ) : isMine && round.status === 'complete' ? (
        // Your finished round: correct any hole (it stays finished; only the holes you change are saved).
        <Tap haptic="tap" scaleTo={0.92} onPress={() => router.push(`/round/play/${round.id}`)} accessibilityRole="button" accessibilityLabel="Edit scores" hitSlop={8}>
          <Text style={styles.headerAction}>Edit</Text>
        </Tap>
      ) : undefined}>
      <SyncNotices roundIds={[round.id]} />
      {!isMine && owner ? (
        <Tap onPress={() => router.push(`/player/${owner.id}`)} scaleTo={0.98} accessibilityRole="button" style={styles.ownerRow}>
          <Avatar player={owner} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={styles.ownerName}>{owner.name}’s round</Text>
            {others.length ? <Text style={styles.ownerSub}>with {others.map((p) => (p!.id === data.me.id ? 'you' : p!.name.split(' ')[0])).join(', ')}</Text> : null}
            {round.status === 'complete' ? <Text style={styles.ownerSub}>Finished · only {owner.name.split(' ')[0]} can change these scores</Text> : null}
          </View>
          <Icon name="chevron-right" size={16} color={colors.inkMuted} />
        </Tap>
      ) : null}
      <HoleAlerts round={round} />
      {round.eventRoundId ? <EventChip eventRoundId={round.eventRoundId} /> : null}
      {join.ok && round.status === 'complete' ? (
        <Button
          variant={join.tagged ? 'primary' : 'secondary'}
          icon="flag"
          label={join.tagged ? 'You played this round? Add your scores' : 'I played this round too'}
          onPress={() => router.push(`/round/new?join=${round.id}`)}
        />
      ) : null}
      {enteredByOthers.length ? (
        <Text style={styles.note}>{enteredByOthers.map(([who, holes]) => `${holes.length === round.holeNumbers.length ? 'All holes' : `${holes.length === 1 ? 'Hole' : 'Holes'} ${holes.join(', ')}`} entered by ${who}`).join(' · ')}</Text>
      ) : null}
      {round.format === 'scramble' ? (
        <Text style={styles.note}>Team scramble · one score for the team. Doesn’t count toward handicap, stats, collectibles or badges.</Text>
      ) : null}
      {scorer ? (
        <Text style={styles.note}>
          Scored by {scorer.id === data.me.id ? 'you' : scorer.name}{round.status === 'active' ? ' · in progress' : ''}
        </Text>
      ) : null}
      <View style={styles.paper}>
        <View style={styles.paperTop}>
          <Tree size={52} />
          <Text style={styles.courseName}>{name}</Text>
          <Text style={styles.caption}>
            {round.kind === 'sim' ? 'SIM ROUND' : 'COURSE SCORECARD'}  ·  {formatDate(round.date).toUpperCase()}{round.teeTime ? `  ·  ${formatTeeTime(round.teeTime)}` : ''}
          </Text>
          {tee ? <Text style={styles.teeLine}>{tee.name} tees · {tee.totalYards.toLocaleString('en-US')} yds</Text> : null}
        </View>

        {nines.map((nine, i) => (
          <NineGrid key={i} holes={nine} byHole={byHole} label={i === 0 ? 'Out' : 'In'} showPutts={showPutts} />
        ))}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Total</Text>
          <Text style={styles.total}>{summary.strokes} ({formatToPar(summary.toPar)})</Text>
        </View>
        {course ? <View style={styles.engraving}><ScorecardEngraving course={course} /></View> : null}
      </View>

      <View style={styles.legend}>
        <Legend mark="circle" label="Birdie or better" />
        <Legend mark="square" label="Bogey or worse" />
      </View>

      {game && !game.open ? <SideGameResultBlock view={game} meId={data.me.id} /> : null}

      {together.length > 1 ? (
        <View style={styles.together}>
          <Text style={styles.togetherTitle}>Played together</Text>
          {together.map(({ r, p, s }) => (
            <Tap key={r.id} onPress={() => (r.id === round.id ? undefined : router.push(`/round/${r.id}`))} disabled={r.id === round.id} scaleTo={0.98} accessibilityRole="button" style={styles.togetherRow}>
              <Avatar player={p} size={30} />
              <View style={styles.togetherWho}>
                <Text style={[styles.togetherName, r.id === round.id && { fontFamily: fonts.bodySemibold }]} numberOfLines={1}>
                  {teams.get(r.id) ? `Team ${teams.get(r.id)} · ${r.playerIds.map((pid) => (pid === data.me.id ? 'You' : data.playerById(pid)?.name.split(' ')[0])).filter(Boolean).join(', ')}` : p.id === data.me.id ? 'You' : p.name}
                </Text>
                {teams.get(r.id) ? null : <NameMark player={p} size={15} />}
              </View>
              <Text style={styles.togetherScore}>{r.status === 'active' ? 'Playing' : `${s?.strokes ?? '—'}${s ? ` (${formatToPar(s.toPar)})` : ''}`}</Text>
              {r.id === round.id ? <View style={{ width: 14 }} /> : <Icon name="chevron-right" size={14} color={colors.inkMuted} />}
            </Tap>
          ))}
        </View>
      ) : null}
      {side ? <SideMatchCard view={side} holeNumbers={round.holeNumbers} /> : null}
      <EarnedThisRound round={round} celebrate={celebrate === '1'} />

      <StatStrip
        compact
        items={[
          { label: 'Putts', value: summary.putts.entered ? String(summary.putts.total) : '—' },
          { label: 'Fairways', value: summary.fairways.entered ? `${summary.fairways.hit}/${summary.fairways.entered}` : '—' },
          // Same hit/entered form as fairways: a percentage of one or two holes would overstate it.
          { label: 'GIR', value: summary.gir.entered ? `${summary.gir.hit}/${summary.gir.entered}` : '—' },
          { label: 'Birdies', value: String(summary.birdies + summary.eagles) },
        ]}
      />
      {summary.putts.entered > 0 && summary.putts.entered < summary.holesPlayed ? (
        <Text style={styles.note}>Stats use the {summary.putts.entered} {summary.putts.entered === 1 ? 'hole' : 'holes'} where they were entered ({oneDecimal(summary.putts.total / summary.putts.entered)} putts/hole).</Text>
      ) : null}

      <Conversation round={round} />

      {isMine || (round.status === 'active' && round.scoredBy === data.me.id) ? (
        <Tap haptic="tap" scaleTo={0.95} onPress={() => setConfirmDelete(true)} accessibilityRole="button" style={styles.delete}>
          <Icon name="trash" size={16} color={colors.danger} />
          <Text style={[styles.deleteText, { color: colors.danger }]}>{round.status === 'active' ? 'Discard round' : 'Delete round'}</Text>
        </Tap>
      ) : null}
      {round.status === 'active' ? (
        <DiscardRoundSheet round={round} visible={confirmDelete} onClose={() => setConfirmDelete(false)} onDone={() => { setConfirmDelete(false); router.replace('/'); }} />
      ) : (
        <DeleteRoundSheet round={round} visible={confirmDelete} onClose={() => setConfirmDelete(false)} onDone={() => { setConfirmDelete(false); if (router.canGoBack()) router.back(); else router.replace('/'); }} />
      )}
    </SheetScreen>
  );
}

/** Reactions and comments on a round, finished or in progress. */
function Conversation({ round }: { round: Round }) {
  const data = useAppData();
  const [text, setText] = useState('');
  const [error, setError] = useState<string>();
  const [safety, setSafety] = useState<SafetyTarget | null>(null);
  const reactions = data.social.reactions[round.id] ?? [];
  const comments = data.social.comments[round.id] ?? [];
  const send = async () => {
    const t = text.trim();
    if (!t) return;
    setText('');
    setError(undefined);
    // Not sent: give the words back, and say why.
    await data.addComment(round.id, t).catch((e: Error) => {
      setText((now) => now || t);
      setError(/wording/.test(e.message) ? 'That wording isn’t allowed. Try something else.' : 'Couldn’t send that. Check your connection and try again.');
    });
  };
  return (
    <View style={styles.convo}>
      <ReactionBar roundId={round.id} reactions={reactions} comments={comments.length} />
      {comments.map((c) => {
        const p = data.playerById(c.playerId);
        return (
          <View key={c.id} style={styles.comment}>
            {p ? <Avatar player={p} size={28} /> : null}
            <View style={styles.bubble}>
              <Text style={styles.commentWho}>{p?.id === data.me.id ? 'You' : p?.name}</Text>
              <Text style={styles.commentText}>{c.text}</Text>
            </View>
            {p && p.id !== data.me.id && !data.offline ? (
              <Tap onPress={() => setSafety({ player: p, commentId: c.id })} haptic="tap" scaleTo={0.9} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Report or block ${p.name}`} style={styles.commentMore}>
                <Icon name="more" size={18} color={colors.inkMuted} />
              </Tap>
            ) : null}
          </View>
        );
      })}
      {error ? <Text style={styles.commentError} accessibilityLiveRegion="polite">{error}</Text> : null}
      <SafetySheet target={safety} onClose={() => setSafety(null)} />
      <View style={styles.composer}>
        <TextBox
          style={{ flex: 1 }}
          inputStyle={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Add a comment…"
          accessibilityLabel="Add a comment"
          onSubmitEditing={send}
          returnKeyType="send"
        />
        <Tap onPress={send} haptic="press" scaleTo={0.9} disabled={!text.trim()} accessibilityRole="button" accessibilityLabel="Post comment" style={[styles.send, !text.trim() && { opacity: 0.4 }]}>
          <Icon name="chevron-right" size={18} color={colors.cream} strokeWidth={2.2} />
        </Tap>
      </View>
    </View>
  );
}

function NineGrid({ holes, byHole, label, showPutts }: { holes: Hole[]; byHole: Map<number, HoleResult>; label: string; showPutts: boolean }) {
  const played = holes.map((h) => byHole.get(h.number));
  const total = played.every(Boolean) ? played.reduce((s, r) => s + (r?.score.strokes ?? 0), 0) : null;
  const puttsTotal = played.every((r) => r?.score.putts !== undefined) ? played.reduce((s, r) => s + (r?.score.putts ?? 0), 0) : null;
  return (
    <View style={styles.grid}>
      <Row head="Hole" cells={holes.map((h) => String(h.number))} end={label} bold />
      <Row head="Par" cells={holes.map((h) => String(h.par))} end={String(holes.reduce((s, h) => s + h.par, 0))} />
      <View style={styles.row}>
        <Text style={[styles.cell, styles.head]}>Score</Text>
        {holes.map((h) => {
          const r = byHole.get(h.number);
          return (
            <View key={h.number} style={styles.cellBox}>
              {r ? <ScoreMark toPar={r.toPar} strokes={r.score.strokes} /> : <Text style={styles.cell}>·</Text>}
            </View>
          );
        })}
        <Text style={[styles.cell, styles.end, styles.bold]}>{total ?? '—'}</Text>
      </View>
      {showPutts ? (
        <Row head="Putts" cells={played.map((r) => (r?.score.putts !== undefined ? String(r.score.putts) : ''))} end={puttsTotal !== null ? String(puttsTotal) : ''} muted />
      ) : null}
    </View>
  );
}

function Row({ head, cells, end, bold, muted }: { head: string; cells: string[]; end: string; bold?: boolean; muted?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.cell, styles.head]}>{head}</Text>
      {cells.map((c, i) => (
        <Text key={i} style={[styles.cell, bold && styles.bold, muted && styles.muted]}>{c}</Text>
      ))}
      <Text style={[styles.cell, styles.end, styles.bold, muted && styles.muted]}>{end}</Text>
    </View>
  );
}

function Legend({ mark, label }: { mark: 'circle' | 'square'; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.legendMark, mark === 'circle' ? styles.markUnder : styles.markOver]} />
      <Text style={styles.legendText}>{label}</Text>
    </View>
  );
}

const CELL = () => ({ flex: 1, textAlign: 'center' as const, fontFamily: fonts.body, fontSize: 12, color: colors.ink, fontVariant: ['tabular-nums' as const], paddingVertical: 5 });

const styles = themed(() => StyleSheet.create({
  headerAction: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.fairway, paddingHorizontal: space.md, paddingVertical: 10, backgroundColor: colors.paper, borderRadius: radius.pill, overflow: 'hidden' },
  paper: { backgroundColor: colors.paper, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, paddingTop: space.lg, paddingBottom: space.sm, gap: space.md, overflow: 'hidden', ...shadow.card },
  engraving: { paddingHorizontal: space.xl, opacity: 0.85 },
  paperTop: { alignItems: 'center', gap: 4, paddingHorizontal: space.lg },
  courseName: { fontFamily: fonts.displayItalic, fontSize: 26, lineHeight: 32, color: colors.ink, textAlign: 'center' },
  caption: { ...type.label, fontSize: 10, color: colors.inkMuted },
  teeLine: { ...type.caption, color: colors.inkMuted },
  grid: { marginHorizontal: space.sm, borderWidth: 1, borderColor: colors.rule, backgroundColor: colors.creamLight },
  row: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule },
  cell: CELL(),
  cellBox: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  head: { flex: 1.5, textAlign: 'left', paddingLeft: 6, fontFamily: fonts.bodySemibold, fontSize: 11 },
  end: { flex: 1.3, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: colors.rule },
  bold: { fontFamily: fonts.bodySemibold },
  muted: { color: colors.inkMuted, fontSize: 11 },
  markUnder: { borderRadius: 12, borderColor: colors.gold, backgroundColor: colors.goldSoft },
  markOver: { borderRadius: 2, borderColor: colors.inkMuted },
  totalRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'baseline', gap: space.md, paddingHorizontal: space.lg },
  totalLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink },
  total: { fontFamily: fonts.displayItalic, fontSize: 32, color: colors.ink },
  legend: { flexDirection: 'row', gap: space.lg, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendMark: { width: 14, height: 14, borderWidth: 1.2 },
  legendText: { ...type.caption, color: colors.inkMuted },
  note: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  together: { backgroundColor: colors.creamLight, borderRadius: radius.lg, paddingVertical: space.sm, ...shadow.card },
  togetherTitle: { ...type.label, color: colors.inkMuted, paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.xs },
  togetherRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  togetherWho: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  togetherName: { flexShrink: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink },
  togetherScore: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  delete: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg, minHeight: 44, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.rule },
  ownerRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ownerName: { fontFamily: fonts.display, fontSize: 18, color: colors.ink },
  ownerSub: { ...type.caption, color: colors.inkMuted },
  convo: { gap: space.md, backgroundColor: colors.creamLight, borderRadius: radius.lg, padding: space.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  comment: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  bubble: { flex: 1, backgroundColor: colors.cream, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: space.md },
  commentMore: { padding: 4 },
  commentError: { ...type.caption, color: colors.danger },
  commentWho: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink },
  commentText: { ...type.body, fontSize: 14, color: colors.ink },
  composer: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: { minHeight: 40, fontSize: 14 },
  send: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.fairway, alignItems: 'center', justifyContent: 'center' },
  deleteText: { fontFamily: fonts.bodySemibold, fontSize: 14 },
}));

/** "Counts toward Thursday Night League · Week 3" link on an event-linked scorecard. */
function EventChip({ eventRoundId }: { eventRoundId: string }) {
  const data = useAppData();
  const er = data.eventRounds.find((r) => r.id === eventRoundId);
  const event = er ? data.events.find((e) => e.id === er.eventId) : undefined;
  if (!er || !event) return null;
  return (
    <Tap onPress={() => router.push(`/event/${event.id}/round/${er.id}`)} scaleTo={0.98} accessibilityRole="button" style={eventChip.chip}>
      <Icon name="calendar" size={14} color={colors.fairway} />
      <Text style={eventChip.text} numberOfLines={1}>{event.name} · {er.name}</Text>
      <Icon name="chevron-right" size={14} color={colors.inkMuted} />
    </Tap>
  );
}

const eventChip = themed(() => StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 12, minHeight: 32, borderRadius: radius.pill, backgroundColor: colors.paper },
  text: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway, flexShrink: 1 },
}));
