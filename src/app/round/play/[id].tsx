import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CourseMap, MapButton } from '@/components/course-map';
import { shotOrigin } from '@/components/hole-map';
import { GirLine, StatFields, StrokeStepper } from '@/components/score-entry';
import { ScorecardSheet } from '@/components/scorecard-sheet';

import { Icon } from '@/components/icons';
import { Avatar, AvatarStack } from '@/components/social';
import { DiscardRoundSheet, discardTargets } from '@/components/round-actions';
import { ActionSheet, Button, Chips, Empty, IconButton } from '@/components/ui';
import { useHoleMap } from '@/data/hole-maps';
import { realHoleNumber } from '@/domain/layout';
import { formatToPar } from '@/domain/stats';
import { isScramble, matchLine, matchStatus, teamNumbers, toParThru } from '@/domain/teams';
import { teeSpot, yardsBetween } from '@/domain/holeMap';
import { sideGamesFor } from '@/domain/sideGames';
import { roundGroupKey, roundOwner, type HoleScore, type Round } from '@/domain/types';
import { useAppData } from '@/state/app-data';
import { colors, fonts, radius, shadow, space, themed, type } from '@/theme';
import { Tap } from '@/components/motion';
import { SyncNotices } from '@/components/sync-notices';
import { usePremiumGate } from '@/components/premium';
import { GameMark, gameName, SideGameBoard, tabBadge } from '@/components/side-games/board';
import { SideGameSheet } from '@/components/side-games/picker';
import { SideMatchBar, SideMatchSheet } from '@/components/side-match';
import { ScoreMark } from '@/components/score-mark';
import { haptics } from '@/lib/haptics';
import { useLivePosition } from '@/lib/location';

type Pending = Record<string, Record<number, HoleScore | null>>;

/** Scorecard grid cell size (also used to scroll the current hole into view). */
const CELL_W = 34;
const CELL_H = 32;
const CELL_H_DENSE = 28;

/**
 * Hole-by-hole entry. Only strokes are required; every other stat can stay blank.
 *
 * Shared scoring: while the round is in progress, everyone playing can enter or fix anyone's score. The main card
 * is the round you opened (yours, or your team's card); everyone else in the group (friends who joined live, the
 * other scramble teams, cards you keep for friends) is a row with their running score and this hole's strokes.
 * Edits are kept here until you move on, then only the changed holes are saved, so nobody's entry on another hole is
 * overwritten. The group is refetched every 30 seconds (and when the app comes back on screen).
 */
