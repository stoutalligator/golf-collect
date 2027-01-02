/**
 * Repository backed by Supabase. Same interface as the local demo repository, so screens don't change.
 *
 * Reads: one load (courses, your profile, friendships, every round you can see, reactions, comments,
 * wishlist); row-level security decides what "can see" means. The result is cached; writes go to Supabase
 * and patch the cache, so per-hole saves don't re-download everything. `load(true)` refetches.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

import type {
  Comment, Course, CourseAccess, CourseSummary, FairwayResult, GreenResult, HoleScore, Player, Reaction, ReactionEmoji, Round, SimCourse, SocialState, Tee,
} from '@/domain/types';

import type { CompetitionEvent, EventFormat, EventMember, EventRound } from '@/domain/competition';
import { makeJoinCode } from '@/domain/competition';

import { todayISO } from '@/lib/format';
import { nearest } from '@/domain/geo';
import { prefetchCourseArt, setCourseArt, type CourseArtRow } from '@/art/remote';
import { prefetchHoleMaps, setHoleMaps, type HoleMapRow } from '@/data/hole-maps';
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AppSnapshot, CourseReport, EventRoundChanges, NewEvent, NewEventRound, PlayerReport, PremiumStatus, ProfileChanges, Repository, SyncNotice, SyncStatus, FollowLevel } from './repository';
import type { SideGame } from '@/domain/sideGames';
import type { SideMatch } from '@/domain/sideMatch';
import type { SetAward } from '@/domain/awards';
import type { CardCount, CardPackRecord, CourseCard } from '@/domain/cards';
import { parseShowcase } from '@/domain/showcase';

// ── Row shapes (only the columns we read) ───────────────────────────────────

type ProfileRow = {
  id: string; username: string | null; display_name: string; tagline: string | null; avatar_url: string | null;
  home_state: string | null; home_course_id: string | null; created_at: string; is_premium?: boolean;
  home_hero?: string | null; showcase?: unknown;
};
type HoleScoreRow = {
  hole_number: number; strokes: number; putts: number | null; fairway: FairwayResult | null; green?: GreenResult | null; gir: boolean | null;
  penalties: number | null; chips: number | null; sand_shots: number | null; entered_by?: string | null; };
type RoundPlayerRow = { id: string; profile_id: string | null; guest_name: string | null; is_owner: boolean; hole_scores: HoleScoreRow[] };
type CardRow = { id: string; course_id: string; set_id: string; variant: string; earned_at: string; round_id: string | null; opened_at: string | null; copies?: number; serial?: number | null; print_run?: number | null };
const toCard = (c: CardRow): CourseCard => ({
  id: c.id, courseId: c.course_id, setId: c.set_id, variant: c.variant, earnedAt: c.earned_at,
  roundId: c.round_id ?? undefined, openedAt: c.opened_at ?? undefined, copies: c.copies ?? 1, serial: c.serial ?? undefined, printRun: c.print_run ?? undefined,
});

type PackRow = { id: string; course_id: string; set_id: string; round_id: string | null; card_id: string; insert_card_id: string | null; pulled_at: string; opened_at: string | null };
const toPack = (p: PackRow): CardPackRecord => ({
  id: p.id, courseId: p.course_id, setId: p.set_id, roundId: p.round_id ?? undefined, cardId: p.card_id,
  insertCardId: p.insert_card_id ?? undefined, pulledAt: p.pulled_at, openedAt: p.opened_at ?? undefined,
});

type RoundRow = {
  id: string; owner_id: string; kind: 'course' | 'sim'; course_id: string | null; sim_course_id: string | null; tee_id: string | null;
  played_on: string; tee_time: string | null; status: 'active' | 'complete'; hole_numbers: number[]; created_at: string; completed_at: string | null;
  event_round_id: string | null; scored_by: string | null; group_id: string | null; format?: 'individual' | 'scramble'; created_tz_offset_min?: number | null;
  round_players: RoundPlayerRow[];
};

const initialsOf = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

function toPlayer(p: ProfileRow, me: string): Player {
  return {
    id: p.id,
    name: p.display_name,
    initials: initialsOf(p.display_name),
    username: p.username ?? undefined,
    homeState: p.home_state ?? undefined,
    homeCourseId: p.home_course_id ?? undefined,
    tagline: p.tagline ?? undefined,
    avatarUrl: p.avatar_url ?? undefined,
    premium: p.is_premium || undefined,
    homeHero: p.home_hero ?? undefined,
    showcase: parseShowcase(p.showcase),
    memberSince: p.created_at.slice(0, 10),
    isMe: p.id === me,
  };
}

/**
 * The server refused a write for good: row-level security or privileges (42…), integrity (23…) or invalid data
 * (22…). Anything else (no signal, timeouts, an expired session) is worth retrying.
 */
const isRefusal = (e: unknown) => /^(42|23|22)/.test((e as { code?: string } | null)?.code ?? '');

function toHoleScore(h: HoleScoreRow): HoleScore {
  const s: HoleScore = { strokes: h.strokes };
  if (h.putts !== null) s.putts = h.putts;
  if (h.fairway !== null) s.fairway = h.fairway;
  if (h.green) s.green = h.green;
  if (h.gir !== null) s.gir = h.gir;
  if (h.penalties !== null) s.penalties = h.penalties;
  if (h.chips !== null) s.chips = h.chips;
  if (h.sand_shots !== null) s.sandShots = h.sand_shots;
  if (h.entered_by) s.enteredBy = h.entered_by;
  return s;
}

function toRound(r: RoundRow): Round {
  const players = r.round_players.filter((p) => p.profile_id);
  const others = players.filter((p) => p.profile_id !== r.owner_id).map((p) => p.profile_id!);
  const scores: Round['scores'] = {};
  for (const p of players) {
    scores[p.profile_id!] = r.hole_numbers.map((n) => {
      const h = p.hole_scores.find((x) => x.hole_number === n);
      return h ? toHoleScore(h) : null;
    });
  }
  if (!scores[r.owner_id]) scores[r.owner_id] = r.hole_numbers.map(() => null);
  return {
    id: r.id,
    ownerId: r.owner_id,
    kind: r.kind,
    // A sim round points at a sim course or, when a real course was played on the simulator, at that course.
    courseId: (r.kind === 'course' ? r.course_id : r.sim_course_id ?? r.course_id) ?? '',
    teeId: r.tee_id ?? undefined,
    date: r.played_on,
    teeTime: r.tee_time?.slice(0, 5) ?? undefined,
    status: r.status,
    holeNumbers: r.hole_numbers,
    playerIds: [r.owner_id, ...others],
    scores,
    createdAt: r.created_at,
    ...(r.created_tz_offset_min != null ? { tzOffsetMin: r.created_tz_offset_min } : {}),
    completedAt: r.completed_at ?? undefined,
    eventRoundId: r.event_round_id ?? undefined,
    scoredBy: r.scored_by ?? undefined,
    groupId: r.group_id ?? undefined,
    ...(r.format === 'scramble' ? { format: 'scramble' as const } : {}),
  };
}

type CourseRow = {
  id: string; name: string; city: string; street: string | null; state: string; county: string | null; region: string; biome: Course['biome'] | null;
  biome_source: Course['biomeSource'] | null; access: CourseAccess; lat: number; lng: number; website: string | null; architect: string | null;
  year_opened: number | null; description: string; verification_status: Course['verification']['status']; verification_notes: string[];
  tags: string[];
  course_holes: { number: number; par: number; handicap: number }[];
  course_tees: {
    id: string; name: string; par: number; total_yards: number; hole_yardages: number[] | null; sort_order: number;
    rating_men: number | null; slope_men: number | null; rating_women: number | null; slope_women: number | null;
    rated_holes: number | null;
  }[];
  course_sources: { name: string; url: string; license: string | null; checked_on: string }[];
};

function toCourse(c: CourseRow): Course {
  const tees: Tee[] = [...c.course_tees].sort((a, b) => a.sort_order - b.sort_order).map((t) => ({
    id: t.id,
    name: t.name,
    par: t.par,
    totalYards: t.total_yards,
    yardages: t.hole_yardages,
    ...(t.rated_holes === 9 ? { ratedHoles: 9 as const } : {}),
    ratings: {
      ...(t.rating_men !== null && t.slope_men !== null ? { men: { rating: Number(t.rating_men), slope: t.slope_men } } : {}),
      ...(t.rating_women !== null && t.slope_women !== null ? { women: { rating: Number(t.rating_women), slope: t.slope_women } } : {}),
    },
  }));
  return {
    id: c.id,
    name: c.name,
    city: c.city,
    state: c.state,
    street: c.street ?? undefined,
    county: c.county ?? undefined,
    region: c.region,
    biome: c.biome ?? undefined,
    biomeSource: c.biome_source ?? undefined,
    access: c.access,
    location: { lat: c.lat, lng: c.lng },
    website: c.website ?? undefined,
    architect: c.architect ?? undefined,
    yearOpened: c.year_opened ?? undefined,
    description: c.description,
    holes: [...c.course_holes].sort((a, b) => a.number - b.number),
    tees,
    verification: {
      status: c.verification_status,
      sources: c.course_sources.map((s) => ({ name: s.name, url: s.url, checked: s.checked_on, license: s.license ?? undefined })),
      notes: c.verification_notes,
    },
    tags: c.tags.length ? c.tags : undefined,
  };
}

type IndexRow = {
  id: string; name: string; city: string; street: string | null; state: string; county: string | null; region: string; access: CourseAccess;
  lat: number; lng: number; par: number | null; hole_count: number | null;
};

const toSummary = (c: IndexRow): CourseSummary => ({
  id: c.id, name: c.name, city: c.city, street: c.street ?? undefined, state: c.state, county: c.county ?? undefined, region: c.region, access: c.access,
  location: { lat: c.lat, lng: c.lng }, par: c.par ?? 0, holeCount: c.hole_count ?? 18,
});

type EventRow = { id: string; kind: CompetitionEvent['kind']; name: string; organizer_id: string; format: EventFormat; join_code: string; starts_on: string; ends_on: string | null; created_at: string };
type MemberRow = { event_id: string; profile_id: string; role: EventMember['role']; status: EventMember['status'] };
type EventRoundRow = { id: string; event_id: string; seq: number; name: string; course_id: string; tee_id: string | null; scheduled_on: string; tee_time: string | null; holes: EventRound['holes'] };
type MatchRow = { id: string; event_round_id: string; player_a: string; player_b: string };

