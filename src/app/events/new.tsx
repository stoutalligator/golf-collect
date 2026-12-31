/**
 * New league or tournament, on one card: the type and name, how it's scored, who's in, and its rounds. Each round is
 * made with the same ticket that schedules one (`ScheduleForm` in draft mode), and everything is saved by Create.
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Backdrop } from '@/components/backdrop';
import { DatePicker } from '@/components/date-time';
import { FormSheet } from '@/components/form-sheet';
import { Icon } from '@/components/icons';
import { Animated, popIn, Tap } from '@/components/motion';
import { PointsEditor, pointsSummary } from '@/components/points-editor';
import { usePremiumGate } from '@/components/premium';
import { Choice, Field, Row, Rule, ScheduleForm, Tear, type DraftRound } from '@/components/schedule-form';
import { Avatar } from '@/components/social';
import { Button, Chips, IconButton } from '@/components/ui';
import { DEFAULT_SEASON_POINTS, defaultFormat, normalizePoints, usesPoints, type Basis, type Scoring } from '@/domain/competition';
import { addDaysISO, formatDay, formatTeeTime, todayISO } from '@/lib/format';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

type Kind = 'league' | 'tournament';
type Part = 'format' | 'basis' | 'venue' | 'season' | 'winner' | 'points' | 'who';
/** A round not saved yet; `key` keeps track of it while the list re-sorts. */
type Planned = DraftRound & { key: number };

const DEFAULT_NAME: Record<Kind, string> = { league: 'Thursday Night League', tournament: 'Club Championship' };
const TITLES: Record<Part, string> = { format: 'Format', basis: 'Scores', venue: 'Where is it played?', season: 'Season ends', winner: 'How is the winner decided?', points: 'Points by place', who: 'Who is in?' };
const SCORING: Record<Scoring, string> = { stroke: 'Stroke play', stableford: 'Stableford', match: 'Match play' };
const MAX_TOURNAMENT_ROUNDS = 4;
const WEEKS_TO_REPEAT = 3;

const byDate = (a: Planned, b: Planned) => a.scheduledOn.localeCompare(b.scheduledOn) || (a.teeTime ?? '').localeCompare(b.teeTime ?? '') || a.key - b.key;

