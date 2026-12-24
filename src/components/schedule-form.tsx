/**
 * Schedule a round with friends (or edit one with ?event=<id>). The invitation ticket is the form: tap a part of it
 * (course, date, tee time, tees, holes, players, game, note) and a sheet changes it. Saved as an "outing" event with one
 * event round.
 *
 * League mode: ?into=<eventId> adds a one-off round to a league's (or tournament's) schedule, and ?round=<id> edits
 * or removes one. The league's members are the players, so there's no group size, invites or note.
 *
 * Draft mode (`draft` prop): the same league ticket for a league or tournament that's still being created. Nothing is
 * saved here; the round goes back to the create screen.
 *
 * Log a Round's Schedule tab is this same screen, with its tabs under the header (`tabbed` prop).
 */
import { router, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { CourseScene } from '@/art/components';
import { Backdrop } from '@/components/backdrop';
import { FormSheet } from '@/components/form-sheet';
import { PremiumTag, usePremiumGate } from '@/components/premium';
import { defaultDraft, SideMatchEditor, type SideMatchDraft } from '@/components/side-match';

import { Icon } from '@/components/icons';
import { Animated, popIn, Tap } from '@/components/motion';
import { CourseThumb } from '@/components/round-card';
import { DatePicker, TeeTimePicker } from '@/components/date-time';
import { Avatar } from '@/components/social';
import { Button, Chips, IconButton, Loading, SearchField } from '@/components/ui';
import { defaultFormat, type EventRound } from '@/domain/competition';
import { isNineHole, playLayout } from '@/domain/layout';
import type { Player } from '@/domain/types';
import { addDaysISO, formatTeeTime, todayISO } from '@/lib/format';
import { TextBox } from '@/components/text-box';
import { useAppData, useCourse } from '@/state/app-data';
import { colors, fonts, palettes, radius, shadow, space, themed, type } from '@/theme';

import { useCourseSearch } from '@/state/course-search';
type Holes = EventRound['holes'];
type Part = 'course' | 'date' | 'time' | 'tees' | 'holes' | 'venue' | 'name' | 'who' | 'format' | 'side' | 'note';
const TITLES: Record<Part, string> = {
  course: 'Where are you playing?', date: 'Pick a day', time: 'Tee time', tees: 'Which tees?', holes: 'Holes',
  venue: 'Course or simulator?', name: 'Name this round', who: 'Who is playing?', format: 'Game', side: 'Side match', note: 'Add a note',
};
const GROUPS = [{ value: '2', label: '2' }, { value: '3', label: '3' }, { value: '4', label: '4' }, { value: '0', label: 'Any' }] as const;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const dateParts = (iso: string) => {
  const d = new Date(`${iso}T12:00:00`);
  return {
    weekday: WEEKDAY[d.getDay()],
    dow: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
    day: d.getDate(),
    month: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
    weekend: d.getDay() === 0 || d.getDay() === 6,
  };
};

/** Next Saturday (or today if it's Saturday). */
const nextSaturday = () => {
  const d = new Date(`${todayISO()}T12:00:00`);
  return addDaysISO(todayISO(), (6 - d.getDay() + 7) % 7 || 0);
};

/** A round added to an event that hasn't been created yet. No `name` means the automatic "Round N". */
export interface DraftRound {
  name?: string;
  scheduledOn: string;
  teeTime?: string;
  courseId: string;
  teeId?: string;
  teeName?: string;
  holes: EventRound['holes'];
}

export interface DraftMode {
  event: { kind: 'league' | 'tournament'; name: string; sim: boolean; players: Player[] };
  /** The round's place in the schedule. */
  number: number;
  /** The round being edited; absent when adding one. */
  round?: DraftRound;
  /** A new round starts from this one. */
  previous?: DraftRound;
  courseId?: string;
  onSave: (round: DraftRound) => void;
  onRemove?: () => void;
  onClose: () => void;
}

/** Shown inside Log a Round: its tabs, and what was already picked there. */
export interface TabbedMode {
  tabs: ReactNode;
  courseId?: string;
  sim?: boolean;
  onCourse: (courseId: string) => void;
}

export function ScheduleForm({ draft, tabbed }: { draft?: DraftMode; tabbed?: TabbedMode }) {
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const params = useLocalSearchParams<{ courseId?: string; event?: string; into?: string; round?: string; sim?: string }>();

  // League mode: add a round to a league's schedule (?into) or edit one of its rounds (?round).
  const leagueRound = !draft && params.round ? data.eventRounds.find((r) => r.id === params.round) : undefined;
  const league = draft
    ? { id: '', name: draft.event.name, kind: draft.event.kind, format: { venue: draft.event.sim ? ('sim' as const) : undefined } }
    : data.events.find((e) => e.id === (params.into ?? leagueRound?.eventId) && e.kind !== 'outing');
  const leagueRounds = league && !draft ? data.eventRounds.filter((r) => r.eventId === league.id) : [];
  // A new league round starts from the last one: same course, tee, holes and tee time, a week later (a tournament's, the next day).
  const last = draft ? draft.previous : leagueRound ? undefined : leagueRounds.reduce<EventRound | undefined>((a, r) => (!a || r.scheduledOn > a.scheduledOn ? r : a), undefined);
  const nextDay = last ? addDaysISO(last.scheduledOn, league?.kind === 'tournament' ? 1 : 7) : undefined;

  // Edit mode: start from the existing scheduled round.
  const editing = params.event ? data.events.find((e) => e.id === params.event && e.kind === 'outing') : undefined;
  const editRound = leagueRound ?? (editing ? data.eventRounds.find((r) => r.eventId === editing.id) : undefined);
  const current = draft?.round ?? editRound;
  const start = current ?? last;
  const alreadyIn = new Set(editing ? data.eventMembers.filter((m) => m.eventId === editing.id).map((m) => m.playerId) : []);

  const [courseId, setCourseId] = useState<string | undefined>(start?.courseId ?? draft?.courseId ?? (tabbed ? tabbed.courseId : params.courseId));
  const [teeId, setTeeId] = useState<string | undefined>(start?.teeId);
  const [holes, setHoles] = useState<Holes>(start?.holes ?? 'all');
  const [date, setDate] = useState(current?.scheduledOn ?? (nextDay && nextDay >= todayISO() ? nextDay : nextSaturday()));
  const [teeTime, setTeeTime] = useState<string | undefined>(start ? start.teeTime : '08:00');
  const [roundName, setRoundName] = useState(draft?.round?.name ?? leagueRound?.name ?? '');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [spots, setSpots] = useState<string>(String(editing?.format.spots ?? 4));
  // Stroke play (everyone's own round) or a team scramble (doesn't count toward stats).
  const [team, setTeam] = useState<'stroke' | 'scramble'>(editing?.format.team === 'scramble' ? 'scramble' : 'stroke');
  // A round with friends can be planned for a simulator; a league's rounds follow the league's own setting.
  const [venue, setVenue] = useState<'course' | 'sim'>(editing ? editing.format.venue ?? 'course' : (tabbed ? tabbed.sim : params.sim) ? 'sim' : 'course');
  const sim = league ? league.format.venue === 'sim' : venue === 'sim';
  const [invite, setInvite] = useState<string[]>([]);
  const [note, setNote] = useState(editing?.format.note ?? '');
  const [name, setName] = useState(editing?.name ?? '');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [part, setPart] = useState<Part | null>(null);
  const [startPick, setStartPick] = useState<number | undefined>(editing?.format.startHole);
  const [side, setSide] = useState<SideMatchDraft | null>(editing?.format.side ?? null);
  const { premium, gate } = usePremiumGate();

  const { course } = useCourse(courseId);
  const tee = course ? (teeId ?? course.tees[Math.min(1, course.tees.length - 1)]?.id) : undefined;
  const teeInfo = course?.tees.find((t) => t.id === tee);
  const matches = useCourseSearch(query).results?.slice(0, 8) ?? [];
  // An edited round that's already past can keep its own date.
  const firstDay = current && current.scheduledOn < todayISO() ? current.scheduledOn : todayISO();

  const parts = dateParts(date);
  const shortCourse = (course?.name ?? '').replace(/\s+(Golf Course|Golf Club|Country Club|Golf & Country Club|Club)\b.*$/i, '') || 'the course';
  const autoName = `${parts.weekday} at ${shortCourse}`;
  const limit = Number(spots) || 0;
  const invitedPlayers = data.friends.filter((f) => invite.includes(f.id));
  const leaguePlayers = draft ? draft.event.players : league
    ? data.eventMembers.filter((m) => m.eventId === league.id && m.status === 'joined').map((m) => data.playerById(m.playerId)).filter((x): x is Player => !!x)
    : [];
  const groupPlayers: Player[] = league ? leaguePlayers : [data.me, ...data.friends.filter((f) => alreadyIn.has(f.id)), ...invitedPlayers];
  const autoRoundName = `Round ${draft?.number ?? leagueRound?.seq ?? leagueRounds.length + 1}`;
  const changing = !!(editing || leagueRound || draft?.round);
  const finalHoles: Holes = course && isNineHole(course) && holes === 'back' ? 'front' : holes;
  const over = limit > 0 && groupPlayers.length > limit;

  // The holes in play, in card order; a round can tee off on any of them (rounds with friends only).
  const cardHoles = course ? playLayout(course).holes.map((h) => h.number) : [];
  const inPlay = finalHoles === 'all' ? cardHoles : finalHoles === 'front' ? cardHoles.slice(0, 9) : cardHoles.slice(9, 18);
  const startHole = startPick !== undefined && inPlay.includes(startPick) ? startPick : inPlay[0];
  const lateStart = startHole !== undefined && startHole !== inPlay[0];
  // A 2v2 side match needs a foursome playing their own balls.
  const fourBall = !league && groupPlayers.length === 4 && (sim || team === 'stroke');
  const sideIds = fourBall ? (groupPlayers.map((p) => p.id) as [string, string, string, string]) : null;
  const sideDraft = side && sideIds && side.teams.flat().every((id) => sideIds.includes(id)) ? side : side && sideIds ? defaultDraft(sideIds) : null;
  const firstName = (id: string) => (id === data.me.id ? 'You' : data.playerById(id)?.name.split(' ')[0] ?? 'Player');

  const close = draft?.onClose ?? (() => router.back());

  const save = async () => {
    if (!courseId || busy) return;
    if (draft) return draft.onSave({ name: roundName.trim() || undefined, scheduledOn: date, teeTime, courseId, teeId: tee, teeName: teeInfo?.name, holes: finalHoles });
    setBusy(true);
    setError(null);
    const format = { ...defaultFormat('outing'), spots: limit || undefined, note: note.trim() || undefined, team: !sim && team === 'scramble' ? ('scramble' as const) : undefined, venue: sim ? ('sim' as const) : undefined, startHole: lateStart ? startHole : undefined, side: sideDraft ?? undefined };
    try {
      if (league) {
        const round = { name: roundName.trim() || autoRoundName, scheduledOn: date, teeTime, courseId, teeId: tee, holes: finalHoles };
        if (leagueRound) await data.updateEventRound(leagueRound.id, round);
        else await data.addEventRound(league.id, round);
        if (router.canGoBack()) router.back();
        else router.replace(leagueRound ? `/event/${league.id}/round/${leagueRound.id}` : `/event/${league.id}`);
      } else if (editing && editRound) {
        await data.updateEvent(editing.id, { name: name.trim() || autoName, format: { ...editing.format, ...format } });
        await data.updateEventRound(editRound.id, { scheduledOn: date, teeTime, courseId, teeId: tee, holes: course && isNineHole(course) && holes === 'back' ? 'front' : holes });
        if (invite.length) await data.inviteToEvent(editing.id, invite);
        if (router.canGoBack()) router.back();
        else router.replace(`/event/${editing.id}`);
      } else {
        const id = await data.createEvent({
          kind: 'outing',
          name: name.trim() || autoName,
          format,
          inviteIds: invite,
          rounds: [{ name: 'Round', courseId, teeId: tee, scheduledOn: date, teeTime, holes: course && isNineHole(course) && holes === 'back' ? 'front' : holes }],
        });
        router.replace(`/event/${id}`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the round.');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!league || !leagueRound || busy) return;
    if (!confirmRemove) return setConfirmRemove(true);
    setBusy(true);
    try {
      await data.deleteEventRound(leagueRound.id);
      router.dismissTo(`/event/${league.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove the round.');
      setBusy(false);
    }
  };

  const holesText = !course ? '18' : isNineHole(course) ? (holes === 'all' ? '18' : '9') : holes === 'all' ? '18' : holes === 'front' ? 'Front 9' : 'Back 9';
  const holesSub = !course ? undefined : league ? (isNineHole(course) && holes === 'all' ? 'twice around' : undefined) : `from hole ${startHole}`;
  const spotsLeft = Math.max(0, limit - groupPlayers.length);
  const who = league
    ? `${groupPlayers.length} in the ${league.kind}`
    : over ? `${groupPlayers.length} invited` : limit ? (spotsLeft ? `${spotsLeft} ${spotsLeft === 1 ? 'spot' : 'spots'} open` : 'Full group') : `${groupPlayers.length} invited`;
  const title = league ? roundName.trim() || autoRoundName : name.trim() || (course ? autoName : 'New round');
  const open = (p: Part) => setPart(p);

  return (
    <View style={styles.root}>
      <Backdrop />
      <View style={[styles.header, { paddingTop: insets.top || space.lg }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{draft ? `${draft.round ? 'Edit' : 'Add'} round ${draft.number}` : editing || leagueRound ? 'Edit round' : 'Schedule a round'}</Text>
          <View style={styles.hint}>
            <Text style={styles.help}>Tap anything with a</Text>
            <Icon name="pencil" size={12} color={colors.goldText} />
            <Text style={styles.help}>to change it.</Text>
          </View>
        </View>
        <IconButton name="x" label="Close" onPress={close} />
      </View>
      {tabbed ? <View style={styles.tabs}>{tabbed.tabs}</View> : null}

      <ScrollView contentContainerStyle={styles.content}>
        <Animated.View entering={popIn(0, { from: 0.97, duration: 260 })} style={styles.ticket}>
          <View style={styles.ticketClip}>
            {courseId ? (
              <View style={styles.art}>
                <Tap onPress={() => open('course')} scaleTo={0.99} accessibilityRole="button" accessibilityLabel={`Course: ${course?.name ?? 'loading'}. Change`} style={styles.fill}>
                  {course ? <CourseScene course={course} style={styles.fill} /> : <Loading />}
                  <Scrim />
                  <View style={styles.artText}>
                    <Text style={styles.courseName} numberOfLines={1}>{course?.name ?? ''}</Text>
                    <Text style={styles.courseSub}>{course ? `${course.city}, ${course.state} · tap to change` : ''}</Text>
                  </View>
                </Tap>
              </View>
            ) : (
              <Tap onPress={() => open('course')} haptic="press" scaleTo={0.99} accessibilityRole="button" style={[styles.art, styles.pick]}>
                <Text style={styles.pickText}>＋ Pick a course</Text>
                <Text style={styles.help}>Start here</Text>
              </Tap>
            )}

            <Tap onPress={() => open('name')} haptic="select" scaleTo={0.99} accessibilityRole="button" accessibilityLabel={`Name: ${title}. Change`} style={styles.kickRow}>
              <Text style={styles.kicker} numberOfLines={1}>{league ? `${league.name} · ${title}` : title}</Text>
              <Icon name="pencil" size={13} color={colors.goldText} />
            </Tap>
            <Rule />
            <View style={styles.fields}>
              <Field label="Tee time" value={teeTime ? formatTeeTime(teeTime) : 'TBD'} onPress={() => open('time')} />
              <Field label="Tees" value={teeInfo?.name ?? '—'} onPress={() => open('tees')} disabled={!course} />
            </View>
            <Rule />
            <View style={styles.fields}>
              <Field label="Holes" value={holesText} sub={lateStart && !league ? undefined : holesSub} flag={lateStart && !league ? `Start on hole ${startHole}` : undefined} onPress={() => open('holes')} disabled={!course} />
              <Field label="Playing" value={sim ? 'Simulator' : 'Course'} onPress={() => open('venue')} disabled={!!league} />
            </View>

            <Tear />

            <Tap onPress={() => open('who')} haptic="select" scaleTo={0.99} disabled={!!league} accessibilityRole="button" accessibilityLabel={`Players: ${who}`} style={styles.who}>
              <Text style={styles.section}>Who is playing</Text>
              <View style={styles.slots}>
                {groupPlayers.slice(0, 5).map((p) => <Avatar key={p.id} player={p} size={34} />)}
                {league ? null : Array.from({ length: Math.min(spotsLeft, 3) }, (_, i) => (
                  <View key={i} style={styles.slotOpen}><Icon name="plus" size={12} color={colors.inkMuted} /></View>
                ))}
                <Text style={styles.slotText} numberOfLines={1}>{who}</Text>
              </View>
            </Tap>

            {league ? (
              <Text style={[styles.help, styles.leagueNote]}>
                {draft ? `Everyone in ${league.name} sees it once you create the ${league.kind}.` : `Everyone in ${league.name} gets a notification, and it counts toward the standings.`}
              </Text>
            ) : (
              <>
                <Rule />
                <Row label="Game" value={!sim && team === 'scramble' ? 'Scramble' : 'Stroke play'} sub={!sim && team === 'scramble' ? 'One team score' : 'Everyone plays their own ball'} onPress={() => open('format')} />
                {fourBall ? <Rule /> : null}
                {fourBall ? (
                  <Row
                    label="Side match"
                    premium={!premium}
                    value={sideDraft ? '2v2 best ball' : 'None'}
                    sub={sideDraft ? sideDraft.teams.map((t) => t.map(firstName).join(' & ')).join(' v ') : 'Add match play for your foursome'}
                    onPress={() => gate('side-match', () => open('side'))}
                  />
                ) : null}
                <Rule />
                <Tap onPress={() => open('note')} haptic="select" scaleTo={0.99} accessibilityRole="button" accessibilityLabel={note.trim() ? `Note: ${note.trim()}. Change` : 'Add a note'} style={styles.noteRow}>
                  <Text style={styles.noteText} numberOfLines={2}>{note.trim() ? `“${note.trim()}”` : '＋ Add a note'}</Text>
                </Tap>
              </>
            )}
          </View>
          {/* Sits over the painting, beside the course button (never a button inside a button). */}
          <Tap onPress={() => open('date')} haptic="select" scaleTo={0.94} accessibilityRole="button" accessibilityLabel={`Date: ${parts.weekday} ${parts.month} ${parts.day}. Change`} style={styles.badge}>
            <Text style={styles.badgeSmall}>{parts.dow}</Text>
            <Text style={styles.badgeDay}>{parts.day}</Text>
            <Text style={styles.badgeSmall}>{parts.month}</Text>
          </Tap>
        </Animated.View>
        {draft?.onRemove ? <Button variant="secondary" haptic="warning" label="Remove this round" onPress={draft.onRemove} /> : null}
        {leagueRound ? (
          <Button variant="secondary" haptic="warning" label={confirmRemove ? 'Tap again to remove this round' : 'Remove from schedule'} onPress={remove} disabled={busy} />
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Button
          label={busy ? 'Saving…' : !courseId ? 'Pick a course to continue' : changing ? 'Save changes' : league ? `Add to ${league.kind}` : invite.length ? `Send ${invite.length} ${invite.length === 1 ? 'invite' : 'invites'}` : 'Schedule round'}
          icon={changing || !courseId ? undefined : 'calendar'}
          onPress={save}
          disabled={!courseId || busy}
        />
      </View>

      <FormSheet visible={part !== null} title={part ? TITLES[part] : ''} onClose={() => setPart(null)}>
        {part === 'course' ? (
          <>
            <SearchField value={query} onChange={setQuery} placeholder="Search courses or towns" />
            {(query ? matches : data.wishlist.slice(0, 6).map((id) => data.courseSummary(id)).filter((x) => !!x)).map((x) => (
              <Tap key={x.id} onPress={() => { setCourseId(x.id); tabbed?.onCourse(x.id); setTeeId(undefined); setQuery(''); setPart(null); }} haptic="select" scaleTo={0.985} accessibilityRole="button" style={styles.option}>
                <CourseThumb course={x} style={styles.optionThumb} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.optionName} numberOfLines={1}>{x.name}</Text>
                  <Text style={styles.help}>{x.city}, {x.state}</Text>
                </View>
              </Tap>
            ))}
            {!query && !data.wishlist.length ? <Text style={styles.help}>Type a course or town name.</Text> : null}
          </>
        ) : null}
        {part === 'date' ? <DatePicker value={date} onChange={(d) => { setDate(d); setPart(null); }} min={firstDay} /> : null}
        {part === 'time' ? <TeeTimePicker value={teeTime} onChange={setTeeTime} /> : null}
        {part === 'tees' && course ? course.tees.map((t) => (
          <Choice key={t.id} label={t.name} note={`${t.totalYards.toLocaleString('en-US')} yds`} on={t.id === tee} onPress={() => { setTeeId(t.id); setPart(null); }} />
        )) : null}
        {part === 'holes' && course ? (
          <>
            <Chips value={isNineHole(course) && holes === 'back' ? 'front' : holes} onChange={(h) => { setHoles(h); setStartPick(undefined); }} options={isNineHole(course)
              ? [{ value: 'front' as const, label: '9 holes' }, { value: 'all' as const, label: '18 · twice around' }]
              : [{ value: 'all' as const, label: '18 holes' }, { value: 'front' as const, label: 'Front 9' }, { value: 'back' as const, label: 'Back 9' }]} />
            {league ? null : (
              <>
                <Text style={styles.section}>Starting hole</Text>
                <View style={styles.holeGrid}>
                  {inPlay.map((n) => (
                    <Tap key={n} onPress={() => setStartPick(n)} haptic="select" scaleTo={0.92} accessibilityRole="button" accessibilityLabel={`Start on hole ${n}`} accessibilityState={{ selected: n === startHole }} style={[styles.hole, n === startHole && styles.on]}>
                      <Text style={[styles.holeText, n === startHole && styles.onText]}>{n}</Text>
                    </Tap>
                  ))}
                </View>
              </>
            )}
          </>
        ) : null}
        {part === 'venue' ? (
          <>
            <Choice label="On the course" on={!sim} onPress={() => { setVenue('course'); setPart(null); }} />
            <Choice label="Simulator" note="Sim stats only" on={sim} onPress={() => { setVenue('sim'); setPart(null); }} />
            <Text style={styles.help}>A sim round counts toward sim stats and sim badges only, never your handicap, course visits or collectibles.</Text>
          </>
        ) : null}
        {part === 'name' ? (
          <TextBox label="Round name" value={league ? roundName : name} onChangeText={league ? setRoundName : setName} placeholder={league ? autoRoundName : autoName} maxLength={league ? 40 : 60} />
        ) : null}
        {part === 'who' ? (
          <>
            <View style={styles.sizeRow}>
              <Text style={styles.sizeLabel}>Group size</Text>
              <View style={{ flex: 1 }}>
                <Chips value={spots} onChange={setSpots} options={GROUPS.map((g) => ({ value: g.value, label: g.label }))} />
              </View>
            </View>
            <View style={styles.wrap}>
              {data.friends.map((f) => {
                const on = invite.includes(f.id);
                const already = alreadyIn.has(f.id);
                return (
                  <Tap
                    key={f.id}
                    disabled={already}
                    onPress={() => setInvite((w) => (on ? w.filter((x) => x !== f.id) : [...w, f.id]))}
                    haptic="select"
                    scaleTo={0.94}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on || already }}
                    style={[styles.friend, (on || already) && styles.on, already && { opacity: 0.6 }]}>
                    <Avatar player={f} size={28} />
                    <Text style={[styles.friendName, (on || already) && styles.onText]}>{f.name.split(' ')[0]}</Text>
                    {on || already ? <Icon name="check" size={14} color={colors.cream} strokeWidth={2.4} /> : null}
                  </Tap>
                );
              })}
            </View>
            {over ? <Text style={styles.warn}>That’s more than {limit} players. Everyone can still accept; the first {limit} to say yes are in.</Text> : null}
            <Text style={styles.help}>Friends get a notification. You’ll also get a join code to share with anyone else.</Text>
          </>
        ) : null}
        {part === 'format' ? (
          <>
            <Choice label="Stroke play" note="Own scores" on={sim || team === 'stroke'} onPress={() => { setTeam('stroke'); setPart(null); }} />
            {sim ? <Text style={styles.help}>Sim rounds are stroke play.</Text> : (
              <Choice label="Scramble" note="One team score" on={team === 'scramble'} onPress={() => { setTeam('scramble'); setPart(null); }} />
            )}
            {!sim && team === 'scramble' ? <Text style={styles.help}>A team scramble shows in everyone’s feed but doesn’t count toward handicap, stats, collectibles or badges.</Text> : null}
          </>
        ) : null}
        {part === 'side' && sideIds ? (
          <>
            <Choice label="None" on={!sideDraft} onPress={() => setSide(null)} />
            <Choice label="2v2 best ball" note="Match or stroke play" on={!!sideDraft} onPress={() => setSide((v) => v ?? defaultDraft(sideIds))} />
            {sideDraft ? <SideMatchEditor players={groupPlayers} meId={data.me.id} value={sideDraft} onChange={setSide} /> : <Text style={styles.help}>More formats are coming.</Text>}
            <Text style={styles.help}>It starts when all four have accepted and you tee off.</Text>
          </>
        ) : null}
        {part === 'note' ? (
          <TextBox label="Note" value={note} onChangeText={setNote} placeholder="Carts, where to meet, the stakes…" multiline maxLength={140} />
        ) : null}
      </FormSheet>
    </View>
  );
}

/** Darkens the foot of the painting so the course name reads. */
export function Scrim() {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
      <Defs>
        <LinearGradient id="ticketScrim" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.35" stopColor={palettes.light.fairwayDeep} stopOpacity="0" />
          <Stop offset="1" stopColor={palettes.light.fairwayDeep} stopOpacity="0.88" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#ticketScrim)" />
    </Svg>
  );
}

/** The ticket's punch line: a dashed tear with a notch at each side. */
export function Tear() {
  return (
    <View style={styles.tear}>
      <View style={styles.dashes} />
      <View style={[styles.notch, { left: -9 }]} />
      <View style={[styles.notch, { right: -9 }]} />
    </View>
  );
}

/** A short divider, held in from the edges so it never competes with the ticket's punch line. */
export function Rule() {
  return <View style={styles.rule} />;
}

export function Field({ label, value, sub, flag, onPress, disabled }: { label: string; value: string; sub?: string; flag?: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Tap onPress={onPress} disabled={disabled} haptic="select" scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`${label}: ${value}${flag ? `, ${flag}` : ''}`} style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>{value}</Text>
      {flag ? <Text style={styles.flag}>⚑ {flag}</Text> : sub ? <Text style={styles.sub}>{sub}</Text> : null}
      {disabled ? null : <View style={styles.pencil}><Icon name="pencil" size={13} color={colors.goldText} /></View>}
    </Tap>
  );
}

export function Row({ label, value, sub, premium, onPress }: { label: string; value: string; sub: string; premium?: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} haptic="select" scaleTo={0.99} accessibilityRole="button" accessibilityLabel={`${label}: ${value}${premium ? ', Premium' : ''}`} style={styles.row}>
      <View style={{ flex: 1 }}>
        <View style={styles.rowLabel}>
          <Text style={styles.label}>{label}</Text>
          {premium ? <PremiumTag /> : null}
        </View>
        <Text style={styles.value} numberOfLines={1}>{value}</Text>
        <Text style={styles.sub} numberOfLines={1}>{sub}</Text>
      </View>
      <Icon name="chevron-right" size={16} color={colors.goldText} />
    </Tap>
  );
}

export function Choice({ label, note, on, onPress }: { label: string; note?: string; on: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} haptic="select" scaleTo={0.98} accessibilityRole="button" accessibilityState={{ selected: on }} style={[styles.choice, on && styles.on]}>
      <Text style={[styles.choiceText, on && styles.onText]}>{label}</Text>
      {note ? <Text style={[styles.help, on && styles.onSub]}>{note}</Text> : null}
    </Tap>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.sm },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.fairway },
  hint: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabs: { paddingHorizontal: space.lg, paddingBottom: space.sm },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg, gap: space.md },
  help: { ...type.caption, fontSize: 12, color: colors.inkMuted },
  warn: { ...type.caption, fontSize: 12, color: colors.ink },
  error: { ...type.body, fontSize: 14, color: colors.danger },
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
  kickRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: space.sm },
  kicker: { ...type.label, color: colors.goldText, flexShrink: 1 },
  fields: { flexDirection: 'row', flexWrap: 'wrap' },
  field: { width: '50%', minHeight: 62, paddingHorizontal: space.lg, paddingVertical: 6 },
  rule: { height: StyleSheet.hairlineWidth, marginHorizontal: space.lg, backgroundColor: colors.rule },
  pencil: { position: 'absolute', top: space.sm, right: space.md },
  label: { ...type.label, fontSize: 9, color: colors.inkMuted },
  value: { fontFamily: fonts.displayBold, fontSize: 18, color: colors.fairway, fontVariant: ['lining-nums'] },
  sub: { ...type.caption, fontSize: 11, color: colors.inkMuted },
  flag: { alignSelf: 'flex-start', fontFamily: fonts.bodySemibold, fontSize: 11, color: colors.ink, backgroundColor: colors.goldSoft, borderRadius: radius.pill, overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 1 },
  tear: { height: 14, justifyContent: 'center' },
  dashes: { borderTopWidth: 2, borderStyle: 'dashed', borderColor: colors.rule },
  notch: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: colors.cream, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule },
  who: { paddingHorizontal: space.lg, paddingBottom: space.sm, gap: 6 },
  section: { ...type.label, fontSize: 9, color: colors.goldText },
  slots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  slotOpen: { width: 34, height: 34, borderRadius: 17, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.rule, alignItems: 'center', justifyContent: 'center' },
  slotText: { flex: 1, textAlign: 'right', ...type.caption, fontSize: 12, color: colors.inkMuted },
  leagueNote: { paddingHorizontal: space.lg, paddingVertical: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingVertical: 6 },
  rowLabel: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  noteRow: { paddingHorizontal: space.lg, paddingVertical: space.md },
  noteText: { fontFamily: fonts.displayItalic, fontSize: 14, color: colors.inkMuted },
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule, backgroundColor: colors.cream },
  // Sheets
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 8 },
  optionThumb: { width: 56, height: 40 },
  optionName: { fontFamily: fonts.display, fontSize: 16, color: colors.ink },
  choice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.md, backgroundColor: colors.paper },
  choiceText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  holeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hole: { width: '14.6%' as never, minHeight: 40, borderRadius: radius.md, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  holeText: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  on: { backgroundColor: colors.fairway },
  onText: { color: colors.cream },
  onSub: { color: colors.onFillMuted },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, height: 38, borderRadius: radius.pill, backgroundColor: colors.paper },
  friendName: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  sizeRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sizeLabel: { fontFamily: fonts.bodySemibold, fontSize: 14, color: colors.ink },
}));
