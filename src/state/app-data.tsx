import { AppState } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { ACHIEVEMENTS, collectiblesForCourse, TIERS } from '@/data/config/game';
import { LocalRepository, type AppSnapshot, type CourseReport, type PlayerReport, type PremiumStatus, type EventRoundChanges, type SyncStatus, type NewEvent, type NewEventRound, type ProfileChanges, type Repository, type FollowLevel } from '@/data/repository';
import type { EventFormat } from '@/domain/competition';
import type { SetAward } from '@/domain/awards';
import { withOpenedCopies, type CardCount, type CardPackRecord, type CourseCard } from '@/domain/cards';
import { SupabaseRepository } from '@/data/supabase-repository';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/state/auth';
import { earnedBy, evaluateAchievements, type AchievementState } from '@/domain/achievements';
import { handicapIndex, scoreDifferential } from '@/domain/analytics';
import { playLayout, ratingFor } from '@/domain/layout';
import { courseHandicap, seasonOver, strokesPerHole } from '@/domain/competition';
import { SIDE_MATCH_ALLOWANCE, sideMatchLine, sideMatchResult, sideMatchWinner, sideTeamOf, type SideCard, type SideMatch, type SideResult } from '@/domain/sideMatch';
import { sideGameResult, strokesOffLow, type SideGame, type SideGameResult } from '@/domain/sideGames';
import { todayISO } from '@/lib/format';
import { isLive } from '@/domain/live';
import { buildEventView, type EventData } from '@/state/event-view';
import { courseCollection, type CourseCollection, type ItemState } from '@/domain/collection';
import { careerStats, summarizeRound, type CareerStats, type HoleLayout, type RoundSummary } from '@/domain/stats';
import { countsForStats, roundGroupKey, roundOwner, type Comment, type Course, type CourseSummary, type HoleScore, type Player, type Reaction, type ReactionEmoji, type Round, type SimCourse, type Tier } from '@/domain/types';

/** Everything derived for one player (you or a friend) from their rounds. */
export interface PlayerData {
  player: Player;
  /** Newest first. */
  rounds: Round[];
  courseStats: CareerStats;
  simStats: CareerStats;
  collections: Map<string, CourseCollection>;
  /** The rounds a Framed Scorecard is written from: all of them with Premium, else those from before it ended. */
  framedRounds: RoundSummary[];
  achievements: AchievementState[];
  /** Estimated handicap index from full 18-hole course rounds with a rated tee. */
  handicap: number | null;
  /** Score differential per round id (rated full 18s only). */
  differentials: Map<string, number>;
  coursesPlayed: number;
  collectiblesEarned: number;
}

/** What a single round earned its owner. */
/** A group's side match as the screens show it. */
export interface SideMatchView {
  sm: SideMatch;
  result: SideResult;
  /** Team names, e.g. "You & Mike", "Dana & Chris". */
  names: [string, string];
  /** "You & Mike are 2 up thru 7", "Dana & Chris win 3 & 2", "You & Mike −3 · Dana & Chris −1 thru 7". */
  line: string;
  /** The winner once decided or finished ('halved' on a tie). */
  winner: 0 | 1 | 'halved' | undefined;
  /** Net only: players with no handicap (they play off scratch). */
  noHandicap: string[];
  /** A round in the group is still in progress (the side match can still be changed). */
  open: boolean;
}

/** A group's side game (skins, Stableford, match, nines, Nassau) as the screens show it. */
export interface SideGameView {
  sg: SideGame;
  result: SideGameResult;
  /** The round's hole numbers and pars, in the order `result` lists them. */
  holes: { number: number; par: number }[];
  /** In `sg.players` order. */
  players: Player[];
  /** Gross strokes per player id, per hole (null = not entered). */
  scores: Record<string, (number | null)[]>;
  /** Net only: players with no handicap (they play off scratch). */
  noHandicap: string[];
  /** A round in the group is still in progress (the game can still be changed). */
  open: boolean;
}

export interface RoundEarnings {
  tier: { tier: Tier } | null;
  items: ItemState[];
  /** Badges this round added to (see `earnedBy`): tiers reached and times earned are as of this round. */
  badges: AchievementState[];
  total: number;
}

export interface FeedPost {
  round: Round;
  owner: Player;
  summary: RoundSummary;
  /** Other players on the round. */
  with: Player[];
  earned: RoundEarnings;
  reactions: Reaction[];
  comments: Comment[];
}

