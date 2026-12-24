import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons';
import { EventCard } from '@/components/event-card';
import { FormSheet } from '@/components/form-sheet';
import { OutingView } from '@/components/outing-view';
import { PointsEditor, pointsSummary } from '@/components/points-editor';
import { Tap } from '@/components/motion';
import { Avatar } from '@/components/social';
import { DatePicker } from '@/components/date-time';
import { ActionSheet, Button, Card, Chips, Empty, Group, IconButton, SectionHeader, SheetScreen } from '@/components/ui';
import { KIND_LABEL, normalizePoints, pointsTable, positionLabel, seasonOver, usesPoints } from '@/domain/competition';
import { addDaysISO, formatDay, formatTeeTime, todayISO } from '@/lib/format';
import { shortCourseName } from '@/lib/names';
import { useAppData } from '@/state/app-data';
import { myEventRound, useEvent, type EventRoundView, type EventView } from '@/state/events';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';

type Tab = 'standings' | 'schedule' | 'players';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const data = useAppData();
  const view = useEvent(id);
  const [picked, setTab] = useState<Tab | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);

  // A brand-new league has nothing to stand on yet: open on its (empty) schedule. Decided once, so adding the
  // first round doesn't switch tabs under you.
  if (view && picked === null) setTab(view.rounds.length ? 'standings' : 'schedule');
  const tab: Tab = picked ?? 'standings';

  if (!view) return <SheetScreen title="Event" back><Empty title="Event not found" body="It may have been deleted, or you left it." /></SheetScreen>;
  if (view.event.kind === 'outing') return <OutingView view={view} />;
  const { event } = view;

  const act = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  };

  const hasStandingsTab = event.kind !== 'outing';
  const current: Tab = hasStandingsTab ? tab : tab === 'standings' ? 'players' : tab;
  const share = () => Share.share({ message: `Join "${event.name}" on Greens Keeper with code ${event.joinCode}` }).catch(() => {});

  const joined = view.myMembership?.status === 'joined';
  const leaveScreen = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/events');
  };

  return (
    <SheetScreen
      title={KIND_LABEL[event.kind]}
      back
      right={(
        <>
          <IconButton name="share" label="Share join code" onPress={share} />
          {view.isOrganizer || joined ? <IconButton name="settings" label={`${KIND_LABEL[event.kind]} settings`} onPress={() => setSettings(true)} /> : null}
        </>
      )}>
      <EventCard eventId={event.id} header />
      <SeasonOver view={view} />

      {view.myMembership?.status === 'invited' ? (
        <Card style={styles.invite}>
          <Text style={styles.inviteText}>You’re invited. Join to see standings and log rounds for it.</Text>
          <View style={styles.inviteActions}>
            <Button variant="secondary" label="Decline" onPress={() => act('no', () => data.respondToEvent(event.id, false))} style={{ flex: 1 }} />
            <Button label={busy === 'yes' ? 'Joining…' : 'Join'} onPress={() => act('yes', () => data.respondToEvent(event.id, true))} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Chips
        value={current}
        onChange={setTab}
        options={[...(hasStandingsTab ? [{ value: 'standings' as Tab, label: 'Standings' }] : []), { value: 'schedule', label: 'Schedule' }, { value: 'players', label: event.kind === 'outing' ? 'Who’s in' : 'Players' }]}
      />

      {current === 'standings' ? <Standings view={view} /> : null}
      {current === 'schedule' ? <Schedule view={view} /> : null}
      {current === 'players' ? <Players view={view} busy={busy} act={act} /> : null}

      {settings ? (
        <Settings
          view={view}
          onClose={() => setSettings(false)}
          onLeave={() => { setSettings(false); setConfirmLeave(true); }}
          onDelete={async () => {
            setSettings(false);
            let gone = false;
            await act('delete', async () => { await data.deleteEvent(event.id); gone = true; });
            if (gone) leaveScreen();
          }}
        />
      ) : null}
      <ActionSheet
        visible={confirmLeave}
        title={`Leave ${event.name}?`}
        body="You’ll drop out of its standings. To come back you’ll need the join code."
        onClose={() => setConfirmLeave(false)}
        actions={[{
          label: 'Leave event',
          icon: 'x',
          destructive: true,
          onPress: async () => {
            let left = false;
            await act('leave', async () => { await data.leaveEvent(event.id); left = true; });
            setConfirmLeave(false);
            if (left) leaveScreen();
          },
        }]}
      />
    </SheetScreen>
  );
}

function PlayerCell({ id, sub }: { id: string; sub?: string }) {
  const data = useAppData();
  const p = data.playerById(id);
  return (
    <View style={styles.playerCell}>
      {p ? <Avatar player={p} size={32} /> : null}
      <View style={{ flex: 1 }}>
        <Text style={styles.playerName} numberOfLines={1}>{p?.isMe ? 'You' : p?.name ?? 'Player'}</Text>
        {sub ? <Text style={styles.help}>{sub}</Text> : null}
      </View>
    </View>
  );
}

const count = (n: number, word: string) => `${n} ${n === 1 ? word : `${word}s`}`;

function Standings({ view }: { view: EventView }) {
  const data = useAppData();
  const f = view.event.format;
  const played = view.rounds.filter((r) => r.results.some((x) => x.complete) || r.matches.some((m) => m.finished)).length;
  const empty = <Empty title="No results yet" body="Standings fill in as players log rounds for each event round." />;

  let rows: StandingRow[] = [];
  if (view.season) {
    const lead = view.season[0]?.points ?? 0;
    rows = view.season.every((r) => r.rounds === 0) ? [] : view.season.map((r) => ({
      id: r.playerId, pos: positionLabel(r), sub: `${count(r.rounds, 'round')} · ${count(r.wins, 'win')}`,
      value: String(r.points), note: r.points === lead ? 'leader' : `−${Math.round((lead - r.points) * 100) / 100}`,
    }));
  } else if (view.leaderboard) {
    const first = view.leaderboard[0];
    rows = view.leaderboard.map((r) => {
      // A gap only means something between players who've posted the same number of rounds.
      const gap = first && r.rounds === first.rounds ? Math.abs(r.value - first.value) : null;
      return {
        id: r.playerId, pos: positionLabel(r), sub: count(r.rounds, 'round'), value: String(r.value),
        note: gap === null ? undefined : gap === 0 ? 'leader' : `${f.scoring === 'stableford' ? '−' : '+'}${gap}`,
      };
    });
  } else if (view.matchTable) {
    rows = view.matchTable.every((r) => r.played === 0) ? [] : view.matchTable.map((r) => ({
      id: r.playerId, pos: String(r.position), sub: `${r.won}-${r.lost}-${r.halved} W-L-H`, value: String(r.points), note: 'pts',
    }));
  }

  const meta = [
    view.rounds.length ? `After ${played} of ${count(view.rounds.length, 'round')}` : 'No rounds scheduled yet',
    view.event.kind === 'league' && f.seasonEndsOn && !seasonOver(view.event, todayISO()) ? `season ends ${formatDay(f.seasonEndsOn)}` : null,
    usesPoints(view.event.kind, f) ? `points ${pointsSummary(pointsTable(f))}` : null,
    view.noHandicap.length ? `no handicap yet for ${view.noHandicap.map((p) => p.name.split(' ')[0]).join(', ')} (counted as scratch)` : null,
  ].filter(Boolean).join(' · ');

  return (
    <View style={styles.section}>
      {rows.length ? (
        <Group>
          {rows.map((r) => (
            <Tap key={r.id} onPress={() => router.push(r.id === data.me.id ? '/profile' : `/player/${r.id}`)} scaleTo={0.99} accessibilityRole="button" style={[styles.tableRow, r.id === data.me.id && styles.mine]}>
              <Text style={styles.pos}>{r.pos}</Text>
              <PlayerCell id={r.id} sub={r.sub} />
              <View style={styles.score}>
                <Text style={styles.value}>{r.value}</Text>
                {r.note ? <Text style={styles.help}>{r.note}</Text> : null}
              </View>
            </Tap>
          ))}
        </Group>
      ) : empty}
      <Text style={styles.meta}>{meta}</Text>
    </View>
  );
}

interface StandingRow { id: string; pos: string; sub: string; value: string; note?: string }

/** Once a league's season has ended: who won. */
function SeasonOver({ view }: { view: EventView }) {
  const data = useAppData();
  const { event } = view;
  if (event.kind !== 'league' || !seasonOver(event, todayISO())) return null;
  const top = (view.season ?? view.matchTable ?? []).filter((r) => r.position === 1);
  const nameOf = (id: string) => (id === data.me.id ? 'You' : data.playerById(id)?.name ?? 'Player');
  const winner = top.length === 1
    ? `${nameOf(top[0].playerId)} ${top[0].playerId === data.me.id ? 'win' : 'wins'} with ${top[0].points} points.`
    : top.length > 1 ? `${top.map((r) => nameOf(r.playerId).split(' ')[0]).join(' & ')} share the title on ${top[0].points} points.` : '';
  return (
    <Card style={styles.seasonCard}>
      <Text style={styles.seasonTitle}>Season over</Text>
      <Text style={styles.help}>Ended {formatDay(event.format.seasonEndsOn!)}. {winner}</Text>
    </Card>
  );
}

/** Behind the gear: the organizer's season, points and delete; a player's way out. */
function Settings({ view, onClose, onLeave, onDelete }: { view: EventView; onClose: () => void; onLeave: () => void; onDelete: () => void }) {
  const data = useAppData();
  const { event } = view;
  const f = event.format;
  const today = todayISO();
  const over = seasonOver(event, today);
  const kind = event.kind === 'league' ? 'league' : 'tournament';
  const [page, setPage] = useState<'menu' | 'season' | 'points'>('menu');
  const [date, setDate] = useState(f.seasonEndsOn ?? addDaysISO(today, 30));
  const [points, setPoints] = useState<number[]>(() => [...pointsTable(f)]);
  const [confirm, setConfirm] = useState<'end' | 'delete' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (format: typeof f) => {
    setBusy(true);
    setError(null);
    try {
      await data.updateEvent(event.id, { format });
      setPage('menu');
      setConfirm(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  };
  const saveSeason = (seasonEndsOn: string | undefined) => {
    const { seasonEndsOn: _previous, ...rest } = f;
    return save(seasonEndsOn ? { ...rest, seasonEndsOn } : rest);
  };

  const title = page === 'season' ? 'Season end date' : page === 'points' ? 'Points by place' : `${KIND_LABEL[event.kind]} settings`;
  return (
    <FormSheet visible title={title} onClose={onClose}>
      {page === 'menu' ? (
        <View style={styles.menu}>
          {view.isOrganizer && event.kind === 'league' ? (
            <>
              <Option label={over ? 'Reopen season' : 'Season end date'} note={over ? 'Ended' : f.seasonEndsOn ? formatDay(f.seasonEndsOn) : 'No end date'} onPress={() => (over ? saveSeason(undefined) : setPage('season'))} disabled={busy} />
              {over ? null : (
                <Option label={confirm === 'end' ? 'Tap again to end the season' : 'End season now'} note={confirm === 'end' ? 'Standings become final' : undefined} haptic="warning" disabled={busy} onPress={() => (confirm === 'end' ? saveSeason(today) : setConfirm('end'))} />
              )}
            </>
          ) : null}
          {view.isOrganizer && usesPoints(event.kind, f) ? <Option label="Points by place" note={pointsSummary(pointsTable(f))} onPress={() => setPage('points')} /> : null}
          {view.isOrganizer ? (
            <Option danger haptic="warning" label={confirm === 'delete' ? `Tap again to delete for everyone` : `Delete ${kind}`} onPress={() => (confirm === 'delete' ? onDelete() : setConfirm('delete'))} disabled={busy} />
          ) : <Option danger haptic="warning" label={`Leave ${kind}`} onPress={onLeave} />}
        </View>
      ) : page === 'season' ? (
        <>
          <DatePicker value={date} onChange={setDate} />
          <Button label={busy ? 'Saving…' : `End on ${formatDay(date)}`} onPress={() => saveSeason(date)} disabled={busy} />
          {f.seasonEndsOn ? <Button variant="secondary" label="No end date" onPress={() => saveSeason(undefined)} disabled={busy} /> : null}
          <Button variant="secondary" label="Back" onPress={() => setPage('menu')} disabled={busy} />
        </>
      ) : (
        <>
          <PointsEditor value={points} onChange={setPoints} />
          {view.rounds.some((r) => r.results.length) ? <Text style={styles.help}>Standings recalculate for rounds already played.</Text> : null}
          <Button label={busy ? 'Saving…' : 'Save points'} onPress={() => save({ ...f, seasonPoints: normalizePoints(points) })} disabled={busy} />
          <Button variant="secondary" label="Back" onPress={() => setPage('menu')} disabled={busy} />
        </>
      )}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </FormSheet>
  );
}

function Option({ label, note, onPress, danger, disabled, haptic = 'select' }: { label: string; note?: string; onPress: () => void; danger?: boolean; disabled?: boolean; haptic?: 'select' | 'warning' }) {
  return (
    <Tap onPress={onPress} disabled={disabled} haptic={haptic} scaleTo={0.98} accessibilityRole="button" style={[styles.option, danger && styles.optionDanger]}>
      <Text style={[styles.optionText, danger && { color: colors.danger }]}>{label}</Text>
      {note ? <Text style={styles.help}>{note}</Text> : null}
    </Tap>
  );
}

function Schedule({ view }: { view: EventView }) {
  const add = view.isOrganizer ? () => router.push(`/schedule?into=${view.event.id}`) : null;
  if (!view.rounds.length) {
    return (
      <View style={styles.section}>
        <Empty
          title="No rounds yet"
          body={view.isOrganizer ? 'Schedule a round whenever the group has a date. Each one counts toward the standings.' : 'The organizer hasn’t scheduled a round yet. You’ll get a notification when they do.'}
        />
        {add ? <Button label="Schedule a round" icon="calendar" onPress={add} /> : null}
      </View>
    );
  }
  // Coming up soonest first, then what's been played (latest first).
  const coming = view.rounds.filter((r) => r.status !== 'past');
  const played = view.rounds.filter((r) => r.status === 'past').reverse();
  return (
    <View style={styles.section}>
      {coming.length ? <Text style={styles.listLabel}>COMING UP</Text> : null}
      {coming.length || add ? (
        <Group>
          {coming.map((r) => <RoundRow key={r.round.id} view={view} r={r} />)}
          {add ? (
            <Tap key="add" onPress={add} haptic="press" scaleTo={0.98} accessibilityRole="button" style={styles.addRow}>
              <Text style={styles.addText}>＋ Schedule a round</Text>
            </Tap>
          ) : null}
        </Group>
      ) : null}
      {played.length ? <Text style={styles.listLabel}>PLAYED</Text> : null}
      {played.length ? <Group>{played.map((r) => <RoundRow key={r.round.id} view={view} r={r} />)}</Group> : null}
    </View>
  );
}

/** One week in the list: date, course, and either the tee time or how it went. */
function RoundRow({ view, r }: { view: EventView; r: EventRoundView }) {
  const data = useAppData();
  const [, month, day] = formatDay(r.round.scheduledOn).replace(',', '').split(' ');
  const past = r.status === 'past';
  const winners = r.board.filter((x) => x.position === 1).map((x) => (x.playerId === data.me.id ? 'You' : data.playerById(x.playerId)?.name.split(' ')[0] ?? 'Player'));
  const posted = [...r.linked.values()].filter((x) => x.status === 'complete').length;
  const missing = past && view.myMembership?.status === 'joined' && !myEventRound(data, r.round.id);
  const result = winners.length ? `${winners.join(' & ')} won` : posted ? `${posted} posted` : 'No scores';
  const sub = past
    ? missing ? `${result} · log yours` : result
    : `${r.status === 'today' ? 'Today · ' : ''}${r.round.teeTime ? formatTeeTime(r.round.teeTime) : 'Tee time TBD'}`;
  return (
    <Tap onPress={() => router.push(`/event/${view.event.id}/round/${r.round.id}`)} scaleTo={0.99} accessibilityRole="button" style={styles.tableRow}>
      <View style={styles.date}>
        <Text style={styles.dateDay}>{day}</Text>
        <Text style={styles.dateSmall}>{month.toUpperCase()}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.playerName} numberOfLines={1}>{r.round.name} · {shortCourseName(r.courseName)}</Text>
        <Text style={styles.help} numberOfLines={1}>{sub}</Text>
      </View>
      <Icon name="chevron-right" size={16} color={colors.inkMuted} />
    </Tap>
  );
}

function Players({ view, busy, act }: { view: EventView; busy: string | null; act: (k: string, fn: () => Promise<unknown>) => Promise<void> }) {
  const data = useAppData();
  const inEvent = new Set(view.members.map((m) => m.playerId));
  const invitable = data.friends.filter((f) => !inEvent.has(f.id));
  return (
    <View style={styles.section}>
      <Group>
        {view.members.filter((m) => m.status !== 'declined').map((m) => (
          <View key={m.playerId} style={styles.tableRow}>
            <PlayerCell id={m.playerId} />
            <Text style={styles.help}>{m.role === 'organizer' ? 'Organizer' : m.status === 'invited' ? 'Invited' : 'In'}</Text>
          </View>
        ))}
      </Group>
      {view.isOrganizer && invitable.length ? (
        <>
          <SectionHeader title="Invite friends" />
          <View style={styles.wrap}>
            {invitable.map((f) => (
              <Tap key={f.id} onPress={() => act(`inv-${f.id}`, () => data.inviteToEvent(view.event.id, [f.id]))} haptic="press" scaleTo={0.94} accessibilityRole="button" accessibilityLabel={`Invite ${f.name}`} style={styles.friend}>
                <Avatar player={f} size={26} />
                <Text style={styles.friendText}>{busy === `inv-${f.id}` ? '…' : f.name.split(' ')[0]}</Text>
                <Icon name="plus" size={14} color={colors.fairway} />
              </Tap>
            ))}
          </View>
        </>
      ) : null}
      <Text style={styles.help}>Anyone with the join code {view.event.joinCode} can join.</Text>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  section: { gap: space.md },
  listLabel: { ...type.label, color: colors.inkMuted, marginTop: space.sm },
  meta: { ...type.caption, fontSize: 13, color: colors.inkMuted },
  seasonCard: { padding: space.lg, gap: space.sm },
  seasonTitle: { fontFamily: fonts.display, fontSize: 19, color: colors.fairway },
  // Room around the raised buttons so the sheet doesn't clip their shadows.
  menu: { gap: space.md, padding: space.xs },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 52, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: colors.creamLight, ...shadow.button },
  optionDanger: { borderWidth: 1.5, borderColor: colors.danger },
  optionText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  help: { ...type.caption, fontSize: 12, color: colors.inkMuted },
  error: { ...type.body, fontSize: 14, color: colors.danger },
  invite: { padding: space.lg, gap: space.md },
  inviteText: { ...type.body, color: colors.ink },
  inviteActions: { flexDirection: 'row', gap: space.md },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 10, paddingHorizontal: space.lg, minHeight: 48 },
  // Inset, so the highlight never pokes past the rounded corners of the table.
  mine: { backgroundColor: colors.paper, marginHorizontal: space.xs, paddingHorizontal: space.lg - space.xs, borderRadius: radius.md },
  pos: { width: 24, fontFamily: fonts.displayBold, fontSize: 15, color: colors.goldText },
  playerCell: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  playerName: { flexShrink: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink },
  score: { alignItems: 'flex-end' },
  value: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.ink, fontVariant: ['tabular-nums'] },
  date: { width: 32, alignItems: 'center' },
  dateDay: { fontFamily: fonts.displayBold, fontSize: 17, lineHeight: 21, color: colors.fairway, fontVariant: ['lining-nums'] },
  dateSmall: { fontFamily: fonts.bodySemibold, fontSize: 9, letterSpacing: 1, color: colors.inkMuted },
  addRow: { minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  addText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.goldText },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  friend: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, height: 36, borderRadius: radius.pill, backgroundColor: colors.paper },
  friendText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink },
}));