export default function NewEvent() {
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const { premium, gate } = usePremiumGate();
  const params = useLocalSearchParams<{ kind?: string; courseId?: string }>();
  const [kind, setKind] = useState<Kind>(params.kind === 'tournament' ? 'tournament' : 'league');
  const [name, setName] = useState('');
  const [scoring, setScoring] = useState<Scoring>('stroke');
  const [basis, setBasis] = useState<Basis>('net');
  // On the course, or a simulator event (only sim rounds count toward it).
  const [venue, setVenue] = useState<'course' | 'sim'>('course');
  const [leaderboard, setLeaderboard] = useState<'total' | 'points'>('total');
  const [points, setPoints] = useState<number[]>([...DEFAULT_SEASON_POINTS]);
  const [seasonEnds, setSeasonEnds] = useState<string | undefined>(undefined);
  const [invite, setInvite] = useState<string[]>([]);
  const [rounds, setRounds] = useState<Planned[]>([]);
  // The round ticket that's open: a round's key, a new one, or closed.
  const [ticket, setTicket] = useState<number | 'new' | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const league = kind === 'league';
  const pointsBased = usesPoints(kind, { scoring, leaderboard });
  const format = {
    ...defaultFormat(kind, scoring, basis),
    ...(!league && scoring !== 'match' ? { leaderboard } : {}),
    ...(pointsBased ? { seasonPoints: normalizePoints(points) } : {}),
    ...(league && seasonEnds ? { seasonEndsOn: seasonEnds } : {}),
    ...(venue === 'sim' ? { venue: 'sim' as const } : {}),
  };
  const finalName = name.trim() || DEFAULT_NAME[kind];
  const players = [data.me, ...data.friends.filter((f) => invite.includes(f.id))];
  const tooMany = !league && rounds.length > MAX_TOURNAMENT_ROUNDS;
  // A league can start empty and get its rounds later; a tournament needs its first one.
  const ready = league || (rounds.length > 0 && !tooMany);

  const editing = typeof ticket === 'number' ? rounds.findIndex((r) => r.key === ticket) : -1;
  const addKey = () => rounds.reduce((max, r) => Math.max(max, r.key), 0) + 1;

  const saveRound = (round: DraftRound) => {
    const key = typeof ticket === 'number' ? ticket : addKey();
    setRounds((list) => [...list.filter((r) => r.key !== key), { ...round, key }].sort(byDate));
    setTicket(null);
  };

  const repeatWeekly = () => {
    const last = rounds[rounds.length - 1];
    if (!last) return;
    const key = addKey();
    setRounds([...rounds, ...Array.from({ length: WEEKS_TO_REPEAT }, (_, i) => ({ ...last, name: undefined, key: key + i, scheduledOn: addDaysISO(last.scheduledOn, 7 * (i + 1)) }))]);
  };

  const create = async () => {
    if (!ready || busy) return;
    // Leagues and tournaments need Premium to create (the database checks too).
    if (!premium) return void gate('leagues');
    setBusy(true);
    setError(null);
    try {
      const id = await data.createEvent({
        kind,
        name: finalName,
        format,
        inviteIds: invite,
        rounds: rounds.map((r, i) => ({ name: r.name ?? `Round ${i + 1}`, scheduledOn: r.scheduledOn, teeTime: r.teeTime, courseId: r.courseId, teeId: r.teeId, holes: r.holes })),
      });
      router.replace(`/event/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^[^:]+: (?=That wording)/, '') : `Could not create the ${kind}.`);
      setBusy(false);
    }
  };

  const winner = scoring === 'match' ? 'Match record' : leaderboard === 'points' ? 'Points' : 'Total score';

  return (
    <View style={styles.root}>
      <Backdrop />
      <View style={[styles.header, { paddingTop: insets.top || space.lg }]}>
        <Text style={styles.title}>New {kind}</Text>
        <IconButton name="x" label="Close" onPress={() => router.back()} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <Animated.View entering={popIn(0, { from: 0.97, duration: 260 })} style={styles.ticket}>
          <View style={styles.ticketClip}>
            <View style={styles.band}>
              <View style={styles.kinds} accessibilityRole="tablist">
                <View style={styles.kindsTrack} />
                {(['league', 'tournament'] as const).map((k) => (
                  <Tap key={k} onPress={() => setKind(k)} haptic={k === kind ? 'none' : 'select'} scaleTo={0.97} accessibilityRole="tab" accessibilityState={{ selected: k === kind }} style={[styles.kind, k === kind && styles.kindOn]}>
                    <Text style={[styles.kindText, k === kind && styles.kindTextOn]}>{k === 'league' ? 'League' : 'Tournament'}</Text>
                  </Tap>
                ))}
              </View>
              <View style={styles.nameRow}>
                <TextInput value={name} onChangeText={setName} placeholder={DEFAULT_NAME[kind]} placeholderTextColor={colors.onFillMuted} style={styles.name} maxLength={60} accessibilityLabel="Name" returnKeyType="done" />
                <Icon name="pencil" size={15} color={colors.onFillMuted} />
              </View>
              <Text style={styles.bandHelp}>{league ? 'A season with a points table.' : 'One to four rounds, one leaderboard.'}</Text>
            </View>

            <View style={styles.fields}>
              <Field label="Format" value={SCORING[scoring]} onPress={() => setPart('format')} />
              <Field label="Scores" value={basis === 'net' ? 'Net' : 'Gross'} sub={basis === 'net' ? 'uses handicaps' : 'as shot'} onPress={() => setPart('basis')} />
            </View>
            <Rule />
            <View style={styles.fields}>
              <Field label="Played" value={venue === 'sim' ? 'Simulator' : 'Course'} onPress={() => setPart('venue')} />
              {league
                ? <Field label="Season ends" value={seasonEnds ? formatDay(seasonEnds) : 'Open'} sub={seasonEnds ? undefined : 'no end date'} onPress={() => setPart('season')} />
                : <Field label="Winner" value={winner} onPress={() => setPart('winner')} disabled={scoring === 'match'} />}
            </View>
            {pointsBased ? (
              <>
                <Rule />
                <Row label="Points" value={pointsSummary(normalizePoints(points))} sub="By finishing place each round" onPress={() => setPart('points')} />
              </>
            ) : null}

            <Tear />
            <Tap onPress={() => setPart('who')} haptic="select" scaleTo={0.99} accessibilityRole="button" accessibilityLabel={invite.length ? `Players: ${players.length}. Change` : 'Invite friends'} style={styles.who}>
              <Text style={styles.section}>Players</Text>
              <View style={styles.slots}>
                {players.slice(0, 6).map((p) => <Avatar key={p.id} player={p} size={34} />)}
                <View style={styles.slotOpen}><Icon name="plus" size={12} color={colors.inkMuted} /></View>
                <Text style={styles.slotText} numberOfLines={1}>{invite.length ? `${players.length} players` : 'Invite friends'}</Text>
              </View>
            </Tap>

            <Tear />
            <View style={styles.roundsHead}>
              <Text style={styles.section}>Rounds</Text>
              <Text style={styles.help}>{league ? 'optional, add more any time' : `1 to ${MAX_TOURNAMENT_ROUNDS}`}</Text>
            </View>
            {rounds.map((r, i) => (
              <Stub key={r.key} round={r} label={r.name ?? `Round ${i + 1}`} courseName={data.courseSummary(r.courseId)?.name ?? 'Course'} onPress={() => setTicket(r.key)} />
            ))}
            {league || rounds.length < MAX_TOURNAMENT_ROUNDS ? (
              <Tap onPress={() => setTicket('new')} haptic="press" scaleTo={0.98} accessibilityRole="button" style={styles.add}>
                <Text style={styles.addText}>＋ Add {rounds.length ? 'another' : 'the first'} round</Text>
              </Tap>
            ) : null}
            {league && rounds.length ? (
              <Tap onPress={repeatWeekly} haptic="select" scaleTo={0.98} accessibilityRole="button" style={styles.repeat}>
                <Text style={styles.addText}>Repeat weekly for {WEEKS_TO_REPEAT} more weeks</Text>
              </Tap>
            ) : null}
          </View>
        </Animated.View>
        <Text style={[styles.help, styles.center]}>You’ll also get a join code to share with anyone else.</Text>
        {tooMany ? <Text style={styles.error}>A tournament takes up to {MAX_TOURNAMENT_ROUNDS} rounds. Remove {rounds.length - MAX_TOURNAMENT_ROUNDS} to continue.</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Button label={busy ? 'Creating…' : ready || tooMany ? `Create ${kind}` : 'Add a round to continue'} onPress={create} disabled={!ready || busy} />
      </View>

      <FormSheet visible={part !== null} title={part ? TITLES[part] : ''} onClose={() => setPart(null)}>
        {part === 'format' ? (['stroke', 'stableford', 'match'] as const).map((s) => (
          <Choice key={s} label={SCORING[s]} note={s === 'stroke' ? 'Lowest score' : s === 'stableford' ? 'Points per hole' : 'Pairings each round'} on={s === scoring} onPress={() => { setScoring(s); setPart(null); }} />
        )) : null}
        {part === 'basis' ? (
          <>
            <Choice label="Net" note="Uses handicaps" on={basis === 'net'} onPress={() => { setBasis('net'); setPart(null); }} />
            <Choice label="Gross" note="As shot" on={basis === 'gross'} onPress={() => { setBasis('gross'); setPart(null); }} />
            {basis === 'net' ? <Text style={styles.help}>{format.allowance}% handicap allowance.</Text> : null}
          </>
        ) : null}
        {part === 'venue' ? (
          <>
            <Choice label="On the course" on={venue === 'course'} onPress={() => { setVenue('course'); setPart(null); }} />
            <Choice label="Simulator" note="Sim rounds only" on={venue === 'sim'} onPress={() => { setVenue('sim'); setPart(null); }} />
            <Text style={styles.help}>Simulator rounds never count toward handicap, course visits or collectibles.</Text>
          </>
        ) : null}
        {part === 'season' ? (
          <>
            <Chips
              value={seasonEnds ? 'date' : 'open'}
              onChange={(v) => setSeasonEnds(v === 'date' ? addDaysISO(todayISO(), 90) : undefined)}
              options={[{ value: 'open', label: 'No end date' }, { value: 'date', label: 'Pick a date' }]}
            />
            {seasonEnds ? <DatePicker value={seasonEnds} onChange={setSeasonEnds} /> : null}
            <Text style={styles.help}>{seasonEnds ? 'The standings become final on this day. You can change it or end the season early.' : 'Run it as long as you like and end the season from the league.'}</Text>
          </>
        ) : null}
        {part === 'winner' ? (
          <>
            <Choice label="Total score" note={scoring === 'stableford' ? 'Most points' : 'Lowest total'} on={leaderboard === 'total'} onPress={() => { setLeaderboard('total'); setPart(null); }} />
            <Choice label="Points per round" note="By finishing place" on={leaderboard === 'points'} onPress={() => { setLeaderboard('points'); setPart(null); }} />
          </>
        ) : null}
        {part === 'points' ? (
          <>
            <Text style={styles.help}>Awarded by finishing place each round. Ties split the points.</Text>
            <PointsEditor value={points} onChange={setPoints} />
          </>
        ) : null}
        {part === 'who' ? (
          <>
            <View style={styles.wrap}>
              {data.friends.map((f) => {
                const on = invite.includes(f.id);
                return (
                  <Tap key={f.id} onPress={() => setInvite((w) => (on ? w.filter((x) => x !== f.id) : [...w, f.id]))} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.friend, on && styles.on]}>
                    <Avatar player={f} size={28} />
                    <Text style={[styles.friendName, on && styles.onText]}>{f.name.split(' ')[0]}</Text>
                    {on ? <Icon name="check" size={14} color={colors.cream} strokeWidth={2.4} /> : null}
                  </Tap>
                );
              })}
            </View>
            <Text style={styles.help}>Friends get a notification when you create it. Anyone else can join with the code.</Text>
          </>
        ) : null}
      </FormSheet>

      {ticket !== null ? (
        <Animated.View entering={SlideInDown.duration(260)} style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <ScheduleForm
            key={ticket}
            draft={{
              event: { kind, name: finalName, sim: venue === 'sim', players },
              number: editing >= 0 ? editing + 1 : rounds.length + 1,
              round: editing >= 0 ? rounds[editing] : undefined,
              previous: editing >= 0 ? undefined : rounds[rounds.length - 1],
              courseId: params.courseId,
              onSave: saveRound,
              onRemove: editing >= 0 ? () => { setRounds((list) => list.filter((r) => r.key !== ticket)); setTicket(null); } : undefined,
              onClose: () => setTicket(null),
            }}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** One planned round on the card: its date, course and tee time. Tap to change it. */
function Stub({ round, label, courseName, onPress }: { round: DraftRound; label: string; courseName: string; onPress: () => void }) {
  const [weekday, month, day] = formatDay(round.scheduledOn).replace(',', '').split(' ');
  const detail = [label, round.teeTime ? formatTeeTime(round.teeTime) : 'Time TBD', round.teeName].filter(Boolean).join(' · ');
  return (
    <Tap onPress={onPress} haptic="select" scaleTo={0.98} accessibilityRole="button" accessibilityLabel={`${courseName}, ${formatDay(round.scheduledOn)}, ${detail}. Change`} style={styles.stub}>
      <View style={styles.date}>
        <Text style={styles.dateSmall}>{weekday.toUpperCase()}</Text>
        <Text style={styles.dateDay}>{day}</Text>
        <Text style={styles.dateSmall}>{month.toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stubName} numberOfLines={1}>{courseName}</Text>
        <Text style={styles.help} numberOfLines={1}>{detail}</Text>
      </View>
      <Icon name="chevron-right" size={16} color={colors.goldText} />
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingBottom: space.sm },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.fairway },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg, gap: space.md },
  help: { ...type.caption, fontSize: 12, color: colors.inkMuted },
  center: { textAlign: 'center' },
  error: { ...type.body, fontSize: 14, color: colors.danger },
  ticket: { borderRadius: radius.xl, backgroundColor: colors.creamLight, ...shadow.card },
  ticketClip: { borderRadius: radius.xl, overflow: 'hidden', paddingBottom: space.sm },
  band: { backgroundColor: colors.fairway, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.md, gap: space.sm },
  kinds: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, overflow: 'hidden' },
  kindsTrack: { ...StyleSheet.absoluteFill, backgroundColor: colors.cream, opacity: 0.16 },
  kind: { flex: 1, minHeight: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  kindOn: { backgroundColor: colors.cream },
  kindText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.cream },
  kindTextOn: { color: colors.fairway },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  name: { flex: 1, padding: 0, fontFamily: fonts.displayBold, fontSize: 22, color: colors.cream, outlineStyle: 'none' } as never,
  bandHelp: { ...type.caption, fontSize: 12, color: colors.onFillMuted },
  fields: { flexDirection: 'row', flexWrap: 'wrap' },
  section: { ...type.label, fontSize: 9, color: colors.goldText },
  who: { paddingHorizontal: space.lg, paddingVertical: space.xs, gap: 6 },
  slots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slotOpen: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.rule, alignItems: 'center', justifyContent: 'center' },
  slotText: { flex: 1, textAlign: 'right', ...type.caption, fontSize: 12, color: colors.inkMuted },
  roundsHead: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  stub: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginHorizontal: space.md, marginBottom: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.md, backgroundColor: colors.creamLight, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, ...shadow.button },
  date: { width: 38, alignItems: 'center' },
  dateSmall: { fontFamily: fonts.bodySemibold, fontSize: 9, letterSpacing: 1, color: colors.inkMuted },
  dateDay: { fontFamily: fonts.displayBold, fontSize: 19, lineHeight: 23, color: colors.fairway, fontVariant: ['lining-nums'] },
  stubName: { fontFamily: fonts.displayBold, fontSize: 15, color: colors.ink },
  add: { marginHorizontal: space.md, marginBottom: space.xs, minHeight: 44, borderRadius: radius.md, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  repeat: { marginHorizontal: space.md, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.goldText },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule, backgroundColor: colors.cream },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, height: 38, borderRadius: radius.pill, backgroundColor: colors.paper },
  friendName: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  on: { backgroundColor: colors.fairway },
  onText: { color: colors.cream },
}));