const toEvent = (e: EventRow): CompetitionEvent => ({
  id: e.id, kind: e.kind, name: e.name, organizerId: e.organizer_id, format: e.format, joinCode: e.join_code,
  startsOn: e.starts_on, endsOn: e.ends_on ?? undefined, createdAt: e.created_at,
});
const toEventRound = (r: EventRoundRow): EventRound => ({
  id: r.id, eventId: r.event_id, seq: r.seq, name: r.name, courseId: r.course_id, teeId: r.tee_id ?? undefined,
  scheduledOn: r.scheduled_on, teeTime: r.tee_time?.slice(0, 5) ?? undefined, holes: r.holes,
});

/** Strip characters that would break a PostgREST `or=` filter. */
/** The phone's saved copy of the course index, so search and Courses work at once on later launches. */
const INDEX_KEY = 'gk.courseIndex.v2';
/** A round with its players and hole scores. */
const ROUND_SELECT = 'id, owner_id, kind, course_id, sim_course_id, tee_id, played_on, tee_time, status, hole_numbers, created_at, completed_at, event_round_id, scored_by, group_id, format, created_tz_offset_min, round_players(id, profile_id, guest_name, is_owner, hole_scores(hole_number, strokes, putts, fairway, green, gir, penalties, chips, sand_shots, entered_by))';
/** Other people's rounds loaded at launch (newest first): the feed, groups and events. */
const OTHER_ROUNDS = 300;

/** `next`, but reusing `prev`'s item wherever it's unchanged (and `prev` itself when every item is). */
function keepSame<T>(prev: T[] | undefined, next: T[], key: (x: T) => string): T[] {
  if (!prev) return next;
  const old = new Map(prev.map((x) => [key(x), x]));
  let same = prev.length === next.length;
  const out = next.map((x, i) => {
    const o = old.get(key(x));
    if (o !== undefined && JSON.stringify(o) === JSON.stringify(x)) {
      if (prev[i] !== o) same = false;
      return o;
    }
    same = false;
    return x;
  });
  return same ? prev : out;
}
/** `prev` when it holds the same data as `next`. */
const keepValue = <T,>(prev: T | undefined, next: T): T => (prev !== undefined && JSON.stringify(prev) === JSON.stringify(next) ? prev : next);
type EntitlementRow = { premium: boolean; source: PremiumStatus['source']; expires_at: string | null; updated_at: string | null };

/** Premium as it stands. Cancelling clears the end date, so for a lapsed player the time of that change is when it ended. */
function premiumFrom(ent: EntitlementRow | null, marked: boolean): PremiumStatus {
  if (!ent) return { active: marked };
  const active = ent.premium && (!ent.expires_at || new Date(ent.expires_at) > new Date());
  const ended = active ? undefined : (ent.premium ? ent.expires_at : ent.updated_at) ?? undefined;
  return { active, until: ent.expires_at ?? undefined, ended, source: ent.source };
}