export interface AppData extends AppSnapshot {
  ready: boolean;
  /** Search courses on the server (name, town, optional state). Results join courseIndex so tapping one works. */
  searchCourses(query: string): Promise<CourseSummary[]>;
  /** The courses nearest a point (25 by default). They join courseIndex. */
  nearbyCourses(origin: { lat: number; lng: number }): Promise<CourseSummary[]>;
  /** Make sure these courses' summaries are known (e.g. a course linked from a friend's round). */
  loadSummaries(ids: string[]): Promise<void>;
  /** Set when the last load failed (e.g. offline). */
  error: string | null;
  /** True when running on bundled sample data instead of Supabase. */
  offline: boolean;
  /**
   * You have Premium (docs/plan/premium.md). Gates *starting* side matches and leagues, extra stats windows, the
   * Framed Scorecard; never joining or playing. The offline demo has everything.
   */
  premium: boolean;
  /** Your Premium details: when it ends and where it came from (the preview checkout, a tester grant, …). */
  premiumStatus: PremiumStatus;
  /** Your trading cards, one per course, set and variant, oldest first. `copies` counts only opened packs. */
  cards: CourseCard[];
  /** Your card packs, opened or still sealed. */
  packs: CardPackRecord[];
  /** Set awards you've earned, opened or not. */
  awards: SetAward[];
  openAward(id: string): Promise<void>;
  awardCount(id: string): Promise<number>;
  /** Ask the server for the packs your finished rounds have earned; returns all your cards and packs afterwards. */
  claimCards(): Promise<{ cards: CourseCard[]; packs: CardPackRecord[]; awards: SetAward[] }>;
  /** Opened trading cards by id that you may see: friends' showcased cards (the server filters), and your own. */
  showcaseCards(ids: string[]): Promise<CourseCard[]>;
  /** Mark a pack opened. */
  openPack(id: string): Promise<void>;
  circulation(courseId: string, setId: string): Promise<CardCount[]>;
  /** Fetch a friend's whole history, so `playerData(id)` is complete (the launch only loads recent rounds). */
  loadPlayer(id: string): Promise<void>;
  /** A friend's opened trading cards, once `loadPlayer` has run. */
  playerCards(id: string): CourseCard[] | undefined;
  /** Preview checkout (no payment yet): Premium for a month or a year; and ending it again. */
  claimPremium(plan: 'monthly' | 'yearly'): Promise<string | null>;
  endPremium(): Promise<void>;
  /** Summary of every round (yours and friends'), for the round's owner. */
  summaries: Map<string, RoundSummary>;
  /** Your rounds, newest first. */
  roundsByDate: Round[];
  courseStats: CareerStats;
  simStats: CareerStats;
  collections: Map<string, CourseCollection>;
  achievements: AchievementState[];
  handicap: number | null;
  meData: PlayerData;
  /** Completed rounds from you and your friends, newest first. */
  feed: FeedPost[];
  playerById(id: string): Player | undefined;
  playerData(id: string): PlayerData | undefined;
  /** Any round (yours or a friend's). */
  roundById(id: string): Round | undefined;
  /** Everyone's rounds from the same tee time (see `roundGroupKey`), including this one. */
  roundGroup(round: Round): Round[];
  /** The 2v2 best-ball side match on this round's group, worked out from everyone's scores (or undefined). */
  sideMatchFor(round: Round): SideMatchView | undefined;
  sideGameFor(round: Round): SideGameView | undefined;
  /** Add or change a group's side match (while a round in the group is in progress). */
  setSideMatch(sm: SideMatch): Promise<void>;
  removeSideMatch(groupKey: string): Promise<void>;
  setSideGame(sg: SideGame): Promise<void>;
  removeSideGame(groupKey: string): Promise<void>;
  earnedInRound(round: Round): RoundEarnings;
  layoutFor(round: Round): HoleLayout | undefined;
  /** Full scorecard when loaded (see `useCourse` / `loadCourses`). */
  courseById(id: string): Course | undefined;
  /** Lightweight listing for any course in the database. */
  courseSummary(id: string): CourseSummary | undefined;
  /** Load full scorecards for these courses (no-op for ones already loaded). */
  loadCourses(ids: string[]): Promise<void>;
  simCourseById(id: string): SimCourse | undefined;
  /** Display name for a round's course (real or sim). */
  roundCourseName(round: Round): string;
  saveRound(round: Round): Promise<void>;
  /** Save several rounds at once (a group on one phone), then refresh once. */
  saveRounds(rounds: Round[], opts?: { holes?: number[] }): Promise<void>;
  /** Shared scoring: write holes on a round you're playing but don't own (while it's in progress). */
  saveHoleScores(round: Round, holes: { hole: number; score: HoleScore | null }[]): Promise<void>;
  /** Offline-safe saves for the course: applied at once, uploaded in the background with retries. */
  queueRounds(rounds: Round[], opts?: { holes?: number[] }): Promise<void>;
  queueHoleScores(round: Round, holes: { hole: number; score: HoleScore | null }[]): Promise<void>;
  /** Saves waiting to upload, and whether the last try failed (no signal). */
  sync: SyncStatus;
  retrySync(): void;
  /** Hide a refused-save notice. */
  dismissSyncNotice(id: string): void;
  deleteRound(id: string): Promise<void>;
  updateProfile(changes: ProfileChanges): Promise<void>;
  /** Set your profile photo from a small JPEG (base64), or remove it with null. */
  setAvatar(jpegBase64: string | null): Promise<void>;
  toggleWishlist(courseId: string): Promise<void>;
  /** Flag something off about a course's data (reviewed with npm run db:reports). */
  reportCourse(report: CourseReport): Promise<void>;
  react(roundId: string, emoji: ReactionEmoji): Promise<void>;
  addComment(roundId: string, text: string): Promise<void>;
  /** Offline demo only. */
  resetToSample?(): Promise<void>;
  clearRounds(): Promise<void>;
  /** Refetch everything from the server (pull to refresh). */
  refresh(): Promise<void>;
  /** Refetch one group's rounds (live scores on the play screen). */
  refreshGroup(groupKey: string): Promise<void>;
  roundFollow(roundId: string): Promise<FollowLevel | null>;
  setRoundFollow(roundId: string, level: FollowLevel | null): Promise<void>;
  searchPlayers(query: string): Promise<Player[]>;
  sendFriendRequest(playerId: string): Promise<void>;
  respondToRequest(playerId: string, accept: boolean): Promise<void>;
  removeFriend(playerId: string): Promise<void>;
  blockPlayer(playerId: string): Promise<void>;
  unblockPlayer(playerId: string): Promise<void>;
  report(report: PlayerReport): Promise<void>;
  createEvent(input: NewEvent): Promise<string>;
  joinEvent(code: string): Promise<string>;
  respondToEvent(eventId: string, accept: boolean): Promise<void>;
  inviteToEvent(eventId: string, playerIds: string[]): Promise<void>;
  leaveEvent(eventId: string): Promise<void>;
  deleteEvent(eventId: string): Promise<void>;
  setPairings(eventRoundId: string, pairs: [string, string][]): Promise<void>;
  updateEvent(eventId: string, changes: { name?: string; format?: EventFormat }): Promise<void>;
  updateEventRound(eventRoundId: string, changes: EventRoundChanges): Promise<void>;
  addEventRound(eventId: string, round: NewEventRound): Promise<void>;
  deleteEventRound(eventRoundId: string): Promise<void>;
}

