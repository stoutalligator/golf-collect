import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourseRowsSkeleton } from '@/components/skeletons';
import { CourseScene, SceneImage } from '@/art/components';
import { Backdrop } from '@/components/backdrop';
import { FormSheet } from '@/components/form-sheet';
import { Icon } from '@/components/icons';
import { Avatar } from '@/components/social';
import { Button, Chips, IconButton, Loading, SearchField } from '@/components/ui';
import { formatMiles, nearest } from '@/domain/geo';
import { roundFitsEvent } from '@/domain/competition';
import { roundGroupKey, roundOwner, type Round, type RoundKind } from '@/domain/types';
import { addDaysISO, formatDay, todayISO } from '@/lib/format';
import { uuid } from '@/lib/ids';
import { useLocation } from '@/lib/location';
import { useAppData, useCourse } from '@/state/app-data';
import { linkableEventRounds, liveEventGroup, myEventRound } from '@/state/events';
import { isNineHole, playLayout, startingAt } from '@/domain/layout';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';
import { SIDE_GAMES, sideGamesFor } from '@/domain/sideGames';
import { Animated, popIn, Tap } from '@/components/motion';
import { Choice, Field, Row, Rule, Scrim, Tear } from '@/components/schedule-form';
import { usePremiumGate } from '@/components/premium';
import { SideGamePicker, type SideGameDraft } from '@/components/side-games/picker';
import { defaultDraft, SideMatchEditor, type SideMatchDraft } from '@/components/side-match';

import { useCourseSearch } from '@/state/course-search';
type Holes = '18' | 'front' | 'back';
/** Play now, log one you've already played, or plan one. */
type When = 'now' | 'earlier' | 'later';
/** The part of the ticket being changed. */
type Part = 'course' | 'date' | 'tees' | 'holes' | 'venue' | 'format' | 'who' | 'side' | 'event';
const TITLES: Record<Part, string> = {
  course: 'Where are you playing?', date: 'When did you play?', tees: 'Which tees?', holes: 'Holes',
  venue: 'Course or simulator?', format: 'Game', who: 'Who is playing?', side: 'Side game', event: 'Counts toward',
};

/** How far back "Earlier" lets you pick a date. */
const PAST_DAYS = 120;
const dayParts = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'long' }),
    dow: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    day: d.getDate(),
    month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
  };
};

