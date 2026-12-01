import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon } from '@/components/icons';
import { Tap } from '@/components/motion';
import { Avatar } from '@/components/social';
import { usePremiumGate } from '@/components/premium';
import { DatePicker, TeeTimePicker } from '@/components/date-time';
import { PointsEditor, pointsSummary } from '@/components/points-editor';
import { Button, Chips, IconButton, Loading, SearchField } from '@/components/ui';
import { DEFAULT_SEASON_POINTS, defaultFormat, FORMAT_LABEL, normalizePoints, usesPoints, type Basis, type EventKind, type EventRound, type Scoring } from '@/domain/competition';
import { isNineHole } from '@/domain/layout';
import { addDaysISO, formatDay, todayISO } from '@/lib/format';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, radius, space, themed, type } from '@/theme';

type Holes = EventRound['holes'];

const DEFAULT_NAME: Record<EventKind, string> = { league: 'Thursday Night League', tournament: 'Club Championship', outing: 'Saturday round' };

export default function NewEvent() {
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const { premium, gate } = usePremiumGate();
  const params = useLocalSearchParams<{ kind?: EventKind; courseId?: string }>();
  const startKind: EventKind = params.kind === 'tournament' ? 'tournament' : 'league';
  const [kind, setKind] = useState<EventKind>(startKind);
  const [name, setName] = useState('');
  const [scoring, setScoring] = useState<Scoring>('stroke');
  const [basis, setBasis] = useState<Basis>('net');
  // On the course, or a simulator event (only sim rounds count toward it).
  const [venue, setVenue] = useState<'course' | 'sim'>('course');
  const [leaderboard, setLeaderboard] = useState<'total' | 'points'>('total');
  const [points, setPoints] = useState<number[]>([...DEFAULT_SEASON_POINTS]);
  const [editPoints, setEditPoints] = useState(false);
  const [seasonEnds, setSeasonEnds] = useState<string | undefined>(undefined);
  const [start, setStart] = useState(addDaysISO(todayISO(), 7));
  const [count, setCount] = useState(startKind === 'tournament' ? 2 : 1);
  const [teeTime, setTeeTime] = useState<string | undefined>('08:00');
  const [courseId, setCourseId] = useState<string | undefined>(params.courseId);
  const [teeId, setTeeId] = useState<string | undefined>();
  const [holes, setHoles] = useState<Holes>('all');
  const [query, setQuery] = useState('');
  const [invite, setInvite] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { course, loading } = useCourse(courseId);
  const tee = course ? (teeId ?? course.tees[Math.min(1, course.tees.length - 1)]?.id) : undefined;
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q.length < 2 ? [] : data.courseIndex.filter((c) => c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)).slice(0, 8);
  }, [query, data.courseIndex]);

  // A league starts with no schedule: the organizer adds rounds to it one at a time, whenever they're set.
  const league = kind === 'league';
  const rounds = league ? 0 : Math.max(1, kind === 'outing' ? 1 : count);
  const schedule = Array.from({ length: rounds }, (_, i) => ({
    name: kind === 'tournament' ? `Round ${i + 1}` : 'Round',
    scheduledOn: addDaysISO(start, i),
  }));
  const pointsBased = usesPoints(kind, { scoring, leaderboard });
  const format = {
    ...defaultFormat(kind, scoring, basis),
    ...(kind === 'tournament' && scoring !== 'match' ? { leaderboard } : {}),
    ...(pointsBased ? { seasonPoints: normalizePoints(points) } : {}),
    ...(kind === 'league' && seasonEnds ? { seasonEndsOn: seasonEnds } : {}),
    ...(kind !== 'outing' && venue === 'sim' ? { venue: 'sim' as const } : {}),
  };
  const finalName = name.trim() || DEFAULT_NAME[kind];

  const changeKind = (k: EventKind) => {
    setKind(k);
    setCount(k === 'tournament' ? 2 : 1);
  };

  const create = async () => {
    if ((!league && !courseId) || busy) return;
    // Leagues and tournaments need Premium to create (the database checks too); scheduled rounds (outings) don't.
    if (kind !== 'outing' && !premium) return void gate('leagues');
    setBusy(true);
    setError(null);
    try {
      const id = await data.createEvent({
        kind,
        name: finalName,
        format,
        inviteIds: invite,
        rounds: courseId ? schedule.map((s) => ({ ...s, courseId, teeId: tee, teeTime, holes })) : [],
      });
      router.replace(`/event/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the event.');
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top || space.lg }]}>
      <View style={styles.header}>
        <Text style={styles.title}>{kind === 'outing' ? 'Schedule a round' : 'New event'}</Text>
        <IconButton name="x" label="Close" onPress={() => router.back()} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Chips value={kind} onChange={changeKind} options={[{ value: 'league', label: 'League' }, { value: 'tournament', label: 'Tournament' }]} />
        <Text style={styles.help}>
          {kind === 'league' ? 'A season with a points table. Once it’s set up, schedule rounds into it whenever you play.' : kind === 'tournament' ? 'One to four rounds and a single leaderboard.' : 'Plan a round with friends. No scoring, just who’s in.'}
        </Text>

        <Label>Name</Label>
        <TextInput value={name} onChangeText={setName} placeholder={DEFAULT_NAME[kind]} placeholderTextColor={colors.inkMuted} style={styles.input} maxLength={60} accessibilityLabel="Event name" />

        {kind !== 'outing' ? (
          <>
            <Label>Played</Label>
            <Chips value={venue} onChange={setVenue} options={[{ value: 'course', label: 'On the course' }, { value: 'sim', label: 'Simulator' }]} />
            <Text style={styles.help}>
              {venue === 'sim'
                ? 'Only simulator rounds count toward it. They still never count toward handicap, course visits or collectibles.'
                : 'Only rounds played on the course count toward it.'}
            </Text>

            <Label>Format</Label>
            <Chips value={scoring} onChange={setScoring} options={[{ value: 'stroke', label: 'Stroke' }, { value: 'stableford', label: 'Stableford' }, { value: 'match', label: 'Match play' }]} />
            <Chips value={basis} onChange={setBasis} options={[{ value: 'net', label: 'Net (handicaps)' }, { value: 'gross', label: 'Gross' }]} />
            <Text style={styles.help}>
              {FORMAT_LABEL(format)}{basis === 'net' ? ` · ${format.allowance}% handicap allowance` : ''}
              {scoring === 'match' ? ' · pairings set per round' : ''}
            </Text>
            {kind === 'tournament' && scoring !== 'match' ? (
              <>
                <Label>Leaderboard</Label>
                <Chips value={leaderboard} onChange={setLeaderboard} options={[{ value: 'total', label: 'Total score' }, { value: 'points', label: 'Points per round' }]} />
                <Text style={styles.help}>{leaderboard === 'total' ? (scoring === 'stableford' ? 'Most Stableford points across every round wins.' : 'Lowest total across every round wins.') : 'Each round awards points by finishing place, like a league; most points wins.'}</Text>
              </>
            ) : null}
            {pointsBased ? (
              <>
                <View style={styles.pointsHead}>
                  <Label>Points</Label>
                  <Tap haptic="tap" scaleTo={0.95} onPress={() => setEditPoints((e) => !e)} accessibilityRole="button">
                    <Text style={styles.pointsAction}>{editPoints ? 'Done' : 'Customize'}</Text>
                  </Tap>
                </View>
                {editPoints ? <PointsEditor value={points} onChange={setPoints} /> : (
                  <Text style={styles.help}>{pointsSummary(normalizePoints(points))} by finishing place each round. Ties split the points.</Text>
                )}
              </>
            ) : null}
          </>
        ) : null}

        {league ? (
          <>
            <Label>Season ends</Label>
            <Chips
              value={seasonEnds ? 'date' : 'open'}
              onChange={(v) => setSeasonEnds(v === 'date' ? addDaysISO(todayISO(), 90) : undefined)}
              options={[{ value: 'open', label: 'No end date' }, { value: 'date', label: 'Pick a date' }]}
            />
            {seasonEnds ? <DatePicker value={seasonEnds} onChange={setSeasonEnds} /> : null}
            <Text style={styles.help}>
              {seasonEnds ? `The season wraps up on ${formatDay(seasonEnds)} and the standings become final. You can change it or end it early from the league.` : 'Run it as long as you like and end the season from the league whenever you’re done.'}
            </Text>
          </>
        ) : null}

        {league ? null : (
        <>
        <Label>Course</Label>
        {courseId ? (
          loading ? <Loading label="Loading scorecard…" /> : (
            <Tap onPress={() => { setCourseId(undefined); setTeeId(undefined); }} haptic="select" scaleTo={0.98} accessibilityRole="button" accessibilityLabel="Change course" style={styles.selected}>
              <View style={{ flex: 1 }}>
                <Text style={styles.selectedName}>{course?.name}</Text>
                <Text style={styles.help}>{course?.city}, {course?.state} · tap to change</Text>
              </View>
              <Icon name="check" size={18} color={colors.fairway} />
            </Tap>
          )
        ) : (
          <>
            <SearchField value={query} onChange={setQuery} placeholder="Search courses or towns" />
            {matches.map((c) => (
              <Tap key={c.id} onPress={() => { setCourseId(c.id); setQuery(''); }} haptic="select" scaleTo={0.985} accessibilityRole="button" style={styles.option}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionName}>{c.name}</Text>
                  <Text style={styles.help}>{c.city}, {c.state}</Text>
                </View>
                <Icon name="chevron-right" size={16} color={colors.inkMuted} />
              </Tap>
            ))}
          </>
        )}

        {course ? (
          <>
            <Label>Tees</Label>
            <View style={styles.wrap}>
              {course.tees.map((t) => {
                const on = t.id === tee;
                return (
                  <Tap key={t.id} onPress={() => setTeeId(t.id)} haptic={on ? 'none' : 'select'} scaleTo={0.95} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.pill, on && styles.pillOn]}>
                    <Text style={[styles.pillText, on && styles.pillTextOn]}>{t.name}</Text>
                  </Tap>
                );
              })}
            </View>
            <Chips value={isNineHole(course) && holes === 'back' ? 'front' : holes} onChange={setHoles} options={isNineHole(course)
                ? [{ value: 'front' as const, label: '9 holes' }, { value: 'all' as const, label: '18 · twice around' }]
                : [{ value: 'all' as const, label: '18 holes' }, { value: 'front' as const, label: 'Front 9' }, { value: 'back' as const, label: 'Back 9' }]} />
          </>
        ) : null}

        <Label>{kind === 'outing' ? 'When' : 'First round'}</Label>
        <DatePicker value={start} onChange={setStart} />
        <TeeTimePicker value={teeTime} onChange={setTeeTime} />
        {kind !== 'outing' ? (
          <>
            <Label>Rounds</Label>
            <Chips value={String(count)} onChange={(v) => setCount(Number(v))} options={['1', '2', '3', '4'].map((n) => ({ value: n, label: n }))} />
            <Text style={styles.help}>
              Consecutive days from {formatDay(start)}. You can play at the course on that date; each player logs their own round.
            </Text>
          </>
        ) : null}
        </>
        )}

        <Label>Invite friends</Label>
        <View style={styles.wrap}>
          {data.friends.map((f) => {
            const on = invite.includes(f.id);
            return (
              <Tap key={f.id} onPress={() => setInvite((w) => (on ? w.filter((x) => x !== f.id) : [...w, f.id]))} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.friend, on && styles.pillOn]}>
                <Avatar player={f} size={26} />
                <Text style={[styles.pillText, on && styles.pillTextOn]}>{f.name.split(' ')[0]}</Text>
                {on ? <Icon name="check" size={14} color={colors.cream} strokeWidth={2.4} /> : null}
              </Tap>
            );
          })}
        </View>
        <Text style={styles.help}>You’ll also get a join code to share with anyone else.</Text>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Button label={busy ? 'Creating…' : `Create ${kind === 'outing' ? 'round' : kind}`} onPress={create} disabled={(!league && !courseId) || busy} />
      </View>
    </View>
  );
}

function Label({ children }: { children: string }) {
  return <Text style={styles.label}>{children}</Text>;
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, paddingVertical: space.md },
  title: { fontFamily: fonts.display, fontSize: 30, color: colors.fairway },
  content: { paddingHorizontal: space.lg, gap: space.md, paddingBottom: space.xxl },
  label: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink, marginTop: space.sm },
  pointsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pointsAction: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  help: { ...type.caption, fontSize: 12, color: colors.inkMuted },
  error: { ...type.body, fontSize: 14, color: colors.danger },
  input: { height: 48, borderRadius: radius.md, backgroundColor: colors.paper, paddingHorizontal: space.md, fontFamily: fonts.body, fontSize: 16, color: colors.ink, outlineStyle: 'none' } as never,
  selected: { flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.creamLight, borderRadius: radius.lg, padding: space.md, borderWidth: 1.5, borderColor: colors.fairway },
  selectedName: { fontFamily: fonts.display, fontSize: 17, color: colors.ink },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule },
  optionName: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  pill: { paddingHorizontal: 14, minHeight: 36, borderRadius: radius.pill, backgroundColor: colors.paper, justifyContent: 'center' },
  pillOn: { backgroundColor: colors.fairway },
  pillText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink },
  pillTextOn: { color: colors.cream, fontFamily: fonts.bodySemibold },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, height: 36, borderRadius: radius.pill, backgroundColor: colors.paper },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule },
}));