const Ctx = createContext<AppData | null>(null);
/** How many courses are shown as nearest to you. */
const NEARBY_COUNT = 25;

const EMPTY: AppSnapshot = {
  me: { id: 'me', name: '', initials: '', isMe: true }, friends: [], others: [], requests: { incoming: [], outgoing: [] }, blocked: [],
  courseIndex: [], courses: [], simCourses: [], rounds: [], friendRounds: [], wishlist: [], social: { reactions: {}, comments: {} },
  events: [], eventMembers: [], eventRounds: [], eventMatches: [], sideMatches: [], sideGames: [],
};

const byNewest = (a: Round, b: Round) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);

/** 9-hole courses play as 18 virtual holes when you go around twice; worked out once per loaded course. */
const layoutCache = new WeakMap<Course, HoleLayout>();
function playableOf(c: Course | undefined): HoleLayout | undefined {
  if (!c) return undefined;
  let l = layoutCache.get(c);
  if (!l) { l = playLayout(c); layoutCache.set(c, l); }
  return l;
}

/** Round summaries, reused while the round and its layout are unchanged (rounds are never edited in place). */
const summaryCache = new WeakMap<Round, { layout: HoleLayout; owner: string; summary: RoundSummary }>();
function summaryOf(r: Round, layout: HoleLayout): RoundSummary {
  const owner = roundOwner(r);
  const hit = summaryCache.get(r);
  if (hit && hit.layout === layout && hit.owner === owner) return hit.summary;
  const summary = summarizeRound(r, layout, owner);
  summaryCache.set(r, { layout, owner, summary });
  return summary;
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  // One repository per signed-in user: Supabase when configured, the local demo otherwise.
  const repo = useMemo<Repository | null>(() => {
    if (!auth.userId) return null;
    return supabase ? new SupabaseRepository(supabase, auth.userId) : new LocalRepository();
  }, [auth.userId]);
  const [snap, setSnap] = useState<AppSnapshot>(EMPTY);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadedAt = useRef(0);
  // Friends' full histories, fetched when you look at them. Kept beside the snapshot, so a refresh doesn't drop them.
  const [histories, setHistories] = useState<Record<string, { rounds: Round[]; cards: CourseCard[] }>>({});
  // Courses found after launch (search, nearby, a linked course) join the list the app knows about.
  const learnCourses = useCallback((list: CourseSummary[]) => {
    if (!list.length) return;
    setSnap((s) => {
      const have = new Set(s.courseIndex.map((c) => c.id));
      const fresh = list.filter((c) => !have.has(c.id));
      if (!fresh.length) return s;
      return { ...s, courseIndex: [...s.courseIndex, ...fresh].sort((a, b) => a.name.localeCompare(b.name)) };
    });
  }, []);
  const searchCourses = useCallback(async (query: string) => {
    if (!repo) return [];
    const found = await repo.searchCourses(query);
    learnCourses(found);
    return found;
  }, [repo, learnCourses]);
  const nearbyCourses = useCallback(async (origin: { lat: number; lng: number }) => {
    if (!repo) return [];
    try {
      const found = await repo.nearbyCourses(origin, NEARBY_COUNT);
      learnCourses(found);
      return found;
    } catch {
      return []; // no signal: the list keeps what's already on the phone
    }
  }, [repo, learnCourses]);
  const loadSummaries = useCallback(async (ids: string[]) => {
    if (!repo) return;
    learnCourses(await repo.courseSummaries(ids));
  }, [repo, learnCourses]);
  const loadPlayer = useCallback(async (id: string) => {
    if (!repo) return;
    try {
      const history = await repo.playerHistory(id);
      const ids = [...new Set([...history.rounds.map((r) => r.courseId), ...history.cards.map((c) => c.courseId)])];
      learnCourses(await repo.courseSummaries(ids));
      await repo.loadCourses(ids);
      setSnap(await repo.load());
      setHistories((h) => ({ ...h, [id]: history }));
    } catch {
      // Best effort: the profile still shows what was loaded at launch.
    }
  }, [repo, learnCourses]);
  const reload = useCallback(async (force = false) => {
    if (!repo) return;
    try {
      setSnap(await repo.load(force));
      loadedAt.current = Date.now();
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReady(true);
    }
  }, [repo]);

  // New user (sign in / out): start from empty and load their data.
  const [loadedFor, setLoadedFor] = useState<Repository | null>(null);
  if (loadedFor !== repo) {
    setLoadedFor(repo);
    setSnap(EMPTY);
    setReady(false);
  }
  // First load for this user. If the user changes (sign out / in) before it finishes, its result is dropped so one
  // account's data never lands on another's screen.
  useEffect(() => {
    if (!repo) return;
    let current = true;
    let fresh = false;
    // What this phone saw last time shows at once (instant launch, and offline launches keep your data); the fresh
    // load replaces it when it arrives.
    repo.cachedSnapshot?.().then((saved) => {
      if (!current || fresh || !saved) return;
      setSnap(saved);
      setReady(true);
    });
    repo.load()
      .then((s) => {
        fresh = true;
        if (!current) return;
        setSnap(s);
        loadedAt.current = Date.now();
        setError(null);
      })
      .catch((e) => { if (current) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (current) setReady(true); });
    return () => { current = false; };
  }, [repo]);

  // Outbox status for the "Offline · will sync" indicator; when uploads finish, pick up the server's copy.
  const [sync, setSync] = useState<SyncStatus>({ pending: 0, failing: false, rejected: [] });
  useEffect(() => {
    if (!repo) return;
    return repo.onOutboxChange(() => {
      const st = repo.outboxStatus();
      setSync((prev) => (prev.pending === st.pending && prev.failing === st.failing && prev.rejected === st.rejected ? prev : st));
      // Show the phone's copy (server-confirmed holes plus anything still queued).
      repo.load().then(setSnap).catch(() => {});
    });
  }, [repo]);
  // A background refresh (after accepting a friend, joining an event…) finished: show its result.
  useEffect(() => {
    if (!repo?.onSnapshotChange) return;
    return repo.onSnapshotChange(() => { repo.load().then(setSnap).catch(() => {}); });
  }, [repo]);
  // Back on screen: try to upload anything still waiting.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') void repo?.flushOutbox(); });
    return () => sub.remove();
  }, [repo]);

  // Coming back to the app after a minute or more: refetch quietly, so friends' rounds, requests and schedule
  // changes are there without pulling to refresh.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && loadedAt.current && Date.now() - loadedAt.current > 60_000) reload(true);
    });
    return () => sub.remove();
  }, [reload]);

  // Each part of the derived data rebuilds only when the data it reads changes. Reactions, comments, cards and course
  // search results don't redo anyone's stats; a group refresh re-summarises only the rounds that changed.
  const {
    courses, simCourses, rounds: myRounds, friendRounds, me, friends, others,
    events, eventMembers, eventRounds, eventMatches, sideMatches: sideMatchList, sideGames: sideGameList, social, courseIndex, blocked,
  } = snap;
  const premiumEnded = snap.premiumStatus?.ended;
  const indexMap = useMemo(() => new Map(courseIndex.map((c) => [c.id, c])), [courseIndex]);

  const core = useMemo(() => {
    const courseMap = new Map(courses.map((c) => [c.id, c]));
    const simMap = new Map(simCourses.map((c) => [c.id, c]));
    const players = new Map([me, ...friends, ...others, ...(blocked ?? [])].map((p) => [p.id, p]));
    // A sim round is on a sim course or on a real course played on the simulator. 9-hole courses play as 18 virtual
    // holes when you go around twice (see domain/layout).
    const layoutFor = (r: Round): HoleLayout | undefined => (r.kind === 'sim' ? simMap.get(r.courseId) ?? playableOf(courseMap.get(r.courseId)) : playableOf(courseMap.get(r.courseId)));
    const recent = new Set(friendRounds.map((r) => r.id));
    const older = Object.values(histories).flatMap((h) => h.rounds).filter((r) => !recent.has(r.id) && r.ownerId !== me.id);
    const allRounds = [...myRounds, ...friendRounds, ...older];
    const roundMap = new Map(allRounds.map((r) => [r.id, r]));
    const groups = new Map<string, Round[]>();
    for (const r of allRounds) groups.set(roundGroupKey(r), [...(groups.get(roundGroupKey(r)) ?? []), r]);
    const roundGroup = (round: Round) => groups.get(roundGroupKey(round)) ?? [round];

    const summaries = new Map<string, RoundSummary>();
    for (const r of allRounds) {
      const layout = layoutFor(r);
      if (layout) summaries.set(r.id, summaryOf(r, layout));
    }

    // Everyone's completed, non-scramble rounds in a round's group (for group badges like Choke Artist).
    const groupOf = (roundId: string) => {
      const r = roundMap.get(roundId);
      return r ? roundGroup(r).map((x) => summaries.get(x.id)).filter((s): s is RoundSummary => !!s && s.isComplete && s.kind === 'course') : [];
    };
    const doneOf = (rounds: Round[]) => rounds.map((r) => summaries.get(r.id)).filter((s): s is RoundSummary => !!s && s.isComplete && s.kind !== 'scramble');

    // A player's stats, collections, handicap and badges (all but the ones that need other players' data, below).
    const buildPlayer = (player: Player): PlayerData => {
      const rounds = allRounds.filter((r) => roundOwner(r) === player.id).sort(byNewest);
      // Scrambles are shown but never counted: no stats, collectibles, badges or handicap.
      const done = doneOf(rounds);
      // Only your own end date is readable, so a friend whose Premium ended just shows as not Premium.
      const kept = player.isMe && !player.premium && premiumEnded ? done.filter((s) => (roundMap.get(s.roundId)?.completedAt ?? s.date) <= premiumEnded) : [];
      const collections = new Map(courses.map((c) => [c.id, courseCollection(c, done, TIERS, collectiblesForCourse(c), !!player.premium, kept)]));
      const differentials = new Map<string, number>();
      for (const r of [...rounds].reverse()) {
        const s = summaries.get(r.id);
        const course = r.kind === 'course' && countsForStats(r) ? courseMap.get(r.courseId) : undefined;
        const tee = course?.tees.find((t) => t.id === r.teeId);
        const rating = course && tee ? ratingFor(tee, 18, course.holes.length) : undefined;
        if (s?.isFull18 && rating) differentials.set(r.id, scoreDifferential(s.strokes, rating.rating, rating.slope));
      }
      const cols = [...collections.values()];
      return {
        player,
        rounds,
        courseStats: careerStats(done.filter((s) => s.kind === 'course')),
        simStats: careerStats(done.filter((s) => s.kind === 'sim')),
        collections,
        framedRounds: player.premium ? done : kept,
        achievements: evaluateAchievements(ACHIEVEMENTS, done, { courses, simCourses, tiers: TIERS, setFor: collectiblesForCourse, groupOf, premium: !!player.premium }),
        handicap: handicapIndex([...differentials.values()]),
        differentials,
        coursesPlayed: cols.filter((c) => c.played).length,
        collectiblesEarned: cols.reduce((n, c) => n + c.earnedCount, 0),
      };
    };

    // Built the first time someone's data is asked for (a friend's profile, a feed post being shown), then kept.
    const baseCache = new Map<string, PlayerData | null>();
    const baseData = (id: string): PlayerData | undefined => {
      if (!baseCache.has(id)) {
        const p = players.get(id);
        baseCache.set(id, p ? buildPlayer(p) : null);
      }
      return baseCache.get(id) ?? undefined;
    };

    // Side match (2v2 best ball) for a round's group: team names, the result, and whose ball counts on each hole.
    const sideMatches = new Map(sideMatchList.map((m) => [m.groupKey, m]));
    const sideMatchFor = (round: Round): SideMatchView | undefined => {
      const sm = sideMatches.get(roundGroupKey(round));
      if (!sm) return undefined;
      const group = roundGroup(round);
      const layout = layoutFor(round);
      const holes = round.holeNumbers.map((n) => layout?.holes.find((h) => h.number === n)).filter((h): h is NonNullable<typeof h> => !!h);
      const pars = holes.map((h) => h.par);
      const course = round.kind === 'course' || round.kind === 'sim' ? courseMap.get(round.courseId) : undefined;
      const noHandicap: string[] = [];
      const cards: SideCard[] = [...sm.teams[0], ...sm.teams[1]].map((pid) => {
        const r = group.find((g) => roundOwner(g) === pid && g.format !== 'scramble');
        const own = r?.scores[roundOwner(r)] ?? [];
        // Line their card up with this round's holes.
        const scores = round.holeNumbers.map((n) => {
          const i = r ? r.holeNumbers.indexOf(n) : -1;
          return i >= 0 ? own[i]?.strokes ?? null : null;
        });
        let strokes: number[] | undefined;
        if (sm.basis === 'net') {
          const index = baseData(pid)?.handicap ?? null;
          const tee = course?.tees.find((t) => t.id === (r?.teeId ?? round.teeId));
          if (index === null || !tee) noHandicap.push(pid);
          const ch = index !== null && tee ? courseHandicap(index, tee, { allowance: SIDE_MATCH_ALLOWANCE, holesPlayed: holes.length, courseHoles: course?.holes.length }) : 0;
          const per = strokesPerHole(ch, holes);
          strokes = holes.map((h) => per.get(h.number) ?? 0);
        }
        return { playerId: pid, scores, strokes };
      });
      const teamRounds = group.filter((g) => [...sm.teams[0], ...sm.teams[1]].includes(roundOwner(g)));
      const final = teamRounds.length > 0 && teamRounds.every((g) => g.status === 'complete');
      const result = sideMatchResult(sm, cards, pars, final);
      const name = (pid: string) => (pid === me.id ? 'You' : players.get(pid)?.name.split(' ')[0] ?? 'Player');
      const teamName = (t: 0 | 1) => {
        const [a, b] = sm.teams[t].map(name);
        return b === 'You' ? `You & ${a}` : `${a} & ${b}`;
      };
      const names: [string, string] = [teamName(0), teamName(1)];
      return {
        sm, result, names, line: sideMatchLine(result, names[0], names[1]), winner: sideMatchWinner(result),
        noHandicap: noHandicap.map(name), open: group.some((g) => g.status === 'active'),
      };
    };

    // Side game for a round's group, worked out from each player's own card.
    const sideGames = new Map(sideGameList.map((g) => [g.groupKey, g]));
    const sideGameFor = (round: Round): SideGameView | undefined => {
      const sg = sideGames.get(roundGroupKey(round));
      if (!sg) return undefined;
      const group = roundGroup(round);
      const layout = layoutFor(round);
      const holes = round.holeNumbers.map((n) => layout?.holes.find((h) => h.number === n)).filter((h): h is NonNullable<typeof h> => !!h);
      const course = round.kind === 'course' || round.kind === 'sim' ? courseMap.get(round.courseId) : undefined;
      const noHandicap: string[] = [];
      const scores: Record<string, (number | null)[]> = {};
      const theirs = sg.players.map((pid) => group.find((g) => roundOwner(g) === pid && g.format !== 'scramble'));
      // Net: course handicap per player; head-to-head games then play off the lowest.
      const handicaps = sg.players.map((pid, i) => {
        if (sg.basis !== 'net') return 0;
        const index = baseData(pid)?.handicap ?? null;
        const tee = course?.tees.find((t) => t.id === (theirs[i]?.teeId ?? round.teeId));
        if (index === null || !tee) { noHandicap.push(players.get(pid)?.name.split(' ')[0] ?? 'Player'); return 0; }
        return courseHandicap(index, tee, { allowance: 100, holesPlayed: holes.length, courseHoles: course?.holes.length });
      });
      const low = strokesOffLow(sg.game) ? Math.min(...handicaps) : 0;
      const cards: SideCard[] = sg.players.map((pid, k) => {
        const r = theirs[k];
        const own = r?.scores[roundOwner(r)] ?? [];
        scores[pid] = round.holeNumbers.map((n) => {
          const i = r ? r.holeNumbers.indexOf(n) : -1;
          return i >= 0 ? own[i]?.strokes ?? null : null;
        });
        const per = sg.basis === 'net' ? strokesPerHole(handicaps[k] - low, holes) : undefined;
        return { playerId: pid, scores: scores[pid], strokes: per ? holes.map((h) => per.get(h.number) ?? 0) : undefined };
      });
      const inGame = theirs.filter((r) => !!r);
      const final = inGame.length > 0 && inGame.every((r) => r!.status === 'complete');
      return {
        sg, scores, noHandicap, holes: holes.map((h) => ({ number: h.number, par: h.par })),
        result: sideGameResult(sg, cards, holes.map((h) => h.par), final),
        players: sg.players.map((pid) => players.get(pid) ?? { ...me, id: pid, name: 'Player', avatarUrl: undefined }),
        open: group.some((g) => g.status === 'active'),
      };
    };

    // Badges that need other players' handicaps: best-ball feats (net matches) and tournament / league results.
    const sideFeat = (roundId: string) => {
      const r = roundMap.get(roundId);
      const view = r ? sideMatchFor(r) : undefined;
      if (!r || !view || !view.result.final) return undefined;
      const pid = roundOwner(r);
      const team = sideTeamOf(view.sm, pid);
      if (team === undefined) return undefined;
      const holes = view.result.holes;
      const counted = holes.filter((h) => h.winner !== null && h.counting[team].includes(pid)).length;
      // Won on the 18th: an 18-hole match play win that wasn't settled before the last hole.
      const upBefore = holes.slice(0, -1).reduce((up, h) => up + (h.winner === team ? 1 : h.winner === 1 - team ? -1 : 0), 0);
      const clutch = view.sm.format === 'match' && holes.length === 18 && view.winner === team && Math.abs(upBefore) <= 1;
      return { counted, clutch };
    };
    // Tournament and league results, worked out once when a player's full badges are first needed.
    const featsCache = new Map<'all', Map<string, { champion: string[]; commissioner: string[] }>>();
    const eventFeatsOf = (pid: string) => {
      if (!featsCache.has('all')) {
        const feats = new Map<string, { champion: string[]; commissioner: string[] }>();
        const featsOf = (id: string) => {
          if (!feats.has(id)) feats.set(id, { champion: [], commissioner: [] });
          return feats.get(id)!;
        };
        const eventData: EventData = {
          eventMembers, eventRounds, eventMatches, rounds: myRounds, friendRounds,
          me, summaries, playerById: (id) => players.get(id), playerData: baseData,
          // Results don't need course names.
          courseById: (id) => courseMap.get(id), courseSummary: () => undefined,
        };
        const today = todayISO();
        for (const event of events) {
          if (event.kind === 'outing') continue;
          const view = buildEventView(eventData, event);
          const played = view.rounds.filter((r) => r.linked.size > 0);
          if (!played.length) continue;
          // A league the organizer ran to the end of its season (Commissioner), on their last round in it.
          if (event.kind === 'league') {
            const r = seasonOver(event, today) ? [...played].reverse().map((x) => x.linked.get(event.organizerId)).find((x): x is Round => !!x) : undefined;
            if (r) featsOf(event.organizerId).commissioner.push(r.id);
            continue;
          }
          // A finished tournament (every scheduled round in the past): the winner's last round in it (Champion).
          if (view.rounds.some((r) => r.status !== 'past')) continue;
          const lastRoundOf = (id: string) => [...played].reverse().map((r) => r.linked.get(id)).find((r): r is Round => !!r);
          if (event.kind === 'tournament') {
            const top = (view.season ?? view.leaderboard ?? view.matchTable ?? []).filter((row) => row.position === 1).map((row) => row.playerId);
            for (const id of top) { const r = lastRoundOf(id); if (r) featsOf(id).champion.push(r.id); }
          }
        }
        featsCache.set('all', feats);
      }
      return featsCache.get('all')!.get(pid);
    };
    const lateDefs = ACHIEVEMENTS.filter((d) => d.rule.type === 'sideMatch' || d.rule.type === 'eventFeat');
    const fullCache = new Map<string, PlayerData | null>();
    const playerData = (id: string): PlayerData | undefined => {
      if (!fullCache.has(id)) {
        const pd = baseData(id);
        if (!pd) {
          fullCache.set(id, null);
        } else {
          const late = evaluateAchievements(lateDefs, doneOf(pd.rounds), {
            courses, simCourses, tiers: TIERS, setFor: collectiblesForCourse, premium: !!pd.player.premium, sideFeat, eventFeats: eventFeatsOf(id),
          });
          const byId = new Map(late.map((a) => [a.def.id, a]));
          fullCache.set(id, { ...pd, achievements: pd.achievements.map((a) => byId.get(a.def.id) ?? a) });
        }
      }
      return fullCache.get(id) ?? undefined;
    };
    const meData = playerData(me.id)!;

    const earnedInRound = (round: Round): RoundEarnings => {
      const pd = playerData(roundOwner(round));
      const col = pd && round.kind === 'course' ? pd.collections.get(round.courseId) : undefined;
      const tier = col?.tier?.roundId === round.id ? { tier: col.tier.tier } : null;
      const items = col?.items.filter((i) => i.roundId === round.id && !(tier && i.def.kind === 'ball-marker')) ?? [];
      const badges = (pd?.achievements ?? []).flatMap((a) => earnedBy(a, round.id) ?? []);
      return { tier, items, badges, total: items.length + badges.length + (tier ? 1 : 0) };
    };

    return {
      allRounds,
      players,
      courseMap,
      simMap,
      sideMatchFor,
      sideGameFor,
      summaries,
      roundsByDate: meData.rounds,
      courseStats: meData.courseStats,
      simStats: meData.simStats,
      collections: meData.collections,
      achievements: meData.achievements,
      handicap: meData.handicap,
      meData,
      playerById: (id: string) => players.get(id),
      playerData,
      roundById: (id: string) => roundMap.get(id),
      roundGroup,
      earnedInRound,
      layoutFor,
      courseById: (id: string) => courseMap.get(id),
      simCourseById: (id: string) => simMap.get(id),
    };
  }, [courses, simCourses, myRounds, friendRounds, me, friends, others, blocked, events, eventMembers, eventRounds, eventMatches, sideMatchList, sideGameList, premiumEnded, histories]);

  // The feed: friends' rounds being played right now, then completed rounds, newest first. What each round earned is
  // worked out only when its post is shown.
  const feed = useMemo<FeedPost[]>(() => {
    const { allRounds, players, summaries, roundGroup, earnedInRound } = core;
    return allRounds
      .filter((r) => r.status === 'complete' || (roundOwner(r) !== me.id && r.scoredBy !== me.id && isLive(r, todayISO())))
      .sort((a, b) => Number(b.status === 'active') - Number(a.status === 'active') || byNewest(a, b))
      .flatMap((round) => {
        const owner = players.get(roundOwner(round));
        const summary = summaries.get(round.id);
        // A live round shows once its first score is in.
        if (!owner || !summary || (round.status === 'active' && !summary.holesPlayed)) return [];
        let earned: RoundEarnings | undefined;
        return [{
          round,
          owner,
          summary,
          // Tagged players plus anyone who logged their own round in the same group.
          with: [...new Set([...round.playerIds, ...roundGroup(round).map(roundOwner)])]
            .filter((id) => id !== owner.id)
            .map((id) => players.get(id))
            .filter((p): p is Player => !!p),
          get earned() { return (earned ??= earnedInRound(round)); },
          reactions: social.reactions[round.id] ?? [],
          comments: social.comments[round.id] ?? [],
        }];
      });
  }, [core, social, me.id]);

  const derived = useMemo(() => {
    const { allRounds: _allRounds, players: _players, courseMap, simMap, ...pub } = core;
    return {
      ...pub,
      feed,
      courseSummary: (id: string) => indexMap.get(id),
      roundCourseName: (r: Round) => (simMap.get(r.courseId) ?? courseMap.get(r.courseId) ?? indexMap.get(r.courseId))?.name ?? 'Unknown course',
    };
  }, [core, feed, indexMap]);

  // The repository changes its copy before sending: show that now, then again once the server has answered (which also
  // puts it back if the server said no).
  const atOnce = useCallback(async (write: Promise<void>) => {
    await reload();
    try {
      await write;
    } finally {
      await reload();
    }
  }, [reload]);

  const value = useMemo<AppData>(() => ({
    ...snap,
    ...derived,
    ready,
    searchCourses,
    nearbyCourses,
    loadSummaries,
    error,
    offline: auth.offline,
    premium: !!snap.me.premium,
    premiumStatus: snap.premiumStatus ?? { active: !!snap.me.premium },
    cards: withOpenedCopies(snap.cards ?? [], snap.packs ?? []),
    packs: snap.packs ?? [],
    awards: snap.awards ?? [],
    openAward: async (id) => {
      await repo!.openAward(id);
      setSnap((s) => ({ ...s, awards: (s.awards ?? []).map((a) => (a.awardId === id ? { ...a, openedAt: a.openedAt ?? new Date().toISOString() } : a)) }));
    },
    awardCount: async (id) => repo!.awardCount(id),
    showcaseCards: (ids) => repo!.showcaseCards(ids),
    loadPlayer,
    playerCards: (id) => histories[id]?.cards,
    claimCards: async () => { const all = await repo!.claimCards(); setSnap((s) => ({ ...s, ...all })); return all; },
    circulation: async (courseId, setId) => repo!.circulation(courseId, setId),
    openPack: async (id) => {
      await repo!.openPack(id);
      setSnap((s) => {
        const at = new Date().toISOString();
        const pack = s.packs?.find((p) => p.id === id);
        return {
          ...s,
          packs: (s.packs ?? []).map((p) => (p.id === id ? { ...p, openedAt: p.openedAt ?? at } : p)),
          cards: (s.cards ?? []).map((x) => (x.id === pack?.cardId || x.id === pack?.insertCardId ? { ...x, openedAt: x.openedAt ?? at } : x)),
        };
      });
      // Opening it may have finished a set: the server says.
      void repo!.claimCards().then((all) => setSnap((s) => ({ ...s, awards: all.awards }))).catch(() => {});
    },
    claimPremium: async (plan) => { const until = await repo!.claimPremium(plan); await reload(); return until; },
    endPremium: async () => { await repo!.endPremium(); await reload(); },
    saveRound: async (r) => { await repo!.saveRound(r); await reload(); },
    saveRounds: async (rs, opts) => { await Promise.all(rs.map((r) => repo!.saveRound(r, opts))); await reload(); },
    saveHoleScores: async (r, holes) => { await repo!.saveHoleScores(r, holes); await reload(); },
    queueRounds: async (rs, opts) => {
      let next: AppSnapshot | undefined;
      for (const r of rs) next = await repo!.queueRound(r, opts);
      if (next) setSnap(next);
    },
    queueHoleScores: async (r, holes) => { setSnap(await repo!.queueHoleScores(r, holes)); },
    sync,
    retrySync: () => { void repo?.flushOutbox(); },
    dismissSyncNotice: (id) => repo?.dismissSyncNotice(id),
    updateProfile: async (changes) => { await repo!.updateProfile(changes); await reload(); },
    setAvatar: async (jpegBase64) => { await repo!.setAvatar(jpegBase64); await reload(); },
    deleteRound: async (id) => { await repo!.deleteRound(id); await reload(); },
    toggleWishlist: async (id) => {
      const next = snap.wishlist.includes(id) ? snap.wishlist.filter((x) => x !== id) : [...snap.wishlist, id];
      await atOnce(repo!.setWishlist(next));
    },
    reportCourse: (report) => repo!.reportCourse(report),
    react: (roundId, emoji) => atOnce(repo!.react(roundId, emoji)),
    addComment: (roundId, text) => atOnce(repo!.addComment(roundId, text)),
    resetToSample: repo?.resetToSample ? async () => { await repo.resetToSample!(); await reload(); } : undefined,
    clearRounds: async () => { await repo!.clearRounds(); await reload(); },
    refresh: () => reload(true),
    refreshGroup: async (key) => {
      if (!repo) return;
      try {
        setSnap(await repo.refreshGroup(key));
      } catch {
        // Live scores are best effort; the next tick tries again.
      }
    },
    roundFollow: async (id) => (repo ? repo.roundFollow(id) : null),
    setRoundFollow: async (id, level) => { await repo?.setRoundFollow(id, level); },
    setSideMatch: async (sm) => { await repo!.setSideMatch(sm); await reload(); },
    removeSideMatch: async (key) => { await repo!.removeSideMatch(key); await reload(); },
    setSideGame: async (sg) => { await repo!.setSideGame(sg); await reload(); },
    removeSideGame: async (key) => { await repo!.removeSideGame(key); await reload(); },
    loadCourses: async (ids) => { await repo!.loadCourses(ids); await reload(); },
    searchPlayers: (q) => repo!.searchPlayers(q),
    sendFriendRequest: async (id) => { await repo!.sendFriendRequest(id); await reload(); },
    respondToRequest: async (id, accept) => { await repo!.respondToRequest(id, accept); await reload(); },
    removeFriend: async (id) => { await repo!.removeFriend(id); await reload(); },
    // A full re-read: their rounds, comments and reactions change with it.
    blockPlayer: async (id) => { await repo!.blockPlayer(id); await reload(true); },
    unblockPlayer: async (id) => { await repo!.unblockPlayer(id); await reload(true); },
    report: (r) => repo!.report(r),
    createEvent: async (input) => { const id = await repo!.createEvent(input); await reload(); return id; },
    joinEvent: async (code) => { const id = await repo!.joinEvent(code); await reload(); return id; },
    respondToEvent: async (id, accept) => { await repo!.respondToEvent(id, accept); await reload(); },
    inviteToEvent: async (id, ids) => { await repo!.inviteToEvent(id, ids); await reload(); },
    leaveEvent: async (id) => { await repo!.leaveEvent(id); await reload(); },
    deleteEvent: async (id) => { await repo!.deleteEvent(id); await reload(); },
    setPairings: async (id, pairs) => { await repo!.setPairings(id, pairs); await reload(); },
    updateEvent: async (id, changes) => { await repo!.updateEvent(id, changes); await reload(); },
    updateEventRound: async (id, changes) => { await repo!.updateEventRound(id, changes); await reload(); },
    addEventRound: async (id, round) => { await repo!.addEventRound(id, round); await reload(); },
    deleteEventRound: async (id) => { await repo!.deleteEventRound(id); await reload(); },
  }), [snap, derived, ready, error, auth.offline, repo, reload, atOnce, sync, searchCourses, nearbyCourses, loadSummaries, loadPlayer, histories]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData must be used inside AppDataProvider');
  return v;
}