export default function PlayRound() {
  const { id, sideFailed } = useLocalSearchParams<{ id: string; sideFailed?: string }>();
  const insets = useSafeAreaInsets();
  const data = useAppData();
  const { premium, gate } = usePremiumGate();
  const base = data.roundById(id);
  const me = data.me.id;
  const [pending, setPending] = useState<Pending>({});
  const [saving, setSaving] = useState(false);
  // The card the big −/+ edits: null = this round's own card; a friend's / other team's round id after tapping
  // their cell in the scorecard grid.
  const [focusId, setFocusId] = useState<string | null>(null);
  const gridRef = useRef<ScrollViewInstance>(null);
  const [menu, setMenu] = useState(false);
  const [sideSheet, setSideSheet] = useState(false);
  const [gameSheet, setGameSheet] = useState(false);
  // The side game's own tab, beside Score and Map.
  const [gameTab, setGameTab] = useState(false);
  const [sideNotice, setSideNotice] = useState(sideFailed ? 'Couldn’t start the side match (no signal?). Add it from ⋯ once you’re back online.' : null);
  // Shown when Finish finds holes with no score (cleared when you move to another hole).
  const [notice, setNotice] = useState<string | null>(null);
  const [discarding, setDiscarding] = useState(false);
  // The hole map lies over this screen (so it shares the same unsaved edits); the score sheet slides up over the map.
  const [mapOpen, setMapOpen] = useState(false);
  const [entry, setEntry] = useState(false);
  const [card, setCard] = useState(false);
  const [index, setIndex] = useState(() => {
    const first = base ? (base.scores[roundOwner(base)] ?? []).findIndex((s) => !s) : 0;
    return first < 0 ? 0 : first;
  });

  // Keep the current hole's column in view (two holes of context to its left).
  useEffect(() => {
    gridRef.current?.scrollTo({ x: Math.max(0, (index - 2) * CELL_W), animated: true });
  }, [index]);

  // Courses with a hole map get the Score | Map switch. The distance on it only shows if location is already allowed.
  const mapCourseId = base?.kind === 'course' ? base.courseId : undefined;
  const { map, loading: mapLoading, failed: mapFailed } = useHoleMap(mapCourseId);
  const hasMap = !!map || mapLoading || mapFailed;
  const here = useLivePosition(!!map && !mapOpen, false);

  const groupKey = base ? roundGroupKey(base) : undefined;
  const watch = !!base && (data.roundGroup(base).length > 1 || base.playerIds.length > 1);
  const refreshGroup = useRef(data.refreshGroup);
  useEffect(() => { refreshGroup.current = data.refreshGroup; });
  useEffect(() => {
    if (!groupKey || !watch) return;
    const first = setTimeout(() => refreshGroup.current(groupKey), 400);
    const tick = setInterval(() => refreshGroup.current(groupKey), 30_000);
    // Timers pause while the phone is locked; catch up the moment the app is back on screen.
    const wake = AppState.addEventListener('change', (state) => { if (state === 'active') refreshGroup.current(groupKey); });
    return () => { clearTimeout(first); clearInterval(tick); wake.remove(); };
  }, [groupKey, watch]);

  const layout = base ? data.layoutFor(base) : undefined;
  if (!base || !layout) return <Empty title="Round not found" body="" />;
  const round = base;
  // A finished round can be corrected by its owner only (the database refuses anyone else).
  const editing = round.status === 'complete';
  if (editing && roundOwner(round) !== me) {
    const owner = data.playerById(roundOwner(round))?.name.split(' ')[0] ?? 'its owner';
    return <Empty title="This round is finished" body={`Only ${owner} can change these scores now.`} />;
  }

  const pars = round.holeNumbers.map((n) => layout.holes.find((h) => h.number === n)?.par ?? 4);
  const holeNo = round.holeNumbers[index];
  const hole = layout.holes.find((h) => h.number === holeNo)!;
  // Real course (also when played on the simulator) for tee yardages.
  const course = data.courseById(round.courseId);
  const tee = course?.tees.find((t) => t.id === round.teeId);
  const mapHoleNumber = course ? realHoleNumber(course, holeNo) : holeNo;
  const yards = course ? tee?.yardages?.[mapHoleNumber - 1] : undefined;
  const showMap = hasMap && !!course;
  const mapHole = map?.holes[(mapHoleNumber - 1) % map.holes.length];
  const origin = mapHole && here ? shotOrigin(mapHole, here, teeSpot(mapHole, yards)) : null;
  const toGreen = origin?.isYou ? Math.round(yardsBetween(origin.from, mapHole!.greenCenter)) : null;
  const scramble = isScramble(round);

  // Every card's scores = saved copy + your unsaved edits.
  const view = (r: Round): (HoleScore | null)[] => {
    const list = (r.scores[roundOwner(r)] ?? r.holeNumbers.map(() => null)).slice();
    for (const [i, s] of Object.entries(pending[r.id] ?? {})) list[Number(i)] = s;
    return list;
  };
  const scores = view(round);
  const ownsOrKeeps = (r: Round) => roundOwner(r) === me || r.scoredBy === me;
  // Cards in the group besides this one; cards you keep (and your team's card) get par filled in as you go.
  const group = data.roundGroup(round);
  // Rows: scramble teams in team order; players alphabetically by first name (the same on every phone).
  const firstName = (r: Round) => data.playerById(roundOwner(r))?.name ?? '';
  const others = group.filter((r) => r.id !== round.id).sort((a, b) =>
    isScramble(a) && isScramble(b)
      ? a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)
      : firstName(a).localeCompare(firstName(b)));
  const teams = teamNumbers(group);
  const teamOf = (r: Round) => teams.get(r.id);
  const membersOf = (r: Round) => r.playerIds.map((pid) => data.playerById(pid)).filter((p): p is NonNullable<typeof p> => !!p);
  const nameOf = (r: Round) => (scramble && teamOf(r) ? `Team ${teamOf(r)}` : roundOwner(r) === me ? 'You' : data.playerById(roundOwner(r))?.name.split(' ')[0] ?? 'Player');
  // Correcting a finished round never fills in par; only holes you change are saved.
  const autoFill = editing ? [] : [round, ...others.filter((r) => r.scoredBy === me && r.status === 'active')];
  const joinedIds = new Set(group.flatMap((r) => (isScramble(r) ? r.playerIds : [roundOwner(r)])));
  const waiting = scramble || editing ? [] : round.playerIds.filter((pid) => !joinedIds.has(pid)).map((pid) => data.playerById(pid)).filter((p) => !!p);
  const isLast = index === round.holeNumbers.length - 1;
  const canFinish = ownsOrKeeps(round);
  const canDiscard = !editing && discardTargets(data, round).length > 0;


  const target = (focusId && others.find((r) => r.id === focusId)) || round;
  const editingOther = target.id !== round.id;
  const dense = others.length >= 2;
  const targetScore = view(target)[index];
  // The selected card's hole: strokes and every stat below edit this (yours, or a friend's / team's after tapping
  // their cell). Untouched = par.
  const sel: HoleScore = (editingOther ? targetScore : scores[index]) ?? { strokes: hole.par };
  const targetStrokes = sel.strokes;
  const rows = [round, ...others];
  // 2v2 best-ball side match on this group (if any), and who can be in one: you plus three others.
  const side = data.sideMatchFor(round);
  const sidePeople = [...new Set([roundOwner(round), ...round.playerIds, ...others.filter((r) => !isScramble(r)).map(roundOwner)])]
    .map((pid) => (pid === me ? data.me : data.playerById(pid)))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  // One game per group: a side game (skins, nines…) or the 2v2 best-ball match.
  const game = data.sideGameFor(round);
  const canSide = !scramble && !game && round.status === 'active' && sidePeople.length === 4 && sidePeople[0].id === me;
  const canGame = !scramble && !side && round.status === 'active' && sidePeople[0]?.id === me && sideGamesFor(sidePeople.length, round.holeNumbers.length).length > 0;
  const onGame = gameTab && !!game;
  /** Team (0/1) whose best ball this card's score is on hole i, for the grid underline. */
  const countsFor = (r: Round, i: number): 0 | 1 | undefined => {
    if (!side) return undefined;
    const pid = roundOwner(r);
    const h = side.result.holes[i];
    return h?.counting[0].includes(pid) ? 0 : h?.counting[1].includes(pid) ? 1 : undefined;
  };

  const edit = (r: Round, i: number, score: HoleScore | null) =>
    setPending((p) => ({ ...p, [r.id]: { ...(p[r.id] ?? {}), [i]: score } }));
  const patch = (p: Partial<HoleScore>) => {
    const next = { ...sel, ...p };
    (Object.keys(next) as (keyof HoleScore)[]).forEach((k) => next[k] === undefined && delete next[k]);
    delete next.enteredBy;
    edit(target, index, next);
  };

  /**
   * Save your edits. With `confirm` (Next / Finish only), an untouched hole on the cards you keep is also recorded
   * as par; just visiting another hole (grid, header, Prev, back) saves only what you actually changed.
   * Returns each card's scores after saving.
   */
  const flush = async (confirm = false): Promise<Map<string, (HoleScore | null)[]>> => {
    const out = new Map<string, (HoleScore | null)[]>();
    const touched = new Map<string, Set<number>>();
    for (const [rid, holes] of Object.entries(pending)) touched.set(rid, new Set(Object.keys(holes).map(Number)));
    if (confirm) for (const r of autoFill) {
      if (!view(r)[index]) touched.set(r.id, new Set([...(touched.get(r.id) ?? []), index]));
    }
    const jobs: Promise<void>[] = [];
    for (const r of [round, ...others]) {
      const list = view(r);
      const idx = touched.get(r.id);
      if (idx) for (const i of idx) if (!list[i] && autoFill.includes(r)) list[i] = { strokes: pars[i] };
      out.set(r.id, list);
      if (!idx?.size) continue;
      const holes = [...idx].map((i) => r.holeNumbers[i]);
      const next: Round = { ...r, scores: { ...r.scores, [roundOwner(r)]: list.map((s) => (s ? { ...s, enteredBy: undefined } : s)) } };
      // Queued: saved on the phone now, uploaded in the background (retrying with no signal).
      jobs.push(ownsOrKeeps(r)
        ? data.queueRounds([next], { holes })
        : data.queueHoleScores(r, [...idx].map((i) => ({ hole: r.holeNumbers[i], score: list[i] }))));
    }
    setSaving(true);
    try {
      await Promise.all(jobs);
      setPending({});
    } finally {
      setSaving(false);
    }
    return out;
  };

  const go = async (i: number, focus: string | null = null, confirm = false) => {
    if (i !== index) await flush(confirm);
    setNotice(null);
    setIndex(i);
    setFocusId(focus);
  };
  /** Tap a cell: edit that player's (or team's) score on that hole. */
  const selectCell = (r: Round, i: number) => go(i, r.id === round.id ? null : r.id);

  const finish = async () => {
    if (editing) {
      // Corrections to a finished round: save the changed holes; it stays finished (same finish time).
      await flush();
      router.back();
      return;
    }
    const lists = await flush(true);
    if (!canFinish) {
      router.back();
      return;
    }
    // Every card you finish (yours and the ones you keep) needs every hole.
    const mine = [round, ...others.filter((r) => r.scoredBy === me && r.status === 'active')];
    const missing = mine.map((r) => (lists.get(r.id) ?? []).findIndex((s) => !s)).filter((i) => i >= 0).sort((a, b) => a - b)[0];
    if (missing !== undefined) {
      // Say why Finish didn't finish: which holes still have no score on your card(s).
      const blank = [...new Set(mine.flatMap((r) => (lists.get(r.id) ?? []).flatMap((s, i) => (s ? [] : [round.holeNumbers[i]]))))].sort((a, b) => a - b);
      const holes = blank.length === 1 ? `Hole ${blank[0]} has` : `Holes ${blank.slice(0, -1).join(', ')} and ${blank[blank.length - 1]} have`;
      setNotice(`${holes} no score yet. Enter ${blank.length === 1 ? 'it' : 'them'} (or tap Next to record par) to finish.`);
      setIndex(missing);
      // The note is on the scoring screen.
      setEntry(false);
      setMapOpen(false);
      return;
    }
    const completedAt = new Date().toISOString();
    await data.queueRounds(mine.map((r) => ({ ...r, scores: { ...r.scores, [roundOwner(r)]: lists.get(r.id)! }, status: 'complete' as const, completedAt })), { holes: [] });
    haptics.success();
    router.replace(`/round/reveal/${round.id}`);
  };

  const mineNow = toParThru(scores, pars);
  const entered = editingOther ? targetScore : scores[index];
  const enteredBy = entered?.enteredBy && entered.enteredBy !== me && !pending[target.id]?.[index] ? ` · by ${data.playerById(entered.enteredBy)?.name.split(' ')[0] ?? 'someone'}` : '';
  const caption = `${entered ? formatToPar(targetStrokes - hole.par) : 'par · tap ± to change'}${enteredBy}`;
  const finishLabel = editing ? 'Save changes' : canFinish ? 'Finish Round' : 'Save & close';
  /** The sheet over the map: record this hole and move on, staying on the map. */
  const saveFromMap = async () => {
    setEntry(false);
    if (isLast) await finish();
    else await go(index + 1, null, true);
  };
  // Head to head when exactly two teams (or two players) are on the course together.
  const rival = others.length === 1 ? others[0] : undefined;
  const match = rival && (scramble || others.length === 1) ? matchStatus(scores, view(rival), round.holeNumbers.length) : undefined;

  return (
    <View style={styles.root}>
      <View style={styles.root} accessibilityElementsHidden={mapOpen} importantForAccessibility={mapOpen ? 'no-hide-descendants' : 'auto'}>
      <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
        <View style={styles.headerRow}>
          <IconButton name="chevron-left" label="Save and exit" onPress={async () => { await flush(); router.back(); }} />
          <Text style={styles.courseName} numberOfLines={1}>{data.roundCourseName(round)}</Text>
          <Text style={styles.running}>{mineNow.thru ? `${formatToPar(mineNow.toPar)} thru ${mineNow.thru}` : ''}</Text>
          <IconButton name="more" label="Round options" onPress={() => setMenu(true)} />
        </View>
        {showMap || game ? (
          <Chips
            variant="soft"
            value={mapOpen ? 'map' : onGame ? 'game' : 'score'}
            onChange={async (v) => {
              if (v === 'map') setFocusId(null);
              // The game reads saved cards, so save what you've entered before showing it.
              if (v === 'game') { await flush(); setFocusId(null); }
              setMapOpen(v === 'map');
              if (v !== 'map') setGameTab(v === 'game');
            }}
            options={[
              { value: 'score', label: 'Score' },
              ...(showMap ? [{ value: 'map', label: toGreen !== null ? `Map · ${toGreen} yds` : 'Map', mark: <Icon name="map" size={15} color={colors.fairway} /> }] : []),
              ...(game ? [{ value: 'game', label: `${gameName(game.sg.game)} · ${tabBadge(game, me)}`, mark: <GameMark /> }] : []),
            ]}
          />
        ) : null}
        {editing ? <Text style={styles.editNote}>Editing a finished round · changes save when you leave</Text> : null}
        {notice ? <Text style={styles.finishNote} accessibilityLiveRegion="polite">{notice}</Text> : null}
        {sideNotice ? <Text style={styles.finishNote} accessibilityLiveRegion="polite">{sideNotice}</Text> : null}
        <SyncNotices roundIds={[round.id, ...others.map((r) => r.id)]} />
        {data.sync.failing ? (
          <Tap onPress={data.retrySync} haptic="tap" scaleTo={0.97} accessibilityRole="button" accessibilityLabel="Offline. Scores are saved on this phone and will upload when you have signal. Tap to retry." style={styles.syncPill}>
            <View style={styles.syncDot} />
            <Text style={styles.syncText}>Offline · {data.sync.pending} {data.sync.pending === 1 ? 'save' : 'saves'} on this phone, will sync</Text>
          </Tap>
        ) : null}
        {onGame ? null : <View style={styles.grid}>
          <View style={styles.nameCol}>
            <Tap onPress={() => setCard(true)} haptic="select" accessibilityRole="button" accessibilityLabel="Full scorecard">
              <Text style={styles.gridHeadLabel}>HOLE ▾</Text>
            </Tap>
            {rows.map((r) => {
              const t = toParThru(view(r), pars);
              return (
                <View key={r.id} style={[styles.nameCell, dense && styles.rowDense]}>
                  <Text style={[styles.nameText, r.id === target.id && styles.nameTextOn]} numberOfLines={1}>{nameOf(r)}</Text>
                  <Text style={styles.nameSub}>{r.status === 'complete' ? 'done' : t.thru ? formatToPar(t.toPar) : '–'}</Text>
                </View>
              );
            })}
          </View>
          <ScrollView ref={gridRef} horizontal showsHorizontalScrollIndicator={false}>
            <View>
              <View style={styles.gridRow}>
                {round.holeNumbers.map((n, i) => (
                  <Tap key={n} haptic={i === index ? 'none' : 'select'} scaleTo={0.9} onPress={() => go(i)} accessibilityRole="button" accessibilityLabel={`Hole ${n}`} style={[styles.headCell, i === index && styles.headCellOn]}>
                    <Text style={[styles.headText, i === index && styles.headTextOn]}>{n}</Text>
                  </Tap>
                ))}
              </View>
              {rows.map((r) => {
                const list = view(r);
                return (
                  <View key={r.id} style={styles.gridRow}>
                    {round.holeNumbers.map((n, i) => {
                      const sc = list[i];
                      const focused = r.id === target.id && i === index;
                      const byOther = sc?.enteredBy && sc.enteredBy !== me;
                      return (
                        <Tap
                          key={n}
                          haptic={focused ? 'none' : 'select'}
                          scaleTo={0.9}
                          disabled={r.status === 'complete' && r.id !== round.id}
                          onPress={() => selectCell(r, i)}
                          accessibilityRole="button"
                          accessibilityLabel={`${nameOf(r)}, hole ${n}: ${sc ? sc.strokes : 'not entered'}${byOther ? `, entered by ${data.playerById(sc!.enteredBy!)?.name.split(' ')[0] ?? 'someone else'}` : ''}`}
                          style={[styles.cell, dense && styles.rowDense, i === index && styles.cellCol, focused && styles.cellFocus]}>
                          {sc ? (
                            <ScoreMark toPar={sc.strokes - pars[i]} strokes={sc.strokes} size="md" onFill={focused} />
                          ) : (
                            <Text style={[styles.cellText, focused && styles.cellTextFocus]}>·</Text>
                          )}
                          {byOther ? <View style={[styles.cellDot, focused && { backgroundColor: colors.goldSoft }]} /> : null}
                          {sc && countsFor(r, i) !== undefined ? <View style={[styles.cellCount, countsFor(r, i) === 1 && styles.cellCountB]} /> : null}
                        </Tap>
                      );
                    })}
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>}
        {onGame ? null : side ? (
          <SideMatchBar view={side} onPress={canSide && side.open ? () => setSideSheet(true) : undefined} />
        ) : match && rival ? (
          <View style={styles.matchBar} accessibilityLiveRegion="polite">
            <Icon name="trophy" size={13} color={colors.gold} />
            <Text style={styles.matchText}>{matchLine(match, nameOf(round), nameOf(rival))}</Text>
          </View>
        ) : null}
        {waiting.length ? <Text style={styles.waiting}>Not joined yet: {waiting.map((p) => p!.name.split(' ')[0]).join(', ')}</Text> : null}
      </View>

      {onGame ? <SideGameBoard view={game!} meId={me} holeNo={holeNo} /> : <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.holeInfo}>
          <Text style={styles.holeTitle}>Hole {holeNo}</Text>
          <Text style={styles.holeMeta}>Par {hole.par}{yards ? `  ·  ${yards} yds` : ''}  ·  HCP {hole.handicap}</Text>
        </View>

        {editingOther ? (
          <View style={styles.whoseRow}>
            {isScramble(target) ? <AvatarStack players={membersOf(target)} size={22} /> : data.playerById(roundOwner(target)) ? <Avatar player={data.playerById(roundOwner(target))!} size={22} /> : null}
            <Text style={[styles.whose, { color: colors.fairway }]}>Editing {nameOf(target)}</Text>
            <Tap onPress={() => setFocusId(null)} haptic="select" scaleTo={0.94} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.backLink}>Back to {scramble ? 'your team' : 'you'}</Text>
            </Tap>
          </View>
        ) : scramble ? (
          <View style={styles.whoseRow}>
            <AvatarStack players={membersOf(round)} size={22} />
            <Text style={styles.whose}>{teamOf(round) ? `Team ${teamOf(round)} · ` : ''}team score</Text>
          </View>
        ) : null}
        <StrokeStepper
          strokes={targetStrokes}
          caption={!editingOther && !scramble && others.length ? `${roundOwner(round) === me ? 'You' : (data.playerById(roundOwner(round))?.name.split(' ')[0] ?? 'Player')} · ${caption}` : caption}
          who={editingOther ? nameOf(target) : undefined}
          onChange={(strokes) => patch({ strokes })}
        />
        <StatFields par={hole.par} score={sel} onPatch={patch} />
        <GirLine par={hole.par} score={sel} />
      </ScrollView>}

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
        <Tap onPress={() => go(index - 1)} disabled={index === 0 || saving} haptic="tap" scaleTo={0.92} accessibilityRole="button" accessibilityLabel="Previous hole" style={[styles.back, index === 0 && { opacity: 0.4 }]}>
          <Icon name="chevron-left" size={22} color={colors.fairway} strokeWidth={2} />
        </Tap>
        <Button
          style={{ flex: 1 }}
          label={isLast ? finishLabel : `Next · Hole ${round.holeNumbers[index + 1]}`}
          onPress={() => (isLast ? finish() : go(index + 1, null, true))}
          disabled={saving}
        />
      </View>
      </View>

      {mapOpen && course ? (
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          <CourseMap
            courseId={round.courseId}
            holeNumber={mapHoleNumber}
            shownNumber={holeNo}
            teeId={round.teeId}
            onPrev={index > 0 ? () => go(index - 1) : undefined}
            onNext={isLast ? undefined : () => go(index + 1)}
            toolbar={
              <>
                <MapButton icon="chevron-left" iconOnly label="Back to scoring" onPress={() => { setEntry(false); setMapOpen(false); }} />
                <MapButton icon="pencil" label={entered ? `Score · ${targetStrokes}` : 'Enter score'} onPress={() => { setFocusId(null); setEntry(true); }} />
              </>
            }
          />
          {entry ? (
            <Animated.View entering={SlideInDown.duration(260)} exiting={SlideOutDown.duration(200)} style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
              <Tap onPress={() => setEntry(false)} haptic="tap" accessibilityRole="button" accessibilityLabel="Close score entry" hitSlop={12} style={styles.sheetGrip}>
                <View style={styles.sheetGripBar} />
              </Tap>
              <View style={styles.sheetHead}>
                <Text style={styles.sheetTitle} numberOfLines={1}>Hole {holeNo} · {scramble ? 'Team score' : 'Your score'}</Text>
                <IconButton name="grid" label="Full scorecard" onPress={() => setCard(true)} />
                <IconButton name="x" label="Close score entry" onPress={() => setEntry(false)} />
              </View>
              <ScrollView contentContainerStyle={styles.sheetBody} style={{ flexShrink: 1 }}>
                <StrokeStepper compact strokes={targetStrokes} caption={caption} onChange={(strokes) => patch({ strokes })} />
                <StatFields par={hole.par} score={sel} onPatch={patch} />
              </ScrollView>
              <Button label={isLast ? finishLabel : `Save · Hole ${round.holeNumbers[index + 1]}`} onPress={saveFromMap} disabled={saving} />
            </Animated.View>
          ) : null}
        </View>
      ) : null}

      <ScorecardSheet
        visible={card}
        rows={rows.map((r) => ({ id: r.id, name: nameOf(r), scores: view(r), locked: r.status === 'complete' && r.id !== round.id }))}
        holeNumbers={round.holeNumbers}
        pars={pars}
        index={index}
        targetId={target.id}
        onPick={(rowId, i) => { setCard(false); go(i, rowId === round.id ? null : rowId); }}
        onClose={() => setCard(false)}
      />

      <ActionSheet
        visible={menu}
        title={data.roundCourseName(round)}
        body={canDiscard ? undefined : 'This is a teammate’s card. Your entries are saved as you go; its owner finishes or deletes it.'}
        onClose={() => setMenu(false)}
        actions={[
          ...(canGame ? [{ label: game ? 'Side game' : premium ? 'Add a side game' : 'Add a side game · Premium', icon: 'trophy' as const, onPress: () => { setMenu(false); if (game) setGameSheet(true); else gate('side-match', () => setGameSheet(true)); } }] : []),
          ...(canSide ? [{ label: side ? 'Side match' : premium ? 'Add a side match' : 'Add a side match · Premium', icon: 'trophy' as const, onPress: () => { setMenu(false); if (side) setSideSheet(true); else gate('side-match', () => setSideSheet(true)); } }] : []),
          { label: canDiscard ? 'Save & exit' : 'Leave', icon: 'chevron-left', onPress: async () => { setMenu(false); await flush(); router.back(); } },
          ...(canDiscard ? [{ label: 'Discard round', icon: 'trash' as const, destructive: true, onPress: () => { setMenu(false); setDiscarding(true); } }] : []),
        ]}
      />
      {canSide ? (
        <SideMatchSheet
          key={side ? `${side.sm.format}-${side.sm.basis}-${side.sm.teams.flat().join()}` : 'new'}
          visible={sideSheet}
          onClose={() => setSideSheet(false)}
          players={sidePeople}
          meId={me}
          current={side ? { format: side.sm.format, basis: side.sm.basis, teams: side.sm.teams } : undefined}
          onSave={async (d) => { await flush(); await data.setSideMatch({ groupKey: roundGroupKey(round), ...d }); setSideNotice(null); }}
          onRemove={side ? () => data.removeSideMatch(roundGroupKey(round)) : undefined}
        />
      ) : null}
      {canGame ? (
        <SideGameSheet
          key={game ? `${game.sg.game}-${game.sg.basis}` : 'new'}
          visible={gameSheet}
          onClose={() => setGameSheet(false)}
          players={sidePeople}
          meId={me}
          holes={round.holeNumbers.length}
          current={game ? { game: game.sg.game, basis: game.sg.basis, players: game.sg.players } : undefined}
          onSave={async (d) => { await flush(); await data.setSideGame({ groupKey: roundGroupKey(round), ...d }); }}
          onRemove={async () => { setGameTab(false); await data.removeSideGame(roundGroupKey(round)); }}
        />
      ) : null}
      <DiscardRoundSheet round={round} visible={discarding} onClose={() => setDiscarding(false)} onDone={() => { setDiscarding(false); setPending({}); router.replace('/'); }} />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  header: { backgroundColor: colors.cream, paddingHorizontal: space.lg, paddingBottom: space.sm, gap: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.rule },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  courseName: { flex: 1, minWidth: 0, flexShrink: 1, fontFamily: fonts.display, fontSize: 19, color: colors.fairway, marginLeft: space.xs },
  running: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  strip: { gap: 4, paddingVertical: 2 },
  stripDot: { position: 'absolute', top: 3, right: 3, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold },
  finishNote: { ...type.caption, color: colors.ink, textAlign: 'center', backgroundColor: colors.goldSoft, borderRadius: radius.md, paddingVertical: 6, paddingHorizontal: space.md, overflow: 'hidden' },
  editNote: { ...type.caption, color: colors.fairway, textAlign: 'center' },
  syncPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.goldSoft },
  syncDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.gold },
  syncText: { fontFamily: fonts.bodySemibold, fontSize: 12, color: colors.ink },
  grid: { flexDirection: 'row', backgroundColor: colors.creamLight, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, overflow: 'hidden' },
  nameCol: { width: 78, borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: colors.rule, backgroundColor: colors.creamLight },
  gridHeadLabel: { height: 26, lineHeight: 26, paddingLeft: space.sm, fontFamily: fonts.bodySemibold, fontSize: 10, letterSpacing: 1, color: colors.inkMuted },
  nameCell: { height: CELL_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  nameText: { flexShrink: 1, fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.ink },
  nameTextOn: { color: colors.fairway },
  nameSub: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.inkMuted, fontVariant: ['tabular-nums'] },
  gridRow: { flexDirection: 'row' },
  headCell: { width: CELL_W, height: 26, alignItems: 'center', justifyContent: 'center' },
  headCellOn: { backgroundColor: colors.fairway },
  headText: { fontFamily: fonts.bodyMedium, fontSize: 11, color: colors.inkMuted },
  headTextOn: { fontFamily: fonts.bodyBold, color: colors.cream },
  cell: { width: CELL_W, height: CELL_H, alignItems: 'center', justifyContent: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.hairline },
  rowDense: { height: CELL_H_DENSE },
  cellCol: { backgroundColor: colors.tint },
  cellFocus: { backgroundColor: colors.fairway, borderRadius: 6 },
  cellText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink, fontVariant: ['tabular-nums'] },
  cellTextFocus: { color: colors.cream },
  // Underline on a score that's counting for its team in the side match (team 1 green, team 2 gold).
  cellCount: { position: 'absolute', bottom: 2, left: 9, right: 9, height: 2.5, borderRadius: 2, backgroundColor: colors.fairway },
  cellCountB: { backgroundColor: colors.gold },
  cellDot: { position: 'absolute', top: 1, right: 1, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.gold },
  backLink: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway, textDecorationLine: 'underline' },
  matchBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 2 },
  matchText: { fontFamily: fonts.bodySemibold, fontSize: 13, color: colors.fairway },
  whoseRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  groupTitle: { ...type.caption, color: colors.inkMuted, paddingTop: space.sm },
  groupMembers: { fontFamily: fonts.body, fontSize: 13, color: colors.inkMuted },
  waiting: { ...type.caption, color: colors.inkMuted, textAlign: 'center' },
  stripCell: { width: 36, alignItems: 'center', paddingVertical: 5, borderRadius: radius.sm, backgroundColor: colors.paper },
  stripActive: { backgroundColor: colors.fairway },
  stripHole: { fontFamily: fonts.body, fontSize: 10, color: colors.inkMuted },
  stripScore: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  body: { paddingHorizontal: space.lg, paddingTop: 2, paddingBottom: space.xs, gap: 9 },
  holeInfo: { flexDirection: 'row', justifyContent: 'center', alignItems: 'baseline', flexWrap: 'wrap', columnGap: space.md },
  back: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.creamLight, ...shadow.button },
  holeTitle: { ...type.displayXL, fontSize: 26, lineHeight: 32, color: colors.fairway },
  holeMeta: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.inkMuted },
  // The score sheet over the map: it stops short of the top card, so the hole arrows stay in reach.
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '74%', backgroundColor: colors.cream, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, paddingHorizontal: space.lg, gap: space.sm, ...shadow.float },
  sheetGrip: { alignSelf: 'center', width: 80, height: 16, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  sheetGripBar: { width: 40, height: 4, borderRadius: 2, backgroundColor: colors.rule },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sheetTitle: { flex: 1, ...type.label, color: colors.inkMuted },
  sheetBody: { gap: space.md, paddingVertical: space.xs },
  whose: { ...type.label, color: colors.inkMuted, textAlign: 'center' },
  group: { backgroundColor: colors.creamLight, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.rule, paddingHorizontal: space.md },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, minHeight: 56 },
  groupName: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.ink },
  groupSub: { ...type.caption, color: colors.inkMuted },
  groupBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.fairway, alignItems: 'center', justifyContent: 'center' },
  groupStrokes: { fontFamily: fonts.bodyBold, fontSize: 24, color: colors.ink, minWidth: 34, textAlign: 'center', fontVariant: ['tabular-nums'] },
  groupStrokesUnset: { color: colors.inkMuted },
  footer: { flexDirection: 'row', gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.rule, backgroundColor: colors.cream },
  navButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: space.lg, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.fairway },
  navText: { fontFamily: fonts.bodySemibold, fontSize: 15, color: colors.fairway },
  nextButton: { flex: 1, backgroundColor: colors.fairway, borderRadius: radius.pill, paddingVertical: 16, alignItems: 'center' },
  nextText: { fontFamily: fonts.bodySemibold, fontSize: 16, color: colors.cream },
}));