export default function NewRound() {
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const { premium, gate } = usePremiumGate();
  const params = useLocalSearchParams<{ courseId?: string; eventRound?: string; join?: string; when?: 'earlier'; start?: string; sim?: string }>();
  // Joining a friend's round: log your own round in the same group, same course, holes and day.
  const joinRound = params.join ? data.roundById(params.join) : undefined;
  const joinOwner = joinRound ? data.playerById(roundOwner(joinRound)) : undefined;
  // Opened from an event round: start from its course, tee and holes, and count toward it.
  const fromEvent = params.eventRound ? data.eventRounds.find((r) => r.id === params.eventRound) : undefined;
  const [kind, setKind] = useState<RoundKind>(params.sim && !params.join && !params.eventRound ? 'sim' : 'course');
  // Individual stroke play, or a team scramble (one team score; never counts toward stats, collectibles or badges).
  const [format, setFormat] = useState<'individual' | 'scramble'>('individual');
  const [when, setWhen] = useState<When>(params.when === 'earlier' ? 'earlier' : 'now');
  const [playedOn, setPlayedOn] = useState(todayISO());
  const pastDays = useMemo(() => Array.from({ length: PAST_DAYS }, (_, i) => addDaysISO(todayISO(), -i)), []);
  const date = when === 'earlier' ? playedOn : todayISO();
  const [courseId, setCourseId] = useState<string | undefined>(fromEvent?.courseId ?? params.courseId);
  const [teeId, setTeeId] = useState<string | undefined>(fromEvent?.teeId);
  const [holes, setHoles] = useState<Holes>(fromEvent?.holes === 'front' ? 'front' : fromEvent?.holes === 'back' ? 'back' : '18');
  const [eventRoundId, setEventRoundId] = useState<string | undefined>(fromEvent?.id);
  const [withIds, setWithIds] = useState<string[]>([]);
  // Optional 2v2 best-ball side match (four-ball only): null = off.
  const [side, setSide] = useState<SideMatchDraft | null>(null);
  // Or a side game (skins, Stableford, match, nines, Nassau): null = off.
  const [picked, setPicked] = useState<SideGameDraft | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  // Who the side match's pairing was made for.
  const [sideFor, setSideFor] = useState('');
  // With friends along: keep everyone's card on this phone (each player gets their own round) or just yours.
  const [scoring, setScoring] = useState<'group' | 'me'>('group');
  // Apply the event round once (format, partners), including when its data arrives after the first render.
  const [appliedEvent, setAppliedEvent] = useState<string | undefined>();
  if (fromEvent && appliedEvent !== fromEvent.id) {
    setAppliedEvent(fromEvent.id);
    setCourseId(fromEvent.courseId);
    setTeeId(fromEvent.teeId);
    setHoles(fromEvent.holes === 'front' ? 'front' : fromEvent.holes === 'back' ? 'back' : '18');
    setEventRoundId(fromEvent.id);
    // Logging a scheduled round that's already gone by: default to the day it was scheduled.
    if (params.when === 'earlier' && fromEvent.scheduledOn < todayISO() && fromEvent.scheduledOn >= addDaysISO(todayISO(), -(PAST_DAYS - 1))) setPlayedOn(fromEvent.scheduledOn);
    const ev = data.events.find((e) => e.id === fromEvent.eventId);
    // A simulator event's rounds are sim rounds; everything else is played on the course.
    setKind(ev?.format.venue === 'sim' ? 'sim' : 'course');
    if (ev?.format.team === 'scramble') setFormat('scramble');
    // A round with friends (or a scramble): the others who are in come along as your playing partners.
    if (ev && (ev.kind === 'outing' || ev.format.team === 'scramble')) {
      const others = data.eventMembers.filter((m) => m.eventId === ev.id && m.status === 'joined' && m.playerId !== data.me.id).map((m) => m.playerId);
      setWithIds(others);
      // The side match planned with the round, once all four are in. Starting one needs Premium.
      const planned = ev.format.side;
      const four = [data.me.id, ...others];
      if (planned && data.premium && others.length === 3 && planned.teams.flat().every((id) => four.includes(id))) {
        setSide(planned);
        setSideFor([...others].sort().join(','));
      }
      if (params.start) setScoring('me');
    }
  }
  const [appliedJoin, setAppliedJoin] = useState<string | undefined>();
  if (joinRound && appliedJoin !== joinRound.id) {
    setAppliedJoin(joinRound.id);
    // Same kind as theirs: joining a sim round is a sim round (never a course visit or collectible).
    setKind(joinRound.kind);
    setCourseId(joinRound.courseId);
    setTeeId(joinRound.teeId);
    const first = joinRound.holeNumbers[0] ?? 1;
    setHoles(joinRound.holeNumbers.length >= 18 ? '18' : first >= 10 ? 'back' : 'front');
    // A round in progress today: tee off now, live. Otherwise log it for the day they played.
    setWhen(joinRound.status === 'active' && joinRound.date === todayISO() ? 'now' : 'earlier');
    setPlayedOn(joinRound.date);
    setEventRoundId(undefined);
  }
  const [query, setQuery] = useState('');
  const [starting, setStarting] = useState(false);
  const toggleWith = (id: string) => setWithIds((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));
  // Scramble teams: how many, and who's on which (you included). Unassigned players alternate between teams.
  const [teamCount, setTeamCount] = useState(1);
  const [assigned, setAssigned] = useState<Record<string, number>>({});

  const { results: found } = useCourseSearch(query);
  const options = useMemo(() => {
    // Every course can be played on the course or on a simulator, so both pick from the same list.
    return (found ?? data.courseIndex).map((c) => ({ id: c.id, name: c.name, sub: `${c.city}, ${c.state}` }));
  }, [found, data.courseIndex]);

  // Courses near you first (no search typed yet); ask for location only while picking a course.
  const picking = !courseId;
  const loc = useLocation(picking);
  // Courses near you are added to the known list as soon as location is known (so the pickers can show them).
  const { nearbyCourses } = data;
  const hereNow = loc.status === 'ready' ? loc.here : null;
  useEffect(() => { if (hereNow) void nearbyCourses(hereNow); }, [hereNow, nearbyCourses]);
  const nearby = useMemo(() => (loc.status === 'ready' ? nearest(data.courseIndex, loc.here, { limit: 8, maxMiles: 60 }) : []), [loc, data.courseIndex]);
  const recent = useMemo(() => {
    const ids = [...new Set([data.me.homeCourseId, ...data.roundsByDate.map((r) => r.courseId)].filter((x): x is string => !!x))];
    const shown = new Set(nearby.map((c) => c.id));
    return ids.filter((id) => !shown.has(id)).map((id) => data.courseSummary(id)).filter((c) => !!c).slice(0, 5);
  }, [data, nearby]);

  const sim = kind === 'sim' && courseId ? data.simCourseById(courseId) : undefined;
  // A real course, on the course or played on the simulator.
  const { course: loaded, loading: courseLoading, missing: courseMissing } = useCourse(sim ? undefined : courseId);
  const course = sim ? undefined : loaded;
  const layout = course ?? sim;
  const scramble = kind === 'course' && format === 'scramble' && !joinRound;
  // Scrambles only count toward scheduled scramble rounds; individual rounds never toward those. Sim rounds only count
  // toward simulator events, on-course rounds only toward the rest.
  const nearbyEvents = linkableEventRounds(data, courseId, date)
    .filter((l) => roundFitsEvent(kind, l.event.format) && (l.event.format.team === 'scramble') === scramble);
  // Started from a scheduled round: it always counts toward that round, whatever day you actually play it.
  const fromEventEvent = fromEvent ? data.events.find((e) => e.id === fromEvent.eventId) : undefined;
  const fromEventLink = fromEvent && fromEvent.courseId === courseId && fromEventEvent && roundFitsEvent(kind, fromEventEvent.format) ? fromEventEvent : undefined;
  const linkable = fromEventLink && !nearbyEvents.some((l) => l.round.id === fromEvent!.id)
    ? [{ round: fromEvent!, event: fromEventLink }, ...nearbyEvents]
    : nearbyEvents;
  // Counting toward a scheduled round: if others already logged it that day, join their group (one round, not a
  // separate one each); if you already have a card for it (a scorekeeper started it for you), open that instead.
  const linkTarget = eventRoundId && linkable.some((l) => l.round.id === eventRoundId) ? eventRoundId : undefined;
  const liveGroup = linkTarget && !scramble && !joinRound ? liveEventGroup(data, linkTarget, date) : undefined;
  const mineForEvent = linkTarget && !scramble && !joinRound ? myEventRound(data, linkTarget) : undefined;
  // "I played too": if any round in that group counts toward an event round you're in, yours does as well.
  const joinLink = joinRound
    ? [joinRound, ...data.roundGroup(joinRound)].map((r) => r.eventRoundId).find((id): id is string => {
      const eventId = id ? data.eventRounds.find((er) => er.id === id)?.eventId : undefined;
      return !!eventId && data.eventMembers.some((m) => m.eventId === eventId && m.playerId === data.me.id && m.status === 'joined');
    })
    : undefined;
  const existing = mineForEvent && roundOwner(mineForEvent) === data.me.id && mineForEvent.format !== 'scramble' ? mineForEvent : undefined;
  const liveOwner = liveGroup && !existing ? data.playerById(roundOwner(liveGroup)) : undefined;
  const selectedTee = course ? (teeId ?? course.tees[Math.min(1, course.tees.length - 1)]?.id) : undefined;

  // Team roster (index 0 = Team 1). Everyone playing: you plus the friends you picked.
  const roster = [data.me.id, ...withIds];
  // A four-ball (you + three friends, individual rounds) can add a 2v2 best-ball side match.
  const fourBall = !joinRound && !scramble && withIds.length === 3 && when !== 'later';
  const sideIds = [data.me.id, ...withIds] as [string, string, string, string];
  const sidePlayers = fourBall ? [data.me, ...withIds.map((id) => data.playerById(id)).filter((p): p is NonNullable<typeof p> => !!p)] : null;
  // Side games are for two to four players who each keep a card.
  const gamePlayers = !joinRound && !scramble && withIds.length >= 1 && withIds.length <= 3 && when !== 'later' ? [data.me, ...withIds.map((id) => data.playerById(id)).filter((p): p is NonNullable<typeof p> => !!p)] : null;
  // The chosen game holds only while it still suits the group; it follows changes to who's playing.
  const gameIds = gamePlayers?.map((p) => p.id);
  const game: SideGameDraft | null = picked && gameIds && sideGamesFor(gameIds.length, holes === '18' ? 18 : 9).includes(picked.game)
    ? picked.players.length === gameIds.length && picked.players.every((id) => gameIds.includes(id)) ? picked : { ...picked, players: gameIds }
    : null;
  // Changing who's playing resets the pairing.
  const sideKey = fourBall ? [...withIds].sort().join(',') : '';
  if (sideFor !== sideKey) {
    setSideFor(sideKey);
    if (side) setSide(fourBall ? defaultDraft(sideIds) : null);
  }
  const teams = scramble ? Math.max(1, Math.min(teamCount, roster.length)) : 1;
  const teamFor = (pid: string) => {
    const t = assigned[pid];
    return t && t <= teams ? t : (roster.indexOf(pid) % teams) + 1;
  };
  const teamRoster = Array.from({ length: teams }, (_, t) => roster.filter((pid) => teamFor(pid) === t + 1));

  const start = async () => {
    if (when === 'later') {
      const q = [courseId ? `courseId=${courseId}` : '', kind === 'sim' ? 'sim=1' : ''].filter(Boolean).join('&');
      router.replace(q ? `/schedule?${q}` : '/schedule');
      return;
    }
    if (!layout || starting) return;
    if (existing) {
      router.replace(existing.status === 'active' ? `/round/play/${existing.id}` : `/round/${existing.id}`);
      return;
    }
    const all = playLayout(layout).holes.map((h) => h.number); // 9-hole courses: 18 = twice around
    const effective = isNineHole(layout) && holes === 'back' ? 'front' : holes;
    // Tee off where the group did (joining), or on the scheduled starting hole.
    const holeNumbers = startingAt(effective === '18' ? all : effective === 'front' ? all.slice(0, 9) : all.slice(9, 18), joinRound?.holeNumbers[0] ?? fromEventLink?.format.startHole);
    const now = new Date().toISOString();
    const group = !joinRound && !scramble && scoring === 'group' && withIds.length > 0;
    // Any round with friends forms a group, so friends on their own phones can join and everyone sees live scores.
    const groupId = joinRound ? roundGroupKey(joinRound) : liveGroup && !scramble ? roundGroupKey(liveGroup) : withIds.length > 0 && !scramble ? uuid() : undefined;
    // Joining a group that counts toward an event round counts toward it too, when you're in that event.
    const linkTo = joinRound ? joinLink : linkTarget;
    // Joining a group: friends who already have a card in it keep theirs (no second card kept for them here).
    const inGroup = new Set(liveGroup ? data.roundGroup(liveGroup).map(roundOwner) : []);
    const scoredFor = withIds.filter((id) => !inGroup.has(id));
    const linkEvent = linkTo ? data.eventRounds.find((r) => r.id === linkTo)?.eventId : undefined;
    const inEvent = (id: string) => !!linkEvent && data.eventMembers.some((m) => m.eventId === linkEvent && m.playerId === id && m.status === 'joined');
    const tzOffset = -new Date().getTimezoneOffset();
    const everyone = [data.me.id, ...withIds];
    const roundFor = (owner: string): Round => ({
      id: uuid(),
      kind,
      courseId: layout.id,
      teeId: selectedTee,
      date,
      status: 'active',
      holeNumbers,
      playerIds: [owner, ...everyone.filter((p) => p !== owner)],
      scores: { [owner]: holeNumbers.map(() => null) },
      createdAt: now,
      tzOffsetMin: tzOffset,
      ...(owner === data.me.id ? {} : { ownerId: owner, scoredBy: data.me.id }),
      ...(groupId ? { groupId } : {}),
      ...(scramble ? { format: 'scramble' as const } : {}),
      // A friend's round counts toward the event only if they're in it too.
      ...(linkTo && (owner === data.me.id || inEvent(owner)) ? { eventRoundId: linkTo } : {}),
    });
    if (scramble && teams > 1) {
      // One card per team in one group. Your team's card is yours; each other team's card belongs to its first
      // player and you keep it. createdAt is staggered so "Team 1, Team 2…" read the same on every phone.
      const gid = uuid();
      const base = Date.parse(now);
      const cards = teamRoster.flatMap((members, t) => {
        if (!members.length) return [];
        const owner = members.includes(data.me.id) ? data.me.id : members[0];
        return [{
          id: uuid(), kind, courseId: layout.id, teeId: selectedTee, date, status: 'active' as const, holeNumbers,
          playerIds: [owner, ...members.filter((p) => p !== owner)],
          scores: { [owner]: holeNumbers.map(() => null) },
          createdAt: new Date(base + t).toISOString(),
          tzOffsetMin: tzOffset,
          ...(owner === data.me.id ? {} : { ownerId: owner, scoredBy: data.me.id }),
          groupId: gid, format: 'scramble' as const,
          ...(linkTo ? { eventRoundId: linkTo } : {}),
        } satisfies Round];
      });
      const mineCard = cards.find((c) => !c.ownerId)!;
      setStarting(true);
      try {
        // Queued: starting works with no signal; the cards upload in order in the background.
        await data.queueRounds([...cards.filter((c) => c !== mineCard), mineCard]);
        router.replace(`/round/play/${mineCard.id}`);
      } finally {
        setStarting(false);
      }
      return;
    }
    const mine = roundFor(data.me.id);
    setStarting(true);
    try {
      // Friends' scored rounds first, so nobody you're scoring for gets a "join this round" prompt.
      // Queued (works with no signal). Friends' scored rounds first, so nobody you're scoring for gets a
      // "join this round" prompt.
      await data.queueRounds(group ? [...scoredFor.map(roundFor), mine] : [mine]);
      // Side match on the new group (needs the rounds on the server first; with no signal it can be added later).
      let sideFailed = false;
      if (side && fourBall && groupId && !(liveGroup && data.sideMatchFor(liveGroup))) {
        try {
          await data.setSideMatch({ groupKey: groupId, ...side });
        } catch {
          sideFailed = true;
        }
      }
      // The side game, only if it was chosen for exactly the people now playing.
      const playing = [data.me.id, ...withIds];
      if (game && groupId && game.players.length === playing.length && game.players.every((p) => playing.includes(p))) {
        try {
          await data.setSideGame({ groupKey: groupId, ...game });
        } catch {
          sideFailed = true;
        }
      }
      router.replace(sideFailed ? `/round/play/${mine.id}?sideFailed=1` : `/round/play/${mine.id}`);
    } finally {
      setStarting(false);
    }
  };

  // "Start now" on a scheduled round: tee off as soon as the scorecard is loaded. Scrambles stop here for team setup.
  const autoStart = !!params.start && !!fromEvent && !scramble && format === 'individual' && !courseMissing;
  const autoFired = useRef(false);
  useEffect(() => {
    if (!autoStart || autoFired.current || !course || appliedEvent !== fromEvent?.id) return;
    autoFired.current = true;
    void start();
  });
  if (autoStart) return <View style={[styles.root, { justifyContent: 'center' }]}><Loading label="Teeing off…" /></View>;

  const close = () => setPart(null);
  const pickCourse = (id: string) => { setCourseId(id); setTeeId(undefined); setQuery(''); close(); };
  const later = when === 'later';
  const parts = dayParts(date);
  const shortCourse = (layout?.name ?? '').replace(/\s+(Golf Course|Golf Club|Country Club|Golf & Country Club|Club)\b.*$/i, '');
  const teeInfo = course?.tees.find((t) => t.id === selectedTee);
  const nine = !!layout && isNineHole(layout);
  const holesText = nine ? (holes === '18' ? '18' : '9') : holes === '18' ? '18' : holes === 'front' ? 'Front 9' : 'Back 9';
  const cardHoles = layout ? playLayout(layout).holes.map((h) => h.number) : [];
  const inPlay = nine && holes === 'back' ? cardHoles.slice(0, 9) : holes === '18' ? cardHoles : holes === 'front' ? cardHoles.slice(0, 9) : cardHoles.slice(9, 18);
  const firstHole = startingAt(inPlay, joinRound?.holeNumbers[0] ?? fromEventLink?.format.startHole)[0];
  const holesSub = !layout ? undefined : nine && holes === '18' ? 'twice around' : `from hole ${firstHole}`;
  const group = [data.me, ...withIds.map((id) => data.playerById(id)).filter((p): p is NonNullable<typeof p> => !!p)];
  const who = !withIds.length ? 'Just you' : scramble && teams > 1 ? `${group.length} players · ${teams} teams` : group.length === 4 ? 'Full group' : `${group.length} players`;
  const scores = !withIds.length ? 'Yours' : scramble ? (teams > 1 ? 'One per team' : 'One team card') : scoring === 'group' ? 'Everyone’s' : 'Just mine';
  const linked = linkable.find((l) => l.round.id === eventRoundId);
  const gameInfo = game ? SIDE_GAMES.find((g) => g.id === game.game) : undefined;
  const firstName = (id: string) => (id === data.me.id ? 'You' : data.playerById(id)?.name.split(' ')[0] ?? 'Player');
  const sideValue = gameInfo?.name ?? (side && fourBall ? '2v2 best ball' : 'None');
  const sideSub = game && gameInfo ? `${game.basis === 'net' ? 'Net' : 'Gross'} · ${gameInfo.short}`
    : side && fourBall ? side.teams.map((t) => t.map(firstName).join(' & ')).join(' v ')
      : gamePlayers ? 'Add a game for the group' : withIds.length ? 'For 2 to 4 players' : 'Add friends to play one';
  const dimmed = !layout && !later;
  const courseRow = (id: string, name: string, sub: string, miles?: number) => (
    <Tap key={id} haptic="select" scaleTo={0.985} dim onPress={() => pickCourse(id)} style={styles.option} accessibilityRole="button" accessibilityLabel={miles === undefined ? name : `${name}, ${formatMiles(miles)} away`}>
      <View style={{ flex: 1 }}>
        <Text style={styles.optionName}>{name}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      {miles === undefined ? null : <Text style={styles.miles}>{formatMiles(miles)}</Text>}
      <Icon name="chevron-right" size={16} color={colors.inkMuted} />
    </Tap>
  );

  return (
    <View style={styles.root}>
      <Backdrop />
      <View style={[styles.header, { paddingTop: insets.top || space.lg }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{joinRound ? 'Add your scores' : 'Log a round'}</Text>
          <View style={styles.hint}>
            <Text style={styles.help}>Tap anything with a</Text>
            <Icon name="pencil" size={12} color={colors.goldText} />
            <Text style={styles.help}>to change it.</Text>
          </View>
        </View>
        <IconButton name="x" label="Close" onPress={() => router.back()} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {joinRound ? (
          <View style={styles.joinBanner}>
            {joinOwner ? <Avatar player={joinOwner} size={36} /> : null}
            <Text style={[styles.note, { flex: 1, color: colors.ink }]}>
              {joinRound.status === 'active' && joinRound.date === todayISO()
                ? `${joinOwner?.name.split(' ')[0] ?? 'A friend'} teed off at ${data.roundCourseName(joinRound)}. Keep your own score on your phone; you'll see each other's scores live as you play.`
                : `You played with ${joinOwner?.name.split(' ')[0] ?? 'a friend'} at ${data.roundCourseName(joinRound)} on ${formatDay(joinRound.date)}. Enter your own scores hole by hole; your round shows up next to theirs.`}
            </Text>
          </View>
        ) : existing ? (
          <View style={styles.joinBanner}>
            <Text style={[styles.note, { flex: 1, color: colors.ink }]}>You already have a card for this round. Opening it instead of starting another.</Text>
          </View>
        ) : liveGroup && !later ? (
          <View style={styles.joinBanner}>
            {liveOwner ? <Avatar player={liveOwner} size={36} /> : null}
            <Text style={[styles.note, { flex: 1, color: colors.ink }]}>
              {`${liveOwner?.name.split(' ')[0] ?? 'Someone'}'s group already ${liveGroup.status === 'active' ? 'teed off' : 'played'} this round. You'll join their group, so it shows as one round with everyone's scores.`}
            </Text>
          </View>
        ) : null}

        {joinRound ? null : (
          <Chips
            value={when}
            onChange={setWhen}
            options={[
              { value: 'now' as When, label: 'Play now' },
              { value: 'earlier' as When, label: 'Already played' },
              { value: 'later' as When, label: 'Schedule' },
            ]}
          />
        )}

        <Animated.View entering={popIn(0, { from: 0.97, duration: 260 })} style={styles.ticket}>
          <View style={styles.ticketClip}>
            {layout ? (
              <View style={styles.art}>
                <Tap onPress={() => setPart('course')} disabled={!!joinRound} scaleTo={0.99} accessibilityRole="button" accessibilityLabel={joinRound ? layout.name : `Course: ${layout.name}. Change`} style={styles.fill}>
                  {course ? <CourseScene course={course} style={styles.fill} /> : <SceneImage seed={layout.id} style={styles.fill} />}
                  <Scrim />
                  <View style={styles.artText}>
                    <Text style={styles.courseName} numberOfLines={1}>{layout.name}</Text>
                    <Text style={styles.courseSub}>{`${nine ? '9 holes · ' : ''}Par ${layout.holes.reduce((n, h) => n + h.par, 0)}${joinRound ? '' : ' · tap to change'}`}</Text>
                  </View>
                </Tap>
              </View>
            ) : courseLoading ? (
              <View style={[styles.art, styles.pick]}><Loading label="Loading scorecard…" /></View>
            ) : (
              <Tap onPress={() => setPart('course')} haptic="press" scaleTo={0.99} accessibilityRole="button" accessibilityLabel="Pick a course" style={[styles.art, styles.pick]}>
                <Text style={styles.pickText}>＋ Pick a course</Text>
                <Text style={styles.help}>Start here</Text>
              </Tap>
            )}

            <View style={dimmed && styles.dimmed} pointerEvents={dimmed ? 'none' : 'auto'}>
              <View style={styles.kickRow}>
                <Text style={styles.kicker} numberOfLines={1}>{shortCourse ? `${parts.weekday} at ${shortCourse}` : parts.weekday}</Text>
              </View>
              <Rule />
              {later ? null : (
                <>
                  <View style={styles.fields}>
                    <Field label="Tees" value={teeInfo?.name ?? '—'} sub={teeInfo ? `${teeInfo.totalYards.toLocaleString('en-US')} yds` : undefined} onPress={() => setPart('tees')} disabled={!course} />
                    <Field label="Holes" value={holesText} sub={holesSub} onPress={() => setPart('holes')} disabled={!layout} />
                  </View>
                  <Rule />
                </>
              )}
              <View style={styles.fields}>
                <Field label="Playing" value={kind === 'sim' ? 'Simulator' : 'Course'} onPress={() => setPart('venue')} disabled={!!joinRound} />
                {later || joinRound ? null : <Field label="Scores" value={scores} onPress={() => setPart('who')} />}
              </View>

              {later || joinRound ? null : (
                <>
                  <Tear />
                  <Tap onPress={() => setPart('who')} haptic="select" scaleTo={0.99} accessibilityRole="button" accessibilityLabel={`Who is playing: ${who}`} style={styles.who}>
                    <Text style={styles.section}>Who is playing</Text>
                    <View style={styles.slots}>
                      {group.slice(0, 5).map((p) => <Avatar key={p.id} player={p} size={34} />)}
                      {Array.from({ length: Math.max(0, 4 - group.length) }, (_, i) => (
                        <View key={i} style={styles.slotOpen}><Icon name="plus" size={12} color={colors.inkMuted} /></View>
                      ))}
                      <Text style={styles.slotText} numberOfLines={1}>{who}</Text>
                    </View>
                  </Tap>
                  <Rule />
                  <Row label="Game" value={scramble ? 'Scramble' : 'Stroke play'} sub={scramble ? 'One team score' : 'Everyone plays their own ball'} onPress={() => setPart('format')} />
                  {scramble ? null : (
                    <>
                      <Rule />
                      <Row
                        label="Side game"
                        premium={!premium}
                        value={sideValue}
                        sub={sideSub}
                        onPress={() => (gamePlayers ? gate('side-match', () => setPart('side')) : setPart('who'))}
                      />
                    </>
                  )}
                </>
              )}
              {!later && linkable.length && !joinRound ? (
                <>
                  <Rule />
                  <Row label="Counts toward" value={linked ? linked.event.name : 'Just a round'} sub={linked ? linked.round.name : 'Tap to count it for an event'} onPress={() => setPart('event')} />
                </>
              ) : null}
              {later ? <Text style={[styles.help, styles.ticketNote]}>Pick a date and tee time, and invite friends, on the next screen.</Text> : <View style={styles.ticketEnd} />}
            </View>
          </View>
          {/* Sits over the painting, beside the course button (never a button inside a button). */}
          {later ? null : (
            <Tap onPress={() => setPart('date')} disabled={when !== 'earlier' || !!joinRound} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityLabel={`Date: ${formatDay(date)}${when === 'earlier' && !joinRound ? '. Change' : ''}`} style={styles.badge}>
              <Text style={styles.badgeSmall}>{parts.dow}</Text>
              <Text style={styles.badgeDay}>{parts.day}</Text>
              <Text style={styles.badgeSmall}>{parts.month}</Text>
              {when === 'earlier' && !joinRound ? <Icon name="pencil" size={11} color={colors.goldText} /> : null}
            </Tap>
          )}
        </Animated.View>
        {when === 'earlier' && !joinRound ? <Text style={styles.help}>You’ll enter it hole by hole. It counts toward stats, collectibles and badges on the date shown.</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Button
          label={starting ? 'Setting up…' : existing && !later ? 'Open your card' : later ? 'Pick a date & time' : !layout ? 'Pick a course to continue' : when === 'earlier' ? 'Enter scores' : 'Tee Off'}
          icon={later ? 'calendar' : layout ? 'flag' : undefined}
          onPress={start}
          disabled={(!later && !layout) || starting}
        />
      </View>

      <FormSheet visible={part !== null} title={part ? TITLES[part] : ''} onClose={close}>
        {part === 'course' ? (
          <>
            <SearchField value={query} onChange={setQuery} placeholder="Search courses or towns..." />
            {!query.trim() ? (
              <>
                <Text style={styles.section}>Near you</Text>
                {loc.status === 'loading' ? (
                  <CourseRowsSkeleton rows={4} label="Finding courses near you" />
                ) : loc.status === 'denied' ? (
                  <View style={styles.locNote}>
                    <Icon name="pin" size={18} color={colors.fairway} />
                    <Text style={[styles.note, { flex: 1 }]}>Turn on location to see the courses around you. Or search above.</Text>
                    <Tap haptic="tap" onPress={() => (loc.canAskAgain ? loc.retry() : Linking.openSettings())} accessibilityRole="button" hitSlop={8}>
                      <Text style={styles.link}>{loc.canAskAgain ? 'Turn on' : 'Settings'}</Text>
                    </Tap>
                  </View>
                ) : loc.status === 'unavailable' ? (
                  <View style={styles.locNote}>
                    <Icon name="pin" size={18} color={colors.inkMuted} />
                    <Text style={[styles.note, { flex: 1 }]}>Couldn’t get your location right now. Search above.</Text>
                    <Tap haptic="tap" onPress={loc.retry} accessibilityRole="button" hitSlop={8}><Text style={styles.link}>Try again</Text></Tap>
                  </View>
                ) : nearby.length === 0 ? (
                  <Text style={styles.note}>No courses we know of within 60 miles yet. Search above.</Text>
                ) : (
                  nearby.map((c) => courseRow(c.id, c.name, `${c.city}, ${c.state}${c.holeCount === 9 ? ' · 9 holes' : ''}`, c.miles))
                )}
                {recent.length ? (
                  <>
                    <Text style={styles.section}>Your courses</Text>
                    {recent.map((c) => courseRow(c.id, c.name, `${c.id === data.me.homeCourseId ? 'Home course · ' : ''}${c.city}, ${c.state}`,
                      loc.status === 'ready' ? nearest([c], loc.here, { limit: 1, maxMiles: 100000 })[0]?.miles : undefined))}
                  </>
                ) : null}
              </>
            ) : (
              <>
                {options.length > 50 ? <Text style={styles.note}>Showing 50 of {options.length.toLocaleString('en-US')}. Type to narrow it down.</Text> : null}
                {options.slice(0, 50).map((o) => courseRow(o.id, o.name, o.sub))}
              </>
            )}
          </>
        ) : null}
        {part === 'date' ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.days}>
              {pastDays.map((d) => {
                const p = dayParts(d);
                const on = d === playedOn;
                const label = d === todayISO() ? 'TODAY' : d === addDaysISO(todayISO(), -1) ? 'YDAY' : p.dow;
                return (
                  <Tap key={d} onPress={() => setPlayedOn(d)} haptic={on ? 'none' : 'select'} scaleTo={0.94} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={formatDay(d)} style={[styles.day, on && styles.on]}>
                    <Text style={[styles.dayDow, on && styles.onSub]}>{label}</Text>
                    <Text style={[styles.dayNum, on && styles.onText]}>{p.day}</Text>
                    <Text style={[styles.dayDow, on && styles.onSub]}>{p.month}</Text>
                  </Tap>
                );
              })}
            </ScrollView>
            <Text style={styles.note}>Played {playedOn === todayISO() ? 'today' : formatDay(playedOn)}.</Text>
          </>
        ) : null}
        {part === 'tees' && course ? course.tees.map((t) => (
          <Choice key={t.id} label={t.name} note={`${t.totalYards.toLocaleString('en-US')} yds`} on={t.id === selectedTee} onPress={() => { setTeeId(t.id); close(); }} />
        )) : null}
        {part === 'holes' && layout ? (
          <Chips
            value={nine && holes === 'back' ? 'front' : holes}
            onChange={setHoles}
            options={nine
              ? [{ value: 'front', label: '9 holes' }, { value: '18', label: '18 · twice around' }]
              : [{ value: '18', label: '18 holes' }, { value: 'front', label: 'Front 9' }, { value: 'back', label: 'Back 9' }]}
          />
        ) : null}
        {part === 'venue' ? (
          <>
            {([['course', 'On the course'], ['sim', 'Simulator']] as const).map(([k, label]) => (
              <Choice key={k} label={label} on={kind === k} onPress={() => { setKind(k); if (!course) { setCourseId(undefined); setTeeId(undefined); } close(); }} />
            ))}
            <Text style={styles.help}>Sim rounds count toward sim stats and sim badges only, never your handicap, course visits or collectibles.</Text>
          </>
        ) : null}
        {part === 'format' ? (
          <>
            <Choice label="Stroke play" note="Own scores" on={!scramble} onPress={() => { setFormat('individual'); setEventRoundId(undefined); close(); }} />
            {kind === 'sim' ? <Text style={styles.help}>Sim rounds are stroke play.</Text> : (
              <Choice label="Scramble" note="One team score" on={scramble} onPress={() => { setFormat('scramble'); setEventRoundId(undefined); close(); }} />
            )}
            {scramble ? <Text style={styles.help}>One team score per hole. It shows in your team’s feeds, but doesn’t count toward handicap, stats, collectibles or badges.</Text> : null}
          </>
        ) : null}
        {part === 'event' ? [{ id: undefined, label: 'Just a round' }, ...linkable.map((l) => ({ id: l.round.id as string | undefined, label: `${l.event.name} · ${l.round.name}` }))].map((o) => (
          <Choice key={o.id ?? 'none'} label={o.label} on={o.id === linked?.round.id} onPress={() => { setEventRoundId(o.id); close(); }} />
        )) : null}
        {part === 'who' ? (
          <>
            {scramble ? (
              <Chips
                value={String(teamCount)}
                onChange={(v) => setTeamCount(Number(v))}
                options={['1', '2', '3', '4'].map((v) => ({ value: v, label: v === '1' ? '1 team' : `${v} teams` }))}
              />
            ) : null}
            <View style={styles.friends}>
              {data.friends.map((f) => {
                const on = withIds.includes(f.id);
                return (
                  <Tap key={f.id} haptic="select" scaleTo={0.94} onPress={() => toggleWith(f.id)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={f.name} style={[styles.friend, on && styles.on]}>
                    <Avatar player={f} size={28} />
                    <Text style={[styles.friendName, on && styles.onText]}>{f.name.split(' ')[0]}</Text>
                    {on ? <Icon name="check" size={14} color={colors.cream} strokeWidth={2.4} /> : null}
                  </Tap>
                );
              })}
            </View>
            {!data.friends.length ? <Text style={styles.help}>Add friends from your profile to play together.</Text> : null}
            {scramble && teams > 1 ? (
              <View style={styles.teamBox}>
                {roster.map((pid) => {
                  const p = pid === data.me.id ? data.me : data.playerById(pid);
                  if (!p) return null;
                  return (
                    <View key={pid} style={styles.teamRow}>
                      <Avatar player={p} size={30} />
                      <Text style={styles.teamName} numberOfLines={1}>{pid === data.me.id ? 'You' : p.name.split(' ')[0]}</Text>
                      <View style={styles.teamPick}>
                        {Array.from({ length: teams }, (_, t) => {
                          const on = teamFor(pid) === t + 1;
                          return (
                            <Tap key={t} haptic={on ? 'none' : 'select'} scaleTo={0.9} onPress={() => setAssigned((a) => ({ ...a, [pid]: t + 1 }))} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${pid === data.me.id ? 'You' : p.name}: Team ${t + 1}`} style={[styles.teamChip, on && styles.on]}>
                              <Text style={[styles.teamChipText, on && styles.onText]}>{t + 1}</Text>
                            </Tap>
                          );
                        })}
                      </View>
                    </View>
                  );
                })}
                <Text style={styles.note}>
                  {teamRoster.map((m, t) => `Team ${t + 1}: ${m.length ? m.map((pid) => (pid === data.me.id ? 'you' : data.playerById(pid)?.name.split(' ')[0])).join(', ') : 'nobody yet'}`).join(' · ')}.
                  {' '}One card per team; anyone can enter any team’s score while you play.
                </Text>
              </View>
            ) : scramble ? (
              <Text style={styles.note}>{withIds.length ? `Team of ${withIds.length + 1}. One card for the team; teammates can enter scores from their phones too.` : 'Add your teammates.'}</Text>
            ) : withIds.length ? (
              <>
                <Chips
                  value={scoring}
                  onChange={setScoring}
                  options={[{ value: 'group', label: 'Keep everyone’s score' }, { value: 'me', label: 'Just mine' }]}
                />
                <Text style={styles.note}>
                  {scoring === 'group'
                    ? `You’ll enter strokes for the whole group. ${withIds.length === 1 ? 'Your friend gets their' : 'Each friend gets their own'} round, stats and collectibles, and a notification.`
                    : 'Tagged friends see the round in their feed. You keep score for yourself.'}
                </Text>
              </>
            ) : (
              <Text style={styles.note}>Add friends to keep the whole group’s score on this phone.</Text>
            )}
          </>
        ) : null}
        {part === 'side' && gamePlayers ? (
          <>
            <SideGamePicker
              players={gamePlayers}
              meId={data.me.id}
              holes={holes === '18' ? 18 : 9}
              value={game}
              onChange={setPicked}
              bestBall={fourBall ? { on: !!side, toggle: () => setSide(side ? null : defaultDraft(sideIds)) } : undefined}
            />
            {side && sidePlayers ? <SideMatchEditor players={sidePlayers} meId={data.me.id} value={side} onChange={setSide} /> : null}
            <Text style={styles.help}>Tap a game again to turn it off. Everyone’s own score still counts as usual.</Text>
          </>
        ) : null}
      </FormSheet>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.fairway },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg, gap: space.md },
  help: { ...type.caption, fontSize: 12, color: colors.inkMuted },
  note: { ...type.caption, color: colors.slate },
  // The ticket
  ticket: { borderRadius: radius.xl, backgroundColor: colors.creamLight, ...shadow.card },
  ticketClip: { borderRadius: radius.xl, overflow: 'hidden' },
  art: { height: 136 },
  fill: { width: '100%', height: '100%' },
  artText: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.sm },
  courseName: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.onDark },
  courseSub: { ...type.caption, fontSize: 12, color: colors.onDarkMuted },
  pick: { alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.gold, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
  pickText: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.fairway },
  badge: { position: 'absolute', top: space.sm, right: space.sm, minWidth: 52, alignItems: 'center', paddingVertical: 4, borderRadius: radius.md, backgroundColor: colors.creamLight, ...shadow.button },
  badgeSmall: { fontFamily: fonts.bodySemibold, fontSize: 9, letterSpacing: 1, color: colors.inkMuted },
  badgeDay: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 25, color: colors.fairway, fontVariant: ['lining-nums'] },
  dimmed: { opacity: 0.45 },
  kickRow: { paddingHorizontal: space.lg, paddingVertical: space.sm },
  kicker: { ...type.label, color: colors.goldText },
  fields: { flexDirection: 'row', flexWrap: 'wrap' },
  who: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: 6 },
  section: { ...type.label, fontSize: 9, color: colors.goldText },
  slots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slotOpen: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.rule, alignItems: 'center', justifyContent: 'center' },
  slotText: { flex: 1, textAlign: 'right', ...type.caption, fontSize: 12, color: colors.inkMuted },
  ticketNote: { paddingHorizontal: space.lg, paddingVertical: space.md },
  ticketEnd: { height: space.sm },
  joinBanner: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, backgroundColor: colors.tint },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule, backgroundColor: colors.cream },
  // Sheets
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule },
  optionName: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  sub: { ...type.caption, color: colors.inkMuted },
  locNote: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.sm },
  link: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.fairway },
  miles: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.inkMuted, marginRight: space.sm, fontVariant: ['tabular-nums'] },
  days: { gap: space.sm },
  day: { width: 56, paddingVertical: 10, borderRadius: radius.md, backgroundColor: colors.paper, alignItems: 'center', gap: 1 },
  dayDow: { fontFamily: fonts.bodySemibold, fontSize: 10, letterSpacing: 1, color: colors.inkMuted },
  dayNum: { fontFamily: fonts.displayBold, fontSize: 22, lineHeight: 26, color: colors.ink },
  on: { backgroundColor: colors.fairway },
  onText: { color: colors.cream },
  onSub: { color: colors.onFillMuted },
  friends: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, height: 38, borderRadius: radius.pill, backgroundColor: colors.paper },
  friendName: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  teamBox: { gap: space.sm, backgroundColor: colors.creamLight, borderRadius: radius.lg, padding: space.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  teamRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  teamName: { flex: 1, fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  teamPick: { flexDirection: 'row', gap: 6 },
  teamChip: { width: 38, height: 34, borderRadius: radius.pill, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  teamChipText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
}));