/**
 * Full scorecard for a course, loading it on demand the first time it's needed.
 * `loading` is true while fetching; `missing` when the id isn't a known course.
 */
export function useCourse(id: string | undefined): { course: Course | undefined; loading: boolean; missing: boolean; retry: () => void } {
  const data = useAppData();
  const course = id ? data.courseById(id) : undefined;
  const known = !!id && (!!course || !!data.courseSummary(id));
  const [failed, setFailed] = useState<string | null>(null);
  const [tried, setTried] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const requested = useRef<string | null>(null);
  const looked = useRef<string | null>(null);
  const { loadSummaries } = data;
  useEffect(() => {
    if (!id || course || !known || requested.current === id) return;
    requested.current = id;
    data.loadCourses([id]).catch(() => setFailed(id));
  }, [id, course, known, data, attempt]);
  // A course this phone hasn't seen yet (e.g. from a friend's round): fetch its summary first.
  useEffect(() => {
    if (!id || known || !data.ready || looked.current === id) return;
    looked.current = id;
    // No answer is not the same as no such course.
    loadSummaries([id]).then(() => setTried(id)).catch(() => setFailed(id));
  }, [id, known, data.ready, loadSummaries, attempt]);
  return {
    course,
    loading: !!id && !course && failed !== id && (known || tried !== id),
    missing: !!id && data.ready && !known && tried === id,
    retry: () => {
      requested.current = null;
      looked.current = null;
      setFailed(null);
      setAttempt((n) => n + 1);
    },
  };
}