const INDEX_COLUMNS = 'id, name, city, street, state, county, region, access, lat, lng, par, hole_count';
const safeQuery = (q: string) => q.replace(/[^\p{L}\p{N} _.'-]/gu, '').trim().slice(0, 40);

type OutboxOp =
  | { kind: 'round'; round: Round; holes?: number[] }
  | { kind: 'holes'; round: Round; holes: { hole: number; score: HoleScore | null }[] };

export class SupabaseRepository implements Repository {
  private current: AppSnapshot | null = null;
  /** The copy saved on this phone at the last launch (shown at once; fresh data replaces it). */
  private saved: AppSnapshot | null = null;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private get snapKey() { return `gk.snapshot.${this.userId}`; }
  // Every change to the cached snapshot is also saved on the phone (shortly after, batched).
  private get snap(): AppSnapshot | null { return this.current; }
  private set snap(next: AppSnapshot | null) {
    this.current = next;
    if (!next) return;
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      if (this.current) AsyncStorage.setItem(this.snapKey, JSON.stringify(this.current)).catch(() => {});
    }, 1000);
  }

  /** What this phone saw last time, to show while the fresh load runs (null on a first launch). */
  async cachedSnapshot(): Promise<AppSnapshot | null> {
    try {
      const raw = await AsyncStorage.getItem(this.snapKey);
      if (!raw) return null;
      const snap = JSON.parse(raw) as AppSnapshot;
      if (snap.me?.id !== this.userId) return null;
      // Scorecards it needs, so summaries and course pages work before the fresh load.
      for (const c of snap.courses) if (!SupabaseRepository.fullCourses.has(c.id)) SupabaseRepository.fullCourses.set(c.id, c);
      this.saved = snap;
      return snap;
    } catch {
      return null;
    }
  }

  /** Fresh data that matches what's already shown keeps the same objects, so nothing redraws or recomputes for it. */
  private keepUnchanged(next: AppSnapshot): AppSnapshot {
    const prev = this.current ?? this.saved;
    if (!prev) return next;
    const byId = <T extends { id: string }>(a: T[] | undefined, b: T[]) => keepSame(a, b, (x) => x.id);
    return {
      ...next,
      me: keepValue(prev.me, next.me),
      friends: byId(prev.friends, next.friends),
      others: byId(prev.others, next.others),
      requests: keepValue(prev.requests, next.requests),
      blocked: byId(prev.blocked, next.blocked),
      courseIndex: byId(prev.courseIndex, next.courseIndex),
      courses: byId(prev.courses, next.courses),
      simCourses: byId(prev.simCourses, next.simCourses),
      rounds: byId(prev.rounds, next.rounds),
      friendRounds: byId(prev.friendRounds, next.friendRounds),
      wishlist: keepValue(prev.wishlist, next.wishlist),
      social: keepValue(prev.social, next.social),
      events: byId(prev.events, next.events),
      eventMembers: keepSame(prev.eventMembers, next.eventMembers, (m) => `${m.eventId}:${m.playerId}`),
      eventRounds: byId(prev.eventRounds, next.eventRounds),
      eventMatches: byId(prev.eventMatches, next.eventMatches),
      sideMatches: keepSame(prev.sideMatches, next.sideMatches, (m) => m.groupKey),
      sideGames: keepSame(prev.sideGames, next.sideGames, (g) => g.groupKey),
      premiumStatus: keepValue(prev.premiumStatus, next.premiumStatus),
      cards: next.cards && prev.cards ? byId(prev.cards, next.cards) : next.cards,
      packs: next.packs && prev.packs ? byId(prev.packs, next.packs) : next.packs,
    };
  }
  /** Course index + sim courses: shared reference data, fetched once per app session. */
  private static reference: { simCourses: SimCourse[] } | null = null;
  private static known = new Map<string, CourseSummary>();
  private static knownReady = false;
  /** Full scorecards fetched so far (shared across users in this session). */
  private static fullCourses = new Map<string, Course>();
  /** round id → the owner's round_players id (needed to write hole scores). */
  private ownerSlot = new Map<string, string>();

  /**
   * Outbox: round saves made on the course, kept on the phone (AsyncStorage) and uploaded in order. Each op is
   * applied to the snapshot right away and re-applied after every refetch until it has uploaded, so a weak signal
   * never loses or rewinds a score.
   */
  private outbox: OutboxOp[] = [];
  private outboxReady: Promise<void> | null = null;
  private flushing = false;
  private flushRun: Promise<void> | null = null;
  private failing = false;
  private retryMs = 5_000;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private outboxListeners = new Set<() => void>();
  private rejected: SyncNotice[] = [];
  private get outboxKey() { return `gk.outbox.${this.userId}`; }

  private db: SupabaseClient;
  private userId: string;

  constructor(db: SupabaseClient, userId: string) {
    this.db = db;
    this.userId = userId;
  }

  private async must<T>(p: PromiseLike<{ data: T; error: { message: string; code?: string } | null }>, what: string): Promise<T> {
    const { data, error } = await p;
    // Keep the database error code so the outbox can tell "no signal" (retry) from "refused" (drop).
    if (error) throw Object.assign(new Error(`${what}: ${error.message}`), { code: error.code });
    return data;
  }

  /** Course summaries this phone has seen (launch, search, nearby), kept across launches. */
  private async loadKnown() {
    if (SupabaseRepository.knownReady) return;
    SupabaseRepository.knownReady = true;
    const raw = await AsyncStorage.getItem(INDEX_KEY).catch(() => null);
    for (const c of raw ? (JSON.parse(raw) as CourseSummary[]) : []) SupabaseRepository.known.set(c.id, c);
  }

  private learn(list: CourseSummary[]) {
    if (!list.length) return;
    for (const c of list) SupabaseRepository.known.set(c.id, c);
    AsyncStorage.setItem(INDEX_KEY, JSON.stringify([...SupabaseRepository.known.values()])).catch(() => {});
  }

  /** The reference data every launch needs: sim courses, which courses have uploaded heroes, and the saved summaries. */
  private async referenceData() {
    if (SupabaseRepository.reference) return SupabaseRepository.reference;
    const [sims, art] = await Promise.all([
      this.must(this.db.from('sim_courses').select('id, name, platform, holes'), 'sim courses'),
      // Which courses have uploaded heroes (Storage). Optional: without it the app uses what it shipped with.
      this.db.from('course_art').select('course_id, kind, version, path, thumb_path'),
      this.loadKnown(),
    ]);
    if (!art.error && art.data) setCourseArt(art.data as CourseArtRow[]);
    SupabaseRepository.reference = {
      simCourses: (sims as { id: string; name: string; platform: string | null; holes: SimCourse['holes'] }[])
        .map((s) => ({ id: s.id, name: s.name, platform: s.platform ?? undefined, holes: s.holes })),
    };
    return SupabaseRepository.reference;
  }

  /** Courses this phone has seen, matching a search (what's available offline). */
  private seenCourses(query: string): CourseSummary[] {
    const q = query.trim().toLowerCase();
    return [...SupabaseRepository.known.values()]
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 40);
  }

  async searchCourses(query: string): Promise<CourseSummary[]> {
    const q = safeQuery(query);
    const req = this.db.from('courses').select(INDEX_COLUMNS).order('name').limit(40);
    try {
      const found = ((await this.must(q ? req.or(`name.ilike.%${q}%,city.ilike.%${q}%`) : req, 'course search')) as IndexRow[]).map(toSummary);
      this.learn(found);
      return found;
    } catch {
      // No signal: search what this phone has already seen.
      return this.seenCourses(query);
    }
  }

  async nearbyCourses(origin: { lat: number; lng: number }, n: number): Promise<CourseSummary[]> {
    // Grow a box around the point until it holds enough courses (lat/lng ranges are cheap to index), then rank by distance.
    let found: CourseSummary[] = [];
    let deg = 0.2;
    for (let step = 0; step < 8; step++, deg *= 2) {
      const lngDeg = deg / Math.max(0.2, Math.cos((origin.lat * Math.PI) / 180));
      const { data, error } = await this.db.from('courses').select(INDEX_COLUMNS)
        .gte('lat', origin.lat - deg).lte('lat', origin.lat + deg)
        .gte('lng', origin.lng - lngDeg).lte('lng', origin.lng + lngDeg)
        .limit(500);
      if (error) throw new Error(`nearby courses: ${error.message}`);
      found = (data as IndexRow[]).map(toSummary);
      if (found.length >= n) break;
    }
    const ranked = nearest(found, origin, { limit: n, maxMiles: Infinity });
    this.learn(ranked);
    void this.prefetchCourses(ranked.map((c) => c.id)).catch(() => {});
    return ranked;
  }

  async courseSummaries(ids: string[]): Promise<CourseSummary[]> {
    const want = [...new Set(ids)].filter((id) => id && !SupabaseRepository.known.has(id));
    if (!want.length) return ids.map((id) => SupabaseRepository.known.get(id)).filter((c): c is CourseSummary => !!c);
    const found = ((await this.must(this.db.from('courses').select(INDEX_COLUMNS).in('id', want), 'course summaries')) as IndexRow[]).map(toSummary);
    this.learn(found);
    return found;
  }

  /**
   * Scorecards fetched before anyone asked (the courses listed near you), so their pages open filled in. Kept apart
   * from the loaded ones until opened: every loaded course is counted through for stats and badges.
   */
  private static readyCourses = new Map<string, Course>();

  private async queryCourses(ids: string[]): Promise<Course[]> {
    const out: Course[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const rows = (await this.must(
        this.db.from('courses')
          .select('*, course_holes(number, par, handicap), course_tees(*), course_sources(name, url, license, checked_on)')
          .in('id', ids.slice(i, i + 100)),
        'courses',
      )) as CourseRow[];
      out.push(...rows.map(toCourse));
    }
    return out;
  }

  /** Fetch full scorecards (holes, tees, sources) for any of these ids not cached yet. */
  private async fetchCourses(ids: string[]) {
    const cache = SupabaseRepository.fullCourses;
    const missing: string[] = [];
    for (const id of new Set(ids)) {
      if (!id || cache.has(id)) continue;
      const ready = SupabaseRepository.readyCourses.get(id);
      if (ready) cache.set(id, ready);
      else missing.push(id);
    }
    for (const c of await this.queryCourses(missing)) cache.set(c.id, c);
  }

  /** Get these courses' pages ready in the background (scorecards and pictures). Best effort. */
  private async prefetchCourses(ids: string[]) {
    const missing = ids.filter((id) => id && !SupabaseRepository.fullCourses.has(id) && !SupabaseRepository.readyCourses.has(id));
    void prefetchCourseArt(ids, 3);
    for (const c of await this.queryCourses(missing)) SupabaseRepository.readyCourses.set(c.id, c);
  }

  private loadedCourses(): Course[] {
    return [...SupabaseRepository.fullCourses.values()].sort((a, b) => a.name.localeCompare(b.name));
  }

  private wanted = new Set<string>();
  private wantedRun: Promise<void> | null = null;

  /** Screens ask for their courses one tile at a time: gather what's asked for at once into a single request. */
  loadCourses(ids: string[]): Promise<void> {
    for (const id of ids) this.wanted.add(id);
    this.wantedRun ??= new Promise<void>((resolve) => setTimeout(resolve, 0)).then(async () => {
      const batch = [...this.wanted];
      this.wanted.clear();
      this.wantedRun = null;
      const before = SupabaseRepository.fullCourses.size;
      await this.fetchCourses(batch);
      if (this.snap && SupabaseRepository.fullCourses.size !== before) this.patch({ courses: this.loadedCourses() });
    });
    return this.wantedRun;
  }

  /** Reactions and comments on these rounds, fetched in batches (a long id list doesn't fit in one request). */
  private async loadSocial(roundIds: string[]) {
    const batches: string[][] = [];
    for (let i = 0; i < roundIds.length; i += 100) batches.push(roundIds.slice(i, i + 100));
    const parts = await Promise.all(batches.map((ids) => Promise.all([
      this.must(this.db.from('reactions').select('round_id, user_id, emoji').in('round_id', ids), 'reactions'),
      this.must(this.db.from('comments').select('id, round_id, user_id, body, created_at').in('round_id', ids).order('created_at'), 'comments'),
    ])));
    return {
      reactions: parts.flatMap(([r]) => r as { round_id: string; user_id: string; emoji: ReactionEmoji }[]),
      comments: parts.flatMap(([, c]) => c as { id: string; round_id: string; user_id: string; body: string; created_at: string }[])
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
    };
  }

  async load(force = false): Promise<AppSnapshot> {
    if (this.snap && !force) return this.snap;
    await this.readOutbox();
    const me = this.userId;
    const [ref, friendships, blockRows, myRoundRows, otherRoundRows, wish, eventRows, memberRows, eventRoundRows, matchRows, entitlement, sideMatches, sideGames, trading] = await Promise.all([
      this.referenceData(),
      this.must(this.db.from('friendships').select('requester_id, addressee_id, status'), 'friendships'),
      this.must(this.db.from('blocks').select('blocked_id').order('created_at', { ascending: false }), 'blocks'),
      // All of your rounds (they're your stats and collection), and other people's most recent ones (feed, groups,
      // events). Kept apart so friends' rounds can never push your own older rounds out.
      this.must(this.db.from('rounds').select(ROUND_SELECT).eq('owner_id', me).order('played_on', { ascending: false }).limit(1000), 'rounds'),
      this.must(this.db.from('rounds').select(ROUND_SELECT).neq('owner_id', me).order('played_on', { ascending: false }).limit(OTHER_ROUNDS), 'other rounds'),
      this.must(this.db.from('wishlist').select('course_id'), 'wishlist'),
      this.must(this.db.from('events').select('id, kind, name, organizer_id, format, join_code, starts_on, ends_on, created_at'), 'events'),
      this.must(this.db.from('event_members').select('event_id, profile_id, role, status'), 'event members'),
      this.must(this.db.from('event_rounds').select('id, event_id, seq, name, course_id, tee_id, scheduled_on, tee_time, holes').order('scheduled_on'), 'event rounds'),
      this.must(this.db.from('event_matches').select('id, event_round_id, player_a, player_b'), 'event matches'),
      // Your Premium: the entitlement (with its end date) is the truth; profiles.is_premium is the public mark.
      this.db.from('entitlements').select('premium, source, expires_at, updated_at').eq('profile_id', me).maybeSingle(),
      this.loadSideMatches(),
      this.loadSideGames(),
      this.loadCards(),
    ]);
    const events = (eventRows as EventRow[]).map(toEvent);
    const eventMembers = (memberRows as MemberRow[]).map((m) => ({ eventId: m.event_id, playerId: m.profile_id, role: m.role, status: m.status }));
    const eventRounds = (eventRoundRows as EventRoundRow[]).map(toEventRound);
    const eventMatches = (matchRows as MatchRow[]).map((m) => ({ id: m.id, eventRoundId: m.event_round_id, playerA: m.player_a, playerB: m.player_b }));

    const fs = friendships as { requester_id: string; addressee_id: string; status: 'pending' | 'accepted' }[];
    const other = (f: (typeof fs)[number]) => (f.requester_id === me ? f.addressee_id : f.requester_id);
    const friendIds = fs.filter((f) => f.status === 'accepted').map(other);
    const incomingIds = fs.filter((f) => f.status === 'pending' && f.addressee_id === me).map((f) => f.requester_id);
    const outgoingIds = fs.filter((f) => f.status === 'pending' && f.requester_id === me).map((f) => f.addressee_id);

    const rounds = [...(myRoundRows as RoundRow[]), ...(otherRoundRows as RoundRow[])].map((r) => {
      const owner = r.round_players.find((p) => p.is_owner && p.profile_id === r.owner_id);
      if (owner && (r.owner_id === me || r.scored_by === me)) this.ownerSlot.set(r.id, owner.id);
      return toRound(r);
    });
    const taggedIds = [...rounds.flatMap((r) => r.playerIds), ...eventMembers.map((m) => m.playerId), ...events.map((e) => e.organizerId)];
    const blockedIds = (blockRows as { blocked_id: string }[]).map((b) => b.blocked_id);
    const ids = [...new Set([me, ...friendIds, ...incomingIds, ...outgoingIds, ...blockedIds, ...taggedIds])];
    // Profiles and full scorecards don't depend on each other, so they load together.
    const wishlist = (wish as { course_id: string }[]).map((w) => w.course_id);
    const simIds = new Set(ref.simCourses.map((c) => c.id));
    const [profileRows, { reactions, comments }] = await Promise.all([
      this.must(this.db.from('profiles').select('*').in('id', ids), 'profiles'),
      // Reactions and comments for the rounds on the phone (not every one ever made).
      this.loadSocial(rounds.map((r) => r.id)),
      // Summaries for the courses your data points at (not the whole catalogue).
      this.courseSummaries([...rounds.map((r) => r.courseId), ...wishlist, ...eventRounds.map((r) => r.courseId)]),
      // Full scorecards only for courses that stats, feed and collections need right away.
      this.fetchCourses([...rounds.filter((r) => !simIds.has(r.courseId)).map((r) => r.courseId), ...wishlist, ...eventRounds.map((r) => r.courseId)]),
    ]);
    const profiles = profileRows as ProfileRow[];
    const byId = new Map(profiles.map((p) => [p.id, toPlayer(p, me)]));
    const mine = byId.get(me);
    if (!mine) throw new Error('Your profile is missing. Try signing out and in again.');
    const premium = premiumFrom(entitlement.data as EntitlementRow | null, !!mine.premium);
    mine.premium = premium.active || undefined;

    // Your home course, so the Courses tab can sort by distance from it if location isn't allowed. The nearest list
    // itself loads when you open the Courses tab.
    if (mine.homeCourseId) await this.courseSummaries([mine.homeCourseId]);

    const social: SocialState = { reactions: {}, comments: {} };
    for (const r of reactions) {
      (social.reactions[r.round_id] ??= []).push({ playerId: r.user_id, emoji: r.emoji });
    }
    for (const c of comments) {
      (social.comments[c.round_id] ??= []).push({ id: c.id, playerId: c.user_id, text: c.body, at: c.created_at });
    }

    const pick = (list: string[]) => list.map((id) => byId.get(id)).filter((p): p is Player => !!p);
    this.snap = this.keepUnchanged({
      me: mine,
      friends: pick(friendIds),
      others: pick([...new Set(taggedIds)].filter((id) => id !== me && !friendIds.includes(id))),
      requests: { incoming: pick(incomingIds), outgoing: pick(outgoingIds) },
      blocked: pick(blockedIds),
      courseIndex: [...SupabaseRepository.known.values()].sort((a, b) => a.name.localeCompare(b.name)),
      courses: this.loadedCourses(),
      simCourses: ref.simCourses,
      rounds: rounds.filter((r) => r.ownerId === me),
      friendRounds: rounds.filter((r) => r.ownerId !== me),
      wishlist,
      social,
      events,
      eventMembers,
      eventRounds,
      eventMatches,
      sideMatches,
      sideGames,
      premiumStatus: premium,
      cards: trading.cards,
      packs: trading.packs,
      awards: trading.awards,
    });
    this.reapplyOutbox();
    if (this.outbox.length) void this.flushOutbox();
    // Maps you're likely to open or see drawn on a collectible: the course you're on, home, what's scheduled, then
    // the ones you've played lately.
    const active = rounds.filter((r) => r.status === 'active').map((r) => r.courseId);
    const played = rounds.filter((r) => r.ownerId === me).map((r) => r.courseId);
    const soon = [...active, mine.homeCourseId ?? '', ...eventRounds.map((r) => r.courseId), ...played];
    // Which courses have hole maps (Storage): not needed for the first screen, so it loads in the background.
    // Read in pages: the API returns at most 1000 rows a request, and a cut-off list would hide every map past it
    // (setHoleMaps replaces the list). Only a complete read is applied.
    void (async () => {
      const rows: HoleMapRow[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await this.db.from('hole_maps').select('course_id, path').order('course_id').range(from, from + 999);
        if (error || !data) return;
        rows.push(...(data as HoleMapRow[]));
        if (data.length < 1000) break;
      }
      setHoleMaps(rows);
      prefetchHoleMaps(soon);
    })().catch(() => {});
    // Heroes you're likely to need soon, so they show even with no signal on the course.
    prefetchHoleMaps(soon);
    if (mine.homeCourseId) void this.prefetchCourses([mine.homeCourseId]).catch(() => {});
    prefetchCourseArt([...active, mine.homeCourseId ?? '', ...rounds.filter((r) => r.ownerId === me).slice(0, 20).map((r) => r.courseId), ...wishlist, ...eventRounds.map((r) => r.courseId)]);
    return this.snap;
  }

  // ── Outbox ───────────────────────────────────────────────────────────────

  private readOutbox(): Promise<void> {
    this.outboxReady ??= AsyncStorage.getItem(this.outboxKey)
      .then((raw) => { this.outbox = raw ? (JSON.parse(raw) as OutboxOp[]) : []; })
      .catch(() => { this.outbox = []; });
    return this.outboxReady;
  }

  private persistOutbox() {
    AsyncStorage.setItem(this.outboxKey, JSON.stringify(this.outbox)).catch(() => {});
    this.outboxListeners.forEach((l) => l());
  }

  outboxStatus(): SyncStatus {
    return { pending: this.outbox.length, failing: this.failing && this.outbox.length > 0, rejected: this.rejected };
  }

  dismissSyncNotice(id: string) {
    this.rejected = this.rejected.filter((n) => n.id !== id);
    this.outboxListeners.forEach((l) => l());
  }

  /** A refused save, in words: whose card, and why it can't be changed from this phone. */
  private refusalText(op: OutboxOp): string {
    const owner = op.round.ownerId ?? this.userId;
    if (owner === this.userId) return 'Some of your changes to this round couldn’t be saved. It’s been reloaded with what’s saved.';
    const people = this.snap ? [this.snap.me, ...this.snap.friends, ...this.snap.others] : [];
    const first = people.find((p) => p.id === owner)?.name.split(' ')[0] ?? 'Its owner';
    return `Your changes to ${first}’s card weren’t saved: ${first} has finished the round, so only ${first} can change it now.`;
  }

  onOutboxChange(cb: () => void) {
    this.outboxListeners.add(cb);
    return () => { this.outboxListeners.delete(cb); };
  }

  /** Put a round into the snapshot as this phone sees it (yours in `rounds`, anyone else's in `friendRounds`). */
  private applyRound(round: Round) {
    if (!this.snap) return;
    const owner = round.ownerId ?? this.userId;
    const stored: Round = { ...round, ownerId: owner };
    const mine = owner === this.userId;
    this.snap = {
      ...this.snap,
      rounds: mine ? [...this.snap.rounds.filter((r) => r.id !== round.id), stored] : this.snap.rounds.filter((r) => r.id !== round.id),
      friendRounds: mine ? this.snap.friendRounds.filter((r) => r.id !== round.id) : [...this.snap.friendRounds.filter((r) => r.id !== round.id), stored],
    };
  }

  private applyHoles(round: Round, holes: { hole: number; score: HoleScore | null }[]) {
    if (!this.snap) return;
    const owner = round.ownerId ?? this.userId;
    const apply = (r: Round): Round => {
      if (r.id !== round.id) return r;
      const list = (r.scores[owner] ?? r.holeNumbers.map(() => null)).slice();
      for (const { hole, score } of holes) {
        const i = r.holeNumbers.indexOf(hole);
        if (i >= 0) list[i] = score ? { ...score, enteredBy: this.userId } : null;
      }
      return { ...r, scores: { ...r.scores, [owner]: list } };
    };
    this.snap = { ...this.snap, rounds: this.snap.rounds.map(apply), friendRounds: this.snap.friendRounds.map(apply) };
  }

  private applyOp(op: OutboxOp) {
    if (op.kind === 'holes') return this.applyHoles(op.round, op.holes);
    // A partial save only changes those holes (plus the round's status); a full save replaces the card.
    if (!op.holes) return this.applyRound(op.round);
    const owner = op.round.ownerId ?? this.userId;
    const existing = [...(this.snap?.rounds ?? []), ...(this.snap?.friendRounds ?? [])].find((r) => r.id === op.round.id);
    if (!existing) return this.applyRound(op.round);
    const scores = op.round.scores[owner] ?? [];
    this.applyRound({ ...existing, status: op.round.status, completedAt: op.round.completedAt });
    this.applyHoles(existing, op.holes.map((hole) => ({ hole, score: scores[op.round.holeNumbers.indexOf(hole)] ?? null })));
  }

  /** After a refetch, put back everything that hasn't uploaded yet. */
  private reapplyOutbox() {
    for (const op of this.outbox) this.applyOp(op);
  }

  async queueRound(round: Round, opts: { holes?: number[] } = {}): Promise<AppSnapshot> {
    await this.readOutbox();
    const op: OutboxOp = { kind: 'round', round, ...(opts.holes ? { holes: opts.holes } : {}) };
    this.outbox.push(op);
    this.applyOp(op);
    this.persistOutbox();
    void this.flushOutbox();
    return this.snap!;
  }

  async queueHoleScores(round: Round, holes: { hole: number; score: HoleScore | null }[]): Promise<AppSnapshot> {
    if (!holes.length) return this.snap!;
    await this.readOutbox();
    const op: OutboxOp = { kind: 'holes', round, holes };
    this.outbox.push(op);
    this.applyOp(op);
    this.persistOutbox();
    void this.flushOutbox();
    return this.snap!;
  }

  /**
   * Upload queued saves in order. No signal: back off (5 s → 60 s) and try again. Refused by the server
   * (permissions or invalid data): retrying can't help and would block every save behind it, so drop that save,
   * reload its group from the server and tell the player.
   */
  async flushOutbox(): Promise<void> {
    await this.readOutbox();
    // Already uploading: wait for that run instead of returning early (callers like setSideMatch need the queued
    // rounds on the server before they write).
    if (this.flushing) return this.flushRun ?? undefined;
    if (!this.outbox.length) return;
    this.flushing = true;
    this.flushRun = this.runFlush();
    try {
      await this.flushRun;
    } finally {
      this.flushRun = null;
    }
  }

  private async runFlush(): Promise<void> {
    if (this.retryTimer) { clearTimeout(this.retryTimer); this.retryTimer = null; }
    try {
      while (this.outbox.length) {
        const op = this.outbox[0];
        try {
          if (op.kind === 'round') await this.saveRound(op.round, op.holes ? { holes: op.holes } : {});
          else await this.saveHoleScores(op.round, op.holes);
        } catch (e) {
          if (!isRefusal(e)) throw e;
          this.outbox.shift();
          this.rejected = [...this.rejected, { id: `${op.round.id}:${Date.now()}`, roundId: op.round.id, text: this.refusalText(op) }];
          this.persistOutbox();
          void this.refreshGroup(op.round.groupId ?? op.round.id).catch(() => {});
          continue;
        }
        this.outbox.shift();
        this.reapplyOutbox();
        this.failing = false;
        this.retryMs = 5_000;
        this.persistOutbox();
      }
    } catch {
      this.failing = true;
      this.persistOutbox();
      this.retryTimer = setTimeout(() => { void this.flushOutbox(); }, this.retryMs);
      this.retryMs = Math.min(this.retryMs * 2, 60_000);
    } finally {
      this.flushing = false;
    }
    // Uploads re-run the snapshot patches; put back anything still waiting on top.
    this.reapplyOutbox();
  }

  async refreshGroup(groupKey: string): Promise<AppSnapshot> {
    const snap = this.snap ?? (await this.load());
    const rows = (await this.must(
      this.db.from('rounds')
        .select(ROUND_SELECT)
        .or(`id.eq.${groupKey},group_id.eq.${groupKey}`),
      'group rounds',
    )) as RoundRow[];
    const fresh = rows.map(toRound);
    // A round first seen this way (a friend who just teed off) needs its scorecard before it can be shown.
    const before = SupabaseRepository.fullCourses.size;
    await this.fetchCourses(fresh.map((r) => r.courseId));
    if (SupabaseRepository.fullCourses.size !== before) this.patch({ courses: this.loadedCourses() });
    const merge = (list: Round[], mine: boolean) => {
      const byId = new Map(list.map((r) => [r.id, r]));
      for (const r of fresh) if ((r.ownerId === this.userId) === mine) byId.set(r.id, r);
      return [...byId.values()];
    };
    // Everyone can edit every card while playing, so the server's copy wins; the play screen keeps its own unsaved
    // edits on top until they're saved.
    // The group's side match too, so a change on one phone shows on the others.
    const side = await this.loadSideMatches(groupKey);
    const sideMatches = [...snap.sideMatches.filter((x) => x.groupKey !== groupKey), ...side];
    const sideGames = [...snap.sideGames.filter((x) => x.groupKey !== groupKey), ...(await this.loadSideGames(groupKey))];
    this.snap = { ...(this.snap ?? snap), rounds: merge(snap.rounds, true), friendRounds: merge(snap.friendRounds, false), sideMatches, sideGames };
    this.reapplyOutbox();
    // Nothing new: hand back the same copy, so the whole app isn't redrawn every tick.
    const ids = new Set(fresh.map((r) => r.id));
    const group = (s: AppSnapshot) => JSON.stringify([s.rounds.filter((r) => ids.has(r.id)), s.friendRounds.filter((r) => ids.has(r.id)), s.sideMatches, s.sideGames]);
    if (group(this.snap!) === group(snap)) this.snap = snap;
    return this.snap!;
  }

  async roundFollow(roundId: string): Promise<FollowLevel | null> {
    const row = (await this.must(this.db.from('round_follows').select('level').eq('round_id', roundId).eq('profile_id', this.userId).maybeSingle(), 'round alerts')) as { level: FollowLevel } | null;
    return row?.level ?? null;
  }

  async setRoundFollow(roundId: string, level: FollowLevel | null) {
    await this.must(level
      ? this.db.from('round_follows').upsert({ round_id: roundId, profile_id: this.userId, level })
      : this.db.from('round_follows').delete().eq('round_id', roundId).eq('profile_id', this.userId), 'round alerts');
  }

  /** Side matches you can see (or one group's). Tolerant: no table yet (migration not applied) = none. */
  private async loadSideMatches(groupKey?: string): Promise<SideMatch[]> {
    let q = this.db.from('side_matches').select('group_key, format, basis, team_a, team_b, created_by');
    if (groupKey) q = q.eq('group_key', groupKey);
    const { data, error } = await q;
    if (error || !data) return [];
    return (data as { group_key: string; format: SideMatch['format']; basis: SideMatch['basis']; team_a: string[]; team_b: string[]; created_by: string }[])
      .map((r) => ({ groupKey: r.group_key, format: r.format, basis: r.basis, teams: [[r.team_a[0], r.team_a[1]], [r.team_b[0], r.team_b[1]]], createdBy: r.created_by }));
  }

  async setSideMatch(sm: SideMatch) {
    // The database only accepts a side match on a group you have a round in: upload any queued rounds first.
    await this.flushOutbox();
    // Starting a side match needs Premium (a database trigger on insert); changing an existing one doesn't, so update
    // it in place rather than upsert (an upsert counts as an insert).
    const row = { format: sm.format, basis: sm.basis, team_a: sm.teams[0], team_b: sm.teams[1], updated_at: new Date().toISOString() };
    const exists = this.snap?.sideMatches.some((x) => x.groupKey === sm.groupKey);
    const update = () => this.must(this.db.from('side_matches').update(row).eq('group_key', sm.groupKey), 'save side match');
    if (exists) await update();
    else {
      try {
        await this.must(this.db.from('side_matches').insert({ group_key: sm.groupKey, ...row }), 'save side match');
      } catch (e) {
        // Someone in the group set one up since we last loaded: change theirs instead.
        if ((e as { code?: string }).code === '23505') await update();
        else throw e;
      }
    }
    if (this.snap) this.patch({ sideMatches: [...this.snap.sideMatches.filter((x) => x.groupKey !== sm.groupKey), { ...sm, createdBy: sm.createdBy ?? this.userId }] });
  }

  /** Side games you can see (or one group's). Tolerant like side matches: no table yet = none. */
  private async loadSideGames(groupKey?: string): Promise<SideGame[]> {
    let q = this.db.from('side_games').select('group_key, game, basis, players, created_by');
    if (groupKey) q = q.eq('group_key', groupKey);
    const { data, error } = await q;
    if (error || !data) return [];
    return (data as { group_key: string; game: SideGame['game']; basis: SideGame['basis']; players: string[]; created_by: string }[])
      .map((r) => ({ groupKey: r.group_key, game: r.game, basis: r.basis, players: r.players, createdBy: r.created_by }));
  }

  async setSideGame(sg: SideGame) {
    // Like a side match: the group's rounds must be uploaded first, and only an insert needs Premium.
    await this.flushOutbox();
    const row = { game: sg.game, basis: sg.basis, players: sg.players, updated_at: new Date().toISOString() };
    const exists = this.snap?.sideGames.some((x) => x.groupKey === sg.groupKey);
    const update = () => this.must(this.db.from('side_games').update(row).eq('group_key', sg.groupKey), 'save side game');
    if (exists) await update();
    else {
      try {
        await this.must(this.db.from('side_games').insert({ group_key: sg.groupKey, ...row }), 'save side game');
      } catch (e) {
        if ((e as { code?: string }).code === '23505') await update();
        else throw e;
      }
    }
    if (this.snap) this.patch({ sideGames: [...this.snap.sideGames.filter((x) => x.groupKey !== sg.groupKey), { ...sg, createdBy: sg.createdBy ?? this.userId }] });
  }

  async removeSideGame(groupKey: string) {
    await this.must(this.db.from('side_games').delete().eq('group_key', groupKey), 'remove side game');
    if (this.snap) this.patch({ sideGames: this.snap.sideGames.filter((x) => x.groupKey !== groupKey) });
  }

  /** Your set awards. Best effort: a database without them yet just has none. */
  private async fetchAwards(): Promise<SetAward[]> {
    const { data, error } = await this.db.from('set_awards').select('award_id, earned_at, opened_at').eq('owner_id', this.userId);
    if (error) return this.snap?.awards ?? [];
    return ((data ?? []) as { award_id: string; earned_at: string; opened_at: string | null }[])
      .map((a) => ({ awardId: a.award_id, earnedAt: a.earned_at, openedAt: a.opened_at ?? undefined }));
  }

  /** Your cards, packs and awards as the database has them now. */
  private async fetchCards(): Promise<{ cards: CourseCard[]; packs: CardPackRecord[]; awards: SetAward[] }> {
    const [awards, cards, packs] = await Promise.all([
      this.fetchAwards(),
      this.db.from('course_cards').select('*').eq('owner_id', this.userId).order('earned_at'),
      this.db.from('card_packs').select('id, course_id, set_id, round_id, card_id, insert_card_id, pulled_at, opened_at').eq('owner_id', this.userId).order('pulled_at'),
    ]);
    const error = cards.error ?? packs.error;
    if (error) throw new Error(error.message);
    return { cards: ((cards.data ?? []) as CardRow[]).map(toCard), packs: ((packs.data ?? []) as PackRow[]).map(toPack), awards };
  }

  private async loadCards() {
    // Trading cards are best effort: a missing table or no signal never stops the app loading.
    try {
      // Award anything earned since last time (a round scored offline, finished on another phone).
      await this.db.rpc('claim_course_cards');
      return await this.fetchCards();
    } catch {
      return { cards: this.snap?.cards ?? [], packs: this.snap?.packs ?? [], awards: this.snap?.awards ?? [] };
    }
  }

  async claimCards() {
    await this.flushOutbox();
    const { error } = await this.db.rpc('claim_course_cards');
    if (error) throw new Error(error.message);
    const all = await this.fetchCards();
    if (this.snap) this.patch(all);
    return all;
  }

  async circulation(courseId: string, setId: string): Promise<CardCount[]> {
    const { data, error } = await this.db.rpc('card_circulation', { p_course: courseId, p_set: setId });
    if (error) throw new Error(error.message);
    return ((data ?? []) as { variant: string; serial: number | null; total: number }[]).map((c) => ({ variant: c.variant, serial: c.serial ?? undefined, total: Number(c.total) }));
  }

  /** Opened cards by id: your own, and friends' cards they've put in their showcase (the database only returns those). */
  async showcaseCards(ids: string[]): Promise<CourseCard[]> {
    if (!ids.length) return [];
    const { data, error } = await this.db.from('course_cards').select('*').in('id', ids.slice(0, 60));
    if (error) throw new Error(error.message);
    return ((data ?? []) as CardRow[]).map(toCard);
  }

  async playerHistory(id: string) {
    const rows = (await this.must(this.db.from('rounds').select(ROUND_SELECT).eq('owner_id', id).order('played_on', { ascending: false }).limit(1000), 'their rounds')) as RoundRow[];
    // The database only returns cards you're allowed to see.
    const { data } = await this.db.from('course_cards').select('*').eq('owner_id', id).not('opened_at', 'is', null).order('earned_at');
    return { rounds: rows.map(toRound), cards: ((data ?? []) as CardRow[]).map(toCard) };
  }

  async openPack(id: string) {
    const at = new Date().toISOString();
    await this.must(this.db.from('card_packs').update({ opened_at: at }).eq('id', id), 'open pack');
    const pack = this.snap?.packs?.find((p) => p.id === id);
    if (this.snap && pack) {
      this.patch({
        packs: (this.snap.packs ?? []).map((p) => (p.id === id ? { ...p, openedAt: at } : p)),
        cards: (this.snap.cards ?? []).map((c) => (c.id === pack.cardId || c.id === pack.insertCardId ? { ...c, openedAt: c.openedAt ?? at } : c)),
      });
      // Opening it may have finished a set.
      this.patch({ awards: await this.fetchAwards() });
    }
  }

  async openAward(id: string) {
    await this.must(this.db.rpc('open_set_award', { p_award: id }), 'open award');
    if (this.snap) this.patch({ awards: await this.fetchAwards() });
  }

  async awardCount(id: string) {
    const { data, error } = await this.db.rpc('set_award_count', { p_award: id });
    if (error) throw new Error(error.message);
    return Number(data);
  }

  async claimPremium(plan: 'monthly' | 'yearly') {
    const until = (await this.must(this.db.rpc('claim_premium', { plan }), 'start Premium')) as string | null;
    await this.refreshProfile();
    return until;
  }

  async endPremium() {
    await this.must(this.db.rpc('end_premium'), 'end Premium');
    await this.refreshProfile();
  }

  async removeSideMatch(groupKey: string) {
    await this.must(this.db.from('side_matches').delete().eq('group_key', groupKey), 'remove side match');
    if (this.snap) this.patch({ sideMatches: this.snap.sideMatches.filter((x) => x.groupKey !== groupKey) });
  }

  // ── Targeted refreshes (after an action, instead of reloading everything) ─────────────────────────────────

  private changeListeners = new Set<() => void>();
  onSnapshotChange(cb: () => void) {
    this.changeListeners.add(cb);
    return () => { this.changeListeners.delete(cb); };
  }
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  /** A full refresh shortly after, in the background (e.g. a new friend's rounds); screens update when it lands. */
  private refreshLater() {
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null;
      this.load(true).then(() => this.changeListeners.forEach((l) => l())).catch(() => {});
    }, 1500);
  }

  /** Your profile and Premium, re-read after you change them. */
  private async refreshProfile() {
    const me = this.userId;
    const [row, entitlement] = await Promise.all([
      this.must(this.db.from('profiles').select('*').eq('id', me).single(), 'profile'),
      this.db.from('entitlements').select('premium, source, expires_at, updated_at').eq('profile_id', me).maybeSingle(),
    ]);
    const mine = toPlayer(row as ProfileRow, me);
    const premium = premiumFrom(entitlement.data as EntitlementRow | null, !!mine.premium);
    mine.premium = premium.active || undefined;
    if (mine.homeCourseId) await this.courseSummaries([mine.homeCourseId]);
    this.patch({ me: mine, premiumStatus: premium, courseIndex: [...SupabaseRepository.known.values()].sort((a, b) => a.name.localeCompare(b.name)) });
  }

  /** Friends and requests, re-read after a friend action. */
  private async refreshPeople() {
    const me = this.userId;
    const fs = (await this.must(this.db.from('friendships').select('requester_id, addressee_id, status'), 'friendships')) as { requester_id: string; addressee_id: string; status: 'pending' | 'accepted' }[];
    const other = (f: (typeof fs)[number]) => (f.requester_id === me ? f.addressee_id : f.requester_id);
    const friendIds = fs.filter((f) => f.status === 'accepted').map(other);
    const incomingIds = fs.filter((f) => f.status === 'pending' && f.addressee_id === me).map((f) => f.requester_id);
    const outgoingIds = fs.filter((f) => f.status === 'pending' && f.requester_id === me).map((f) => f.addressee_id);
    const ids = [...new Set([...friendIds, ...incomingIds, ...outgoingIds])];
    const rows = ids.length ? ((await this.must(this.db.from('profiles').select('*').in('id', ids), 'profiles')) as ProfileRow[]) : [];
    const byId = new Map(rows.map((p) => [p.id, toPlayer(p, me)]));
    const pick = (list: string[]) => list.map((id) => byId.get(id)).filter((p): p is Player => !!p);
    const friends = new Set(friendIds);
    this.patch({
      friends: pick(friendIds),
      others: (this.snap?.others ?? []).filter((p) => !friends.has(p.id)),
      requests: { incoming: pick(incomingIds), outgoing: pick(outgoingIds) },
    });
  }

  /** Leagues, tournaments and outings, re-read after an event action (so a new event opens straight away). */
  private async refreshEvents() {
    const [eventRows, memberRows, eventRoundRows, matchRows] = await Promise.all([
      this.must(this.db.from('events').select('id, kind, name, organizer_id, format, join_code, starts_on, ends_on, created_at'), 'events'),
      this.must(this.db.from('event_members').select('event_id, profile_id, role, status'), 'event members'),
      this.must(this.db.from('event_rounds').select('id, event_id, seq, name, course_id, tee_id, scheduled_on, tee_time, holes').order('scheduled_on'), 'event rounds'),
      this.must(this.db.from('event_matches').select('id, event_round_id, player_a, player_b'), 'event matches'),
    ]);
    const events = (eventRows as EventRow[]).map(toEvent);
    const eventMembers = (memberRows as MemberRow[]).map((m) => ({ eventId: m.event_id, playerId: m.profile_id, role: m.role, status: m.status }));
    const eventRounds = (eventRoundRows as EventRoundRow[]).map(toEventRound);
    const eventMatches = (matchRows as MatchRow[]).map((m) => ({ id: m.id, eventRoundId: m.event_round_id, playerA: m.player_a, playerB: m.player_b }));
    // People and courses the events mention that this phone hasn't loaded yet.
    const snap = this.snap;
    const knownPeople = new Set([this.userId, ...(snap?.friends ?? []).map((p) => p.id), ...(snap?.others ?? []).map((p) => p.id)]);
    const newIds = [...new Set([...eventMembers.map((m) => m.playerId), ...events.map((e) => e.organizerId)])].filter((id) => !knownPeople.has(id));
    const [rows] = await Promise.all([
      newIds.length ? this.must(this.db.from('profiles').select('*').in('id', newIds), 'profiles') : Promise.resolve([]),
      this.fetchCourses(eventRounds.map((r) => r.courseId)),
      this.courseSummaries(eventRounds.map((r) => r.courseId)),
    ]);
    this.patch({
      events, eventMembers, eventRounds, eventMatches,
      others: [...(snap?.others ?? []), ...(rows as ProfileRow[]).map((p) => toPlayer(p, this.userId))],
      courses: this.loadedCourses(),
      courseIndex: [...SupabaseRepository.known.values()].sort((a, b) => a.name.localeCompare(b.name)),
    });
  }

  private patch(next: Partial<AppSnapshot>) {
    if (this.snap) this.snap = { ...this.snap, ...next };
  }

  async saveRound(round: Round, opts: { holes?: number[] } = {}) {
    const me = this.userId;
    const owner = round.ownerId ?? me;
    // Keeping score for a friend: the round stays 'active' until its scores are written (the scorekeeper can only
    // write to active rounds), then it's marked complete in a final update.
    const keeper = owner !== me;
    const onSimCourse = round.kind === 'sim' && !!SupabaseRepository.reference?.simCourses.some((c) => c.id === round.courseId);
    await this.must(this.db.from('rounds').upsert({
      id: round.id,
      owner_id: owner,
      scored_by: keeper ? me : round.scoredBy ?? null,
      group_id: round.groupId ?? null,
      kind: round.kind,
      course_id: onSimCourse ? null : round.courseId,
      sim_course_id: onSimCourse ? round.courseId : null,
      tee_id: onSimCourse ? null : round.teeId ?? null,
      played_on: round.date,
      tee_time: round.teeTime ?? null,
      status: keeper ? 'active' : round.status,
      hole_numbers: round.holeNumbers,
      created_at: round.createdAt,
      created_tz_offset_min: round.tzOffsetMin ?? null,
      completed_at: keeper ? null : round.completedAt ?? null,
      event_round_id: round.eventRoundId ?? null,
      format: round.format ?? 'individual',
    }), 'save round');

    // Players: the owner row once; tagged friends added/removed to match playerIds.
    let slot = this.ownerSlot.get(round.id);
    const existing = (await this.must(this.db.from('round_players').select('id, profile_id, is_owner').eq('round_id', round.id), 'round players')) as
      { id: string; profile_id: string | null; is_owner: boolean }[];
    if (!slot) {
      slot = existing.find((p) => p.is_owner)?.id;
      if (!slot) {
        const created = (await this.must(this.db.from('round_players').insert({ round_id: round.id, profile_id: owner, is_owner: true }).select('id').single(), 'add owner')) as { id: string };
        slot = created.id;
      }
      this.ownerSlot.set(round.id, slot);
    }
    const tagged = round.playerIds.filter((id) => id !== owner);
    const have = existing.filter((p) => !p.is_owner && p.profile_id).map((p) => p.profile_id!);
    const add = tagged.filter((id) => !have.includes(id));
    const drop = have.filter((id) => !tagged.includes(id));
    if (add.length) await this.must(this.db.from('round_players').insert(add.map((profile_id) => ({ round_id: round.id, profile_id }))), 'tag players');
    if (drop.length) await this.must(this.db.from('round_players').delete().eq('round_id', round.id).in('profile_id', drop), 'untag players');

    // Scores: write entered holes (unentered stats as null, never 0); remove holes cleared back to empty.
    // With `holes`, only those holes are touched, so a save never overwrites what someone else entered on another hole.
    const scores = round.scores[owner] ?? round.scores[round.playerIds[0]] ?? [];
    const only = opts.holes ? new Set(opts.holes) : null;
    const rows = round.holeNumbers.flatMap((n, i) => {
      if (only && !only.has(n)) return [];
      const s = scores[i];
      return s ? [{
        round_player_id: slot, hole_number: n, strokes: s.strokes, putts: s.putts ?? null, fairway: s.fairway ?? null, green: s.green ?? null, gir: s.gir ?? null,
        penalties: s.penalties ?? null, chips: s.chips ?? null, sand_shots: s.sandShots ?? null,
      }] : [];
    });
    if (rows.length) await this.must(this.db.from('hole_scores').upsert(rows), 'save scores');
    const empty = round.holeNumbers.filter((n, i) => !scores[i] && (!only || only.has(n)));
    if (empty.length) await this.must(this.db.from('hole_scores').delete().eq('round_player_id', slot).in('hole_number', empty), 'clear scores');

    if (keeper && round.status === 'complete') {
      await this.must(this.db.from('rounds').update({ status: 'complete', completed_at: round.completedAt ?? new Date().toISOString() }).eq('id', round.id), 'finish round');
    }

    const stored: Round = { ...round, ownerId: owner, ...(keeper ? { scoredBy: me } : {}), scores: { [owner]: scores } };
    if (!this.snap) return;
    const current = [...this.snap.rounds, ...this.snap.friendRounds].find((r) => r.id === round.id);
    if (only && current) {
      // A partial save only touched those holes (and the status): don't overwrite the rest of the card.
      this.applyRound({ ...current, status: round.status, completedAt: round.completedAt, ...(keeper ? { scoredBy: me } : {}) });
      this.applyHoles(current, [...only].map((hole) => ({ hole, score: scores[round.holeNumbers.indexOf(hole)] ?? null })));
      return;
    }
    this.patch(keeper
      ? { friendRounds: [...this.snap.friendRounds.filter((r) => r.id !== round.id), stored] }
      : { rounds: [...this.snap.rounds.filter((r) => r.id !== round.id), stored] });
  }

  /** Shared scoring: write some holes on a round you're playing but don't own (allowed while it's in progress). */
  async saveHoleScores(round: Round, holes: { hole: number; score: HoleScore | null }[]) {
    if (!holes.length) return;
    const owner = round.ownerId ?? this.userId;
    let slot = this.ownerSlot.get(round.id);
    if (!slot) {
      const row = (await this.must(this.db.from('round_players').select('id').eq('round_id', round.id).eq('is_owner', true).single(), 'owner slot')) as { id: string };
      slot = row.id;
      this.ownerSlot.set(round.id, slot);
    }
    const put = holes.filter((h) => h.score).map(({ hole, score: s }) => ({
      round_player_id: slot, hole_number: hole, strokes: s!.strokes, putts: s!.putts ?? null, fairway: s!.fairway ?? null, green: s!.green ?? null, gir: s!.gir ?? null,
      penalties: s!.penalties ?? null, chips: s!.chips ?? null, sand_shots: s!.sandShots ?? null,
    }));
    const clear = holes.filter((h) => !h.score).map((h) => h.hole);
    if (put.length) await this.must(this.db.from('hole_scores').upsert(put), 'save scores');
    if (clear.length) await this.must(this.db.from('hole_scores').delete().eq('round_player_id', slot).in('hole_number', clear), 'clear scores');
    // Reflect it locally right away.
    if (this.snap) {
      const apply = (r: Round): Round => {
        if (r.id !== round.id) return r;
        const list = (r.scores[owner] ?? r.holeNumbers.map(() => null)).slice();
        for (const { hole, score } of holes) {
          const i = r.holeNumbers.indexOf(hole);
          if (i >= 0) list[i] = score ? { ...score, enteredBy: this.userId } : null;
        }
        return { ...r, scores: { ...r.scores, [owner]: list } };
      };
      this.patch({ rounds: this.snap.rounds.map(apply), friendRounds: this.snap.friendRounds.map(apply) });
    }
  }

  async deleteRound(id: string) {
    // Drop anything still queued for it first, so an unsent save can't bring a discarded round back.
    await this.readOutbox();
    const queued = this.outbox.filter((op) => op.round.id === id);
    if (queued.length) {
      this.outbox = this.outbox.filter((op) => op.round.id !== id);
      this.persistOutbox();
    }
    // Never uploaded (its creation was still queued): nothing on the server to delete.
    const neverSent = queued.some((op) => op.kind === 'round' && !op.holes) && !this.ownerSlot.has(id);
    if (!neverSent) await this.must(this.db.from('rounds').delete().eq('id', id), 'delete round');
    this.ownerSlot.delete(id);
    // The database takes back the cards the round earned (best effort: the next load has them right anyway).
    if (!neverSent && this.snap) await this.fetchCards().then((all) => this.patch(all)).catch(() => {});
    if (this.snap) this.patch({ rounds: this.snap.rounds.filter((r) => r.id !== id), friendRounds: this.snap.friendRounds.filter((r) => r.id !== id) });
  }

  async updateProfile(changes: ProfileChanges) {
    const row: Record<string, unknown> = {};
    if (changes.name !== undefined) row.display_name = changes.name.trim();
    if (changes.username !== undefined) row.username = changes.username ? changes.username.trim().toLowerCase() : null;
    if (changes.tagline !== undefined) row.tagline = changes.tagline?.trim() || null;
    if (changes.homeCourseId !== undefined) {
      row.home_course_id = changes.homeCourseId;
      row.home_state = changes.homeCourseId ? SupabaseRepository.known.get(changes.homeCourseId)?.state ?? null : null;
    }
    if (changes.homeHero !== undefined) row.home_hero = changes.homeHero;
    if (changes.showcase !== undefined) row.showcase = parseShowcase(changes.showcase);
    const { error } = await this.db.from('profiles').update(row).eq('id', this.userId);
    if (error) {
      if (error.code === '23505' || /username/.test(error.message) && /duplicate|unique/i.test(error.message)) throw new Error('That username is taken.');
      if (/username_check/.test(error.message)) throw new Error('Usernames are 3–20 lowercase letters, numbers or underscores.');
      throw new Error(error.message);
    }
    await this.refreshProfile();
  }

  /** Upload a profile photo (a small JPEG, base64) or remove it (null). Older photos in your folder are deleted. */
  async setAvatar(jpegBase64: string | null) {
    const bucket = this.db.storage.from('avatars');
    let url: string | null = null;
    if (jpegBase64) {
      const bin = atob(jpegBase64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const path = `${this.userId}/${Date.now()}.jpg`; // new name each time, so cached copies of the old photo don't linger
      const { error } = await bucket.upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error(`Couldn't upload the photo: ${error.message}`);
      url = bucket.getPublicUrl(path).data.publicUrl;
    }
    const { error } = await this.db.from('profiles').update({ avatar_url: url }).eq('id', this.userId);
    if (error) throw new Error(`Couldn't save the photo: ${error.message}`);
    // Tidy up: remove every other file in your folder (best effort).
    const { data: files } = await bucket.list(this.userId);
    const keep = url?.split('/').pop();
    const old = (files ?? []).filter((f) => f.name !== keep).map((f) => `${this.userId}/${f.name}`);
    if (old.length) await bucket.remove(old);
    await this.refreshProfile();
  }

  async clearRounds() {
    await this.must(this.db.from('rounds').delete().eq('owner_id', this.userId), 'clear rounds');
    this.ownerSlot.clear();
    this.patch({ rounds: [] });
  }

  /** Bookmarks, reactions and comments show at once and are sent behind the tap, one at a time in tap order. */
  private writes: Promise<unknown> = Promise.resolve();
  private inOrder<T>(write: () => Promise<T>): Promise<T> {
    const run = this.writes.then(write);
    this.writes = run.catch(() => {});
    return run;
  }

  async setWishlist(courseIds: string[]) {
    const current = this.snap?.wishlist ?? [];
    const add = courseIds.filter((id) => !current.includes(id));
    const drop = current.filter((id) => !courseIds.includes(id));
    // Changes only the courses this tap touched, so another tap still on its way is left alone.
    const change = (on: string[], off: string[]) =>
      this.patch({ wishlist: [...(this.snap?.wishlist ?? []).filter((id) => !off.includes(id) && !on.includes(id)), ...on] });
    change(add, drop);
    try {
      await this.inOrder(async () => {
        if (add.length) await this.must(this.db.from('wishlist').insert(add.map((course_id) => ({ user_id: this.userId, course_id }))), 'wishlist add');
        if (drop.length) await this.must(this.db.from('wishlist').delete().eq('user_id', this.userId).in('course_id', drop), 'wishlist remove');
      });
    } catch (e) {
      change(drop, add);
      throw e;
    }
    change(add, drop); // again, in case a refresh landed while it was on its way
  }

  async reportCourse(report: CourseReport) {
    const message = report.message.trim();
    if (!message) throw new Error('Add a short note about what’s off.');
    const { error } = await this.db.from('course_reports').insert({
      course_id: report.courseId, reporter_id: this.userId, kind: report.kind,
      tee_id: report.teeId ?? null, hole: report.hole ?? null, message: message.slice(0, 1000),
    });
    if (error) throw new Error(/reports today/.test(error.message) ? error.message : 'Couldn’t send that. Check your connection and try again.');
  }

  async react(roundId: string, emoji: ReactionEmoji) {
    const me = this.userId;
    const mine = (this.snap?.social.reactions[roundId] ?? []).find((r) => r.playerId === me);
    const off = mine?.emoji === emoji;
    const put = (mineNow: Reaction | undefined) => {
      if (!this.snap) return;
      const others = (this.snap.social.reactions[roundId] ?? []).filter((r) => r.playerId !== me);
      const next = mineNow ? [...others, mineNow] : others;
      this.patch({ social: { ...this.snap.social, reactions: { ...this.snap.social.reactions, [roundId]: next } } });
    };
    const next = off ? undefined : { playerId: me, emoji };
    put(next);
    try {
      await this.inOrder(() => off
        ? this.must(this.db.from('reactions').delete().eq('round_id', roundId).eq('user_id', me), 'remove reaction')
        : this.must(this.db.from('reactions').upsert({ round_id: roundId, user_id: me, emoji }), 'react'));
    } catch (e) {
      put(mine);
      throw e;
    }
    put(next);
  }

  async addComment(roundId: string, text: string) {
    const pending: Comment = { id: `pending-${Date.now()}`, playerId: this.userId, text, at: new Date().toISOString() };
    const put = (add: Comment | undefined) => {
      if (!this.snap) return;
      const list = (this.snap.social.comments[roundId] ?? []).filter((c) => c.id !== pending.id && c.id !== add?.id);
      const next = add ? [...list, add] : list;
      this.patch({ social: { ...this.snap.social, comments: { ...this.snap.social.comments, [roundId]: next } } });
    };
    put(pending);
    try {
      const row = (await this.inOrder(() => this.must(
        this.db.from('comments').insert({ round_id: roundId, user_id: this.userId, body: text }).select('id, created_at').single(),
        'comment',
      ))) as { id: string; created_at: string };
      put({ ...pending, id: row.id, at: row.created_at });
    } catch (e) {
      put(undefined);
      throw e;
    }
  }

  /**
   * People search. Every word must match the name or the username, in any order ("russo mike", "mike r",
   * "@birdie_hunter" all work). Exact and leading username/name matches come first.
   */
  async searchPlayers(query: string): Promise<Player[]> {
    const q = safeQuery(query).toLowerCase();
    if (q.length < 2) return [];
    const words = q.split(/\s+/).filter(Boolean).slice(0, 4);
    let req = this.db.from('profiles').select('*').neq('id', this.userId);
    for (const w of words) req = req.or(`display_name.ilike.%${w}%,username.ilike.%${w}%`);
    const rows = (await this.must(req.limit(40), 'search')) as ProfileRow[];
    const score = (p: ProfileRow) => {
      const name = (p.display_name ?? '').toLowerCase();
      const user = (p.username ?? '').toLowerCase();
      if (user === q.replace(/\s+/g, '')) return 0;
      if (name === q) return 1;
      if (user.startsWith(words[0]) || name.startsWith(words[0])) return 2;
      if (name.split(/\s+/).some((part) => part.startsWith(words[0]))) return 3;
      return 4;
    };
    const blocked = new Set((this.snap?.blocked ?? []).map((p) => p.id));
    return rows
      .filter((p) => !blocked.has(p.id))
      .sort((a, b) => score(a) - score(b) || (a.display_name ?? '').localeCompare(b.display_name ?? ''))
      .slice(0, 25)
      .map((p) => toPlayer(p, this.userId));
  }

  async blockPlayer(playerId: string) {
    // The database ends the friendship, requests and invites between you.
    const { error } = await this.db.from('blocks').insert({ blocker_id: this.userId, blocked_id: playerId });
    if (error && error.code !== '23505') throw new Error('Couldn’t block them. Check your connection and try again.');
  }

  async unblockPlayer(playerId: string) {
    const { error } = await this.db.from('blocks').delete().eq('blocker_id', this.userId).eq('blocked_id', playerId);
    if (error) throw new Error('Couldn’t unblock them. Check your connection and try again.');
  }

  async report({ playerId, commentId, reason }: PlayerReport) {
    const { error } = await this.db.from('player_reports').insert({ reporter_id: this.userId, reported_id: playerId, comment_id: commentId ?? null, reason });
    if (error) throw new Error(/reports today|any more/.test(error.message) ? error.message : 'Couldn’t send that. Check your connection and try again.');
  }

  async sendFriendRequest(playerId: string) {
    await this.must(this.db.from('friendships').insert({ requester_id: this.userId, addressee_id: playerId }), 'friend request');
    await this.refreshPeople();
  }

  async respondToRequest(playerId: string, accept: boolean) {
    const q = this.db.from('friendships');
    if (accept) {
      await this.must(q.update({ status: 'accepted', responded_at: new Date().toISOString() }).eq('requester_id', playerId).eq('addressee_id', this.userId), 'accept');
    } else {
      await this.must(q.delete().eq('requester_id', playerId).eq('addressee_id', this.userId), 'decline');
    }
    await this.refreshPeople();
    // A new friend's rounds become visible: pick them up in the background.
    if (accept) this.refreshLater();
  }

  async removeFriend(playerId: string) {
    const me = this.userId;
    await this.must(
      this.db.from('friendships').delete().or(`and(requester_id.eq.${me},addressee_id.eq.${playerId}),and(requester_id.eq.${playerId},addressee_id.eq.${me})`),
      'remove friend',
    );
    await this.refreshPeople();
    // Their rounds drop out of your feed.
    this.refreshLater();
  }

  // ── Events ──────────────────────────────────────────────────────────────

  async createEvent(input: NewEvent): Promise<string> {
    const dates = input.rounds.map((r) => r.scheduledOn).sort();
    let event: { id: string } | null = null;
    for (let attempt = 0; attempt < 3 && !event; attempt++) {
      const { data, error } = await this.db.from('events').insert({
        kind: input.kind, name: input.name.trim(), organizer_id: this.userId, format: input.format, join_code: makeJoinCode(),
        starts_on: dates[0] ?? todayISO(), ends_on: dates[dates.length - 1] ?? null,
      }).select('id').single();
      if (error && !/join_code/.test(error.message)) throw new Error(`create event: ${error.message}`);
      event = data as { id: string } | null; // retry only on a join-code collision
    }
    if (!event) throw new Error('create event: could not allocate a join code');
    if (input.rounds.length) {
      await this.must(this.db.from('event_rounds').insert(input.rounds.map((r, i) => ({
        event_id: event!.id, seq: i + 1, name: r.name, course_id: r.courseId, tee_id: r.teeId ?? null,
        scheduled_on: r.scheduledOn, tee_time: r.teeTime ?? null, holes: r.holes,
      }))), 'schedule');
    }
    const invite = input.inviteIds.filter((id) => id !== this.userId);
    if (invite.length) {
      await this.must(this.db.from('event_members').insert(invite.map((profile_id) => ({ event_id: event!.id, profile_id, invited_by: this.userId }))), 'invites');
    }
    await this.refreshEvents();
    return event.id;
  }

  async joinEvent(code: string): Promise<string> {
    const { data, error } = await this.db.rpc('join_event', { code });
    if (error) throw new Error(/No event/.test(error.message) ? 'No event with that code.' : error.message);
    await this.refreshEvents();
    // Other members' rounds in it may now be visible.
    this.refreshLater();
    return data as string;
  }

  async respondToEvent(eventId: string, accept: boolean) {
    await this.must(this.db.from('event_members').update({ status: accept ? 'joined' : 'declined' }).eq('event_id', eventId).eq('profile_id', this.userId), 'respond');
    await this.refreshEvents();
    if (accept) this.refreshLater();
  }

  async inviteToEvent(eventId: string, playerIds: string[]) {
    if (!playerIds.length) return;
    await this.must(this.db.from('event_members').upsert(playerIds.map((profile_id) => ({ event_id: eventId, profile_id, invited_by: this.userId, status: 'invited' })), { onConflict: 'event_id,profile_id', ignoreDuplicates: true }), 'invite');
    await this.refreshEvents();
  }

  async leaveEvent(eventId: string) {
    await this.must(this.db.from('event_members').delete().eq('event_id', eventId).eq('profile_id', this.userId), 'leave');
    await this.refreshEvents();
  }

  async deleteEvent(eventId: string) {
    await this.must(this.db.from('events').delete().eq('id', eventId), 'delete event');
    await this.refreshEvents();
  }

  async updateEvent(eventId: string, changes: { name?: string; format?: EventFormat }) {
    await this.must(this.db.from('events').update({
      ...(changes.name !== undefined ? { name: changes.name.trim() } : {}),
      ...(changes.format ? { format: changes.format } : {}),
    }).eq('id', eventId), 'update event');
    await this.refreshEvents();
  }

  async updateEventRound(eventRoundId: string, changes: EventRoundChanges) {
    const row: Record<string, unknown> = {};
    if (changes.name !== undefined) row.name = changes.name.trim();
    if (changes.scheduledOn !== undefined) row.scheduled_on = changes.scheduledOn;
    if ('teeTime' in changes) row.tee_time = changes.teeTime ?? null;
    if (changes.courseId !== undefined) row.course_id = changes.courseId;
    if ('teeId' in changes) row.tee_id = changes.teeId ?? null;
    if (changes.holes !== undefined) row.holes = changes.holes;
    await this.must(this.db.from('event_rounds').update(row).eq('id', eventRoundId), 'update event round');
    const eventId = this.snap?.eventRounds.find((r) => r.id === eventRoundId)?.eventId;
    if (changes.scheduledOn && eventId) await this.syncEventDates(eventId);
    await this.refreshEvents();
  }

  async addEventRound(eventId: string, round: NewEventRound) {
    const seq = Math.max(0, ...(this.snap?.eventRounds.filter((r) => r.eventId === eventId).map((r) => r.seq) ?? [])) + 1;
    await this.must(this.db.from('event_rounds').insert({
      event_id: eventId, seq, name: round.name.trim(), course_id: round.courseId, tee_id: round.teeId ?? null,
      scheduled_on: round.scheduledOn, tee_time: round.teeTime ?? null, holes: round.holes,
    }), 'add round');
    await this.syncEventDates(eventId);
    await this.refreshEvents();
  }

  async deleteEventRound(eventRoundId: string) {
    const eventId = this.snap?.eventRounds.find((r) => r.id === eventRoundId)?.eventId;
    await this.must(this.db.from('event_rounds').delete().eq('id', eventRoundId), 'remove round');
    if (eventId) await this.syncEventDates(eventId);
    await this.refreshEvents();
  }

  /** Keep an event's date range spanning its schedule (an empty schedule keeps the start date it has). */
  private async syncEventDates(eventId: string) {
    const { data, error } = await this.db.from('event_rounds').select('scheduled_on').eq('event_id', eventId).order('scheduled_on');
    if (error || !data?.length) return;
    await this.must(this.db.from('events').update({ starts_on: data[0].scheduled_on, ends_on: data[data.length - 1].scheduled_on }).eq('id', eventId), 'update event dates');
  }

  async setPairings(eventRoundId: string, pairs: [string, string][]) {
    await this.must(this.db.from('event_matches').delete().eq('event_round_id', eventRoundId), 'clear pairings');
    if (pairs.length) {
      await this.must(this.db.from('event_matches').insert(pairs.map(([a, b]) => ({ event_round_id: eventRoundId, player_a: a, player_b: b }))), 'pairings');
    }
    await this.refreshEvents();
  }
}
