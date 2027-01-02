import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CompetitionEvent, EventKind, EventFormat, EventMatch, EventMember, EventRound } from '@/domain/competition';
import { summarizeCourse, type Comment, type Course, type CourseSummary, type HoleScore, type Player, type ReactionEmoji, type Round, type SimCourse, type SocialState } from '@/domain/types';

import { nearest } from '@/domain/geo';
import { FRIENDS, generateFriendRounds, generateSampleRounds, ME } from './sample/generate';
import { generateSocial } from './sample/social';
import seed from './seed/courses.ct.json';
import type { SideGame } from '@/domain/sideGames';
import type { SideMatch } from '@/domain/sideMatch';
import type { SetAward } from '@/domain/awards';
import type { CardCount, CardPackRecord, CourseCard } from '@/domain/cards';
import type { ShowcaseItem } from '@/domain/showcase';

/** Everything the app reads. `SupabaseRepository` (signed in) and `LocalRepository` (offline demo) both produce it. */
/** Hole alerts on a friend's round: birdies or better and doubles or worse, or every hole. */
export type FollowLevel = 'big' | 'all';

export interface AppSnapshot {
  me: Player;
  friends: Player[];
  /** People who appear on rounds you can see but aren't your friends (e.g. tagged by a friend). */
  others: Player[];
  requests: { incoming: Player[]; outgoing: Player[] };
  /** Players you've blocked (Settings → Blocked players). */
  blocked: Player[];
  /** Every course, lightweight (browse + search). */
  courseIndex: CourseSummary[];
  /** Full scorecards loaded so far: courses in visible rounds, your wishlist, and any opened on demand. */
  courses: Course[];
  simCourses: SimCourse[];
  /** The signed-in user's rounds. */
  rounds: Round[];
  /** Rounds owned by friends (read-only here). */
  friendRounds: Round[];
  wishlist: string[];
  social: SocialState;
  /** Leagues, tournaments and scheduled rounds you organize, belong to, or are invited to. */
  events: CompetitionEvent[];
  eventMembers: EventMember[];
  eventRounds: EventRound[];
  eventMatches: EventMatch[];
  /** 2v2 best-ball side matches on groups you can see (one per group). */
  sideMatches: SideMatch[];
  sideGames: SideGame[];
  /** Your Premium (from your entitlement; `me.premium` matches `active`). `until` = when it ends (none = open-ended). */
  premiumStatus?: PremiumStatus;
  /** Your trading cards (saved pulls). */
  cards?: CourseCard[];
  /** Your card packs, opened or not. */
  packs?: CardPackRecord[];
  /** Set awards you've earned, opened or not. */
  awards?: SetAward[];
}

export interface PremiumStatus {
  active: boolean;
  until?: string;
  /** When Premium last ended, for a player who had it: what they earned before then stays, as it was. */
  ended?: string;
  /** 'preview' = the free checkout while payments aren't wired in; 'tester' / 'promo' = granted by hand. */
  source?: 'app_store' | 'promo' | 'tester' | 'preview';
}

/** Input for creating an event (the organizer is added automatically). */
export interface NewEvent {
  kind: EventKind;
  name: string;
  format: EventFormat;
  /** May be empty: a league starts with no schedule and the organizer adds rounds as they're set. */
  rounds: Omit<EventRound, 'id' | 'eventId' | 'seq'>[];
  inviteIds: string[];
}

export interface SyncStatus {
  /** Saves waiting to upload. */
  pending: number;
  /** The last upload attempt failed (no signal); it will keep retrying. */
  failing: boolean;
  /** Saves the server refused (e.g. the round was finished, so only its owner can change it). Dropped, not retried. */
  rejected: SyncNotice[];
}

/** A save the server refused, explained for the player. */
export interface SyncNotice {
  id: string;
  roundId: string;
  text: string;
}

/** What a player says is off about a course (course page → Report a problem). */
export type CourseReportKind = 'par' | 'yardage' | 'tees' | 'rating' | 'stroke_index' | 'location' | 'details' | 'other';
export interface CourseReport {
  courseId: string;
  kind: CourseReportKind;
  teeId?: string;
  hole?: number;
  message: string;
}

export type NewEventRound = Omit<EventRound, 'id' | 'eventId' | 'seq'>;
export type EventRoundChanges = Partial<Pick<EventRound, 'name' | 'scheduledOn' | 'teeTime' | 'courseId' | 'teeId' | 'holes'>>;

export interface Repository {
  /** Cached after the first call; `force` refetches. */
  load(force?: boolean): Promise<AppSnapshot>;
  /** What this phone saved last time, shown at launch while `load` fetches fresh data. Optional (local data is instant). */
  cachedSnapshot?(): Promise<AppSnapshot | null>;
  /** Courses matching a name or town, found on the server; the phone needn't hold every course. */
  searchCourses(query: string): Promise<CourseSummary[]>;
  /** The `n` courses nearest a point, nearest first. */
  nearbyCourses(origin: { lat: number; lng: number }, n: number): Promise<CourseSummary[]>;
  /** Summaries for specific courses (e.g. one you're looking at from a friend's round). */
  courseSummaries(ids: string[]): Promise<CourseSummary[]>;
  /** Make sure full scorecards for these course ids are in the snapshot (no-op when already loaded). */
  loadCourses(ids: string[]): Promise<void>;
  /** Save a round you own, or one you're keeping score for (group scoring; `ownerId` is the friend).
   *  `holes` limits the write to those hole numbers (so others' entries on other holes are never overwritten). */
  saveRound(round: Round, opts?: { holes?: number[] }): Promise<void>;
  /** Shared scoring: write holes on a round you're playing but don't own (while it's in progress). */
  saveHoleScores(round: Round, holes: { hole: number; score: HoleScore | null }[]): Promise<void>;
  /**
   * Offline-safe versions for the course: applied to the snapshot at once, kept in an outbox on the phone and
   * uploaded in order in the background, retrying until they succeed. Return the updated snapshot.
   */
  queueRound(round: Round, opts?: { holes?: number[] }): Promise<AppSnapshot>;
  queueHoleScores(round: Round, holes: { hole: number; score: HoleScore | null }[]): Promise<AppSnapshot>;
  /** Try to upload the outbox now (e.g. back on screen). */
  flushOutbox(): Promise<void>;
  /** Outbox state for the "Offline · will sync" indicator; the callback fires on every change. */
  outboxStatus(): SyncStatus;
  onOutboxChange(cb: () => void): () => void;
  /** Called when data changed in the background (a refresh after an action finished). Optional. */
  onSnapshotChange?(cb: () => void): () => void;
  /** Hide a refused-save notice once the player has read it. */
  dismissSyncNotice(id: string): void;
  deleteRound(id: string): Promise<void>;
  /** Refetch just the rounds in one group (live scores while playing), merged into the snapshot. */
  refreshGroup(groupKey: string): Promise<AppSnapshot>;
  /** Which hole alerts you asked for on a friend's round in progress (null = none). */
  roundFollow(roundId: string): Promise<FollowLevel | null>;
  /** Ask for, change or (null) stop hole alerts on a friend's round. */
  setRoundFollow(roundId: string, level: FollowLevel | null): Promise<void>;
  /** Ask the server which trading cards your finished rounds have earned; returns all your cards afterwards (throws when offline). */
  claimCards(): Promise<{ cards: CourseCard[]; packs: CardPackRecord[]; awards: SetAward[] }>;
  /** Opened trading cards by id that you're allowed to see: friends' cards they've put in their showcase (and your own). */
  showcaseCards(ids: string[]): Promise<CourseCard[]>;
  /** A friend's whole history: every round of theirs you can see, and their opened trading cards. */
  playerHistory(id: string): Promise<{ rounds: Round[]; cards: CourseCard[] }>;
  /** Mark a card's pack opened (so its reveal plays once, on any phone). */
  openPack(id: string): Promise<void>;
  /** Mark a set award's pack opened. */
  openAward(id: string): Promise<void>;
  /** How many players have earned a set award. */
  awardCount(id: string): Promise<number>;
  /** How many of each of a course's cards from a set exist, across everybody. */
  circulation(courseId: string, setId: string): Promise<CardCount[]>;
  /** Add or change a group's side match (while a round in the group is in progress). */
  setSideMatch(sm: SideMatch): Promise<void>;
  /** Remove a group's side match. */
  removeSideMatch(groupKey: string): Promise<void>;
  /** Add or change a group's side game: skins, Stableford, match, nines or Nassau. */
  setSideGame(sg: SideGame): Promise<void>;
  removeSideGame(groupKey: string): Promise<void>;
  /** Premium checkout (preview, no payment): grant Premium for a month or a year. Returns when it ends. */
  claimPremium(plan: 'monthly' | 'yearly'): Promise<string | null>;
  /** End your preview Premium (to try the checkout again). */
  endPremium(): Promise<void>;
  setWishlist(courseIds: string[]): Promise<void>;
  /** Flag something off about a course's data for review (npm run db:reports). Throws a readable message. */
  reportCourse(report: CourseReport): Promise<void>;
  /** Toggle my reaction on a round (same emoji again removes it). */
  react(roundId: string, emoji: ReactionEmoji): Promise<void>;
  addComment(roundId: string, text: string): Promise<void>;
  clearRounds(): Promise<void>;
  searchPlayers(query: string): Promise<Player[]>;
  sendFriendRequest(playerId: string): Promise<void>;
  respondToRequest(playerId: string, accept: boolean): Promise<void>;
  removeFriend(playerId: string): Promise<void>;
  /** End the friendship and stop the two of you finding or contacting each other. They aren't told. */
  blockPlayer(playerId: string): Promise<void>;
  unblockPlayer(playerId: string): Promise<void>;
  /** Report a player (or one of their comments) for us to review. */
  report(report: PlayerReport): Promise<void>;
  /** Returns the new event's id. */
  createEvent(input: NewEvent): Promise<string>;
  /** Join with a share code; returns the event id. */
  joinEvent(code: string): Promise<string>;
  respondToEvent(eventId: string, accept: boolean): Promise<void>;
  inviteToEvent(eventId: string, playerIds: string[]): Promise<void>;
  leaveEvent(eventId: string): Promise<void>;
  deleteEvent(eventId: string): Promise<void>;
  /** Match play: replace an event round's pairings. */
  setPairings(eventRoundId: string, pairs: [string, string][]): Promise<void>;
  /** Organizer: rename the event or change its format settings (e.g. a scheduled round's note or group size). */
  updateEvent(eventId: string, changes: { name?: string; format?: EventFormat }): Promise<void>;
  /** Organizer: add a one-off round to a league or tournament schedule (named and numbered next in line). */
  addEventRound(eventId: string, round: NewEventRound): Promise<void>;
  /** Organizer: take a round off the schedule (rounds logged for it stay, just unlinked). */
  deleteEventRound(eventRoundId: string): Promise<void>;
  /** Organizer: move an event round (date, tee time, course, tee, holes) or rename it. */
  updateEventRound(eventRoundId: string, changes: EventRoundChanges): Promise<void>;
  /** Edit your own profile. Throws a readable message (e.g. username taken). */
  updateProfile(changes: ProfileChanges): Promise<void>;
  /** Set your profile photo from a small JPEG (base64), or remove it with null. */
  setAvatar(jpegBase64: string | null): Promise<void>;
  /** Offline demo only: restore the generated sample data. */
  resetToSample?(): Promise<void>;
}

export type ReportReason = 'name_photo' | 'harassment' | 'spam' | 'other';
export interface PlayerReport {
  playerId: string;
  commentId?: string;
  reason: ReportReason;
}

export interface ProfileChanges {
  name?: string;
  /** Lowercase letters, numbers and underscores, 3–20; null clears it. */
  username?: string | null;
  tagline?: string | null;
  homeCourseId?: string | null;
  /** Premium look: the course painting for Home and the profile header (null = the seasonal one). */
  homeHero?: string | null;
  /** What to show off on your profile (at most 6; empty = let the profile pick). */
  showcase?: ShowcaseItem[];
}

export const COURSE_DATA_ATTRIBUTION = seed._attribution;

const KEY = 'gk:v2:user';
interface Stored {
  rounds: Round[];
  friendRounds: Round[];
  wishlist: string[];
  social: SocialState;
  sideMatches?: SideMatch[];
  sideGames?: SideGame[];
}

const courses = seed.courses as Course[];

const sample = (): Stored => {
  const rounds = generateSampleRounds(courses);
  const friendRounds = generateFriendRounds(courses);
  return {
    rounds,
    friendRounds,
    wishlist: ['fox-hopyard', 'tpc-river-highlands', 'crestbrook-park'],
    social: generateSocial([...rounds, ...friendRounds]),
  };
};

/**
 * Offline demo: bundled course seed + generated sample rounds in AsyncStorage. Used only when Supabase isn't
 * configured (no EXPO_PUBLIC_SUPABASE_* env vars); sample data never goes to the database.
 */
export class LocalRepository implements Repository {
  private cache: Stored | null = null;

  private async read(): Promise<Stored> {
    if (this.cache) return this.cache;
    let stored: Stored | null = null;
    try {
      const raw = await AsyncStorage.getItem(KEY);
      stored = raw ? (JSON.parse(raw) as Stored) : null;
    } catch {
      stored = null;
    }
    this.cache = stored ?? sample();
    if (!stored) await this.write(this.cache);
    return this.cache;
  }

  private async write(next: Stored) {
    this.cache = next;
    try {
      await AsyncStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Storage can be unavailable (e.g. private browsing); keep working in memory.
    }
  }

  async load(): Promise<AppSnapshot> {
    const s = await this.read();
    return {
      me: { ...ME, premium: true }, // the offline demo shows everything, Premium included
      friends: FRIENDS, others: [], requests: { incoming: [], outgoing: [] }, blocked: [],
      events: [], eventMembers: [], eventRounds: [], eventMatches: [], sideMatches: s.sideMatches ?? [], sideGames: s.sideGames ?? [],
      courseIndex: courses.map(summarizeCourse), courses, simCourses: [], rounds: s.rounds, friendRounds: s.friendRounds, wishlist: s.wishlist, social: s.social,
    };
  }

  async loadCourses() {
    // Offline demo: every bundled course is already loaded.
  }

  async searchCourses(query: string) {
    const q = query.trim().toLowerCase();
    return courses.map(summarizeCourse)
      .filter((c) => !q || c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q))
      .slice(0, 40);
  }

  async nearbyCourses(origin: { lat: number; lng: number }, n: number) {
    return nearest(courses.map(summarizeCourse), origin, { limit: n, maxMiles: Infinity });
  }

  async courseSummaries(ids: string[]) {
    const want = new Set(ids);
    return courses.map(summarizeCourse).filter((c) => want.has(c.id));
  }

  async saveRound(round: Round) {
    const s = await this.read();
    if (round.ownerId && round.ownerId !== ME.id) {
      await this.write({ ...s, friendRounds: [...s.friendRounds.filter((r) => r.id !== round.id), round] });
      return;
    }
    await this.write({ ...s, rounds: [...s.rounds.filter((r) => r.id !== round.id), round] });
  }

  async deleteRound(id: string) {
    const s = await this.read();
    await this.write({ ...s, rounds: s.rounds.filter((r) => r.id !== id), friendRounds: s.friendRounds.filter((r) => r.id !== id) });
  }

  async setWishlist(courseIds: string[]) {
    const s = await this.read();
    await this.write({ ...s, wishlist: courseIds });
  }

  /** Offline demo: there's nowhere to send it; accepted so the flow can be tried. */
  async reportCourse(report: CourseReport) {
    if (!report.message.trim()) throw new Error('Add a short note about what’s off.');
  }

  async react(roundId: string, emoji: ReactionEmoji) {
    const s = await this.read();
    const list = s.social.reactions[roundId] ?? [];
    const mine = list.find((x) => x.playerId === ME.id);
    const rest = list.filter((x) => x.playerId !== ME.id);
    const next = mine?.emoji === emoji ? rest : [...rest, { playerId: ME.id, emoji }];
    await this.write({ ...s, social: { ...s.social, reactions: { ...s.social.reactions, [roundId]: next } } });
  }

  async addComment(roundId: string, text: string) {
    const s = await this.read();
    const list = s.social.comments[roundId] ?? [];
    const comment: Comment = { id: `${roundId}-c${Date.now()}`, playerId: ME.id, text, at: new Date().toISOString() };
    await this.write({ ...s, social: { ...s.social, comments: { ...s.social.comments, [roundId]: [...list, comment] } } });
  }

  async clearRounds() {
    const s = await this.read();
    await this.write({ ...s, rounds: [] });
  }

  async searchPlayers(): Promise<Player[]> {
    return [];
  }

  async sendFriendRequest() {}

  async respondToRequest() {}

  async removeFriend() {}

  async blockPlayer() {}

  async unblockPlayer() {}

  async report() {}

  private needsAccount(): never {
    throw new Error('Leagues and events need an account (this is the offline demo).');
  }

  async refreshGroup() { return this.load(); }

  // Nothing pushes in the offline demo; the choice is just remembered while the app is open.
  private follows = new Map<string, FollowLevel>();
  async roundFollow(roundId: string) { return this.follows.get(roundId) ?? null; }
  async setRoundFollow(roundId: string, level: FollowLevel | null) {
    if (level) this.follows.set(roundId, level); else this.follows.delete(roundId);
  }

  // Trading cards need an account (the draw is made on the server).
  async claimCards() { return { cards: [], packs: [], awards: [] }; }
  async showcaseCards(): Promise<CourseCard[]> { return []; }

  async openPack() {}
  async openAward() {}
  async awardCount() { return 0; }
  async circulation(): Promise<CardCount[]> { return []; }
  async playerHistory(id: string) {
    const s = await this.load();
    return { rounds: s.friendRounds.filter((r) => r.ownerId === id), cards: [] };
  }

  async setSideMatch(sm: SideMatch) {
    const s = await this.read();
    await this.write({ ...s, sideMatches: [...(s.sideMatches ?? []).filter((x) => x.groupKey !== sm.groupKey), sm] });
  }

  async setSideGame(sg: SideGame) {
    const s = await this.read();
    await this.write({ ...s, sideGames: [...(s.sideGames ?? []).filter((x) => x.groupKey !== sg.groupKey), sg] });
  }

  async removeSideGame(groupKey: string) {
    const s = await this.read();
    await this.write({ ...s, sideGames: (s.sideGames ?? []).filter((x) => x.groupKey !== groupKey) });
  }

  async removeSideMatch(groupKey: string) {
    const s = await this.read();
    await this.write({ ...s, sideMatches: (s.sideMatches ?? []).filter((x) => x.groupKey !== groupKey) });
  }

  // The offline demo always has Premium.
  async claimPremium() { return null; }
  async endPremium() { this.needsAccount(); }

  // The offline demo already saves on the phone: queueing is just saving.
  async queueRound(round: Round) { await this.saveRound(round); return this.load(); }

  async queueHoleScores() { return this.load(); }

  async flushOutbox() {}

  outboxStatus() { return { pending: 0, failing: false, rejected: [] }; }

  dismissSyncNotice() {}

  onOutboxChange() { return () => {}; }

  async saveHoleScores() {}

  async createEvent(): Promise<string> { this.needsAccount(); }

  async joinEvent(): Promise<string> { this.needsAccount(); }

  async respondToEvent() { this.needsAccount(); }

  async inviteToEvent() { this.needsAccount(); }

  async leaveEvent() { this.needsAccount(); }

  async deleteEvent() { this.needsAccount(); }

  async setPairings() { this.needsAccount(); }

  async updateEvent() { this.needsAccount(); }

  async updateEventRound() { this.needsAccount(); }

  async addEventRound() { this.needsAccount(); }

  async deleteEventRound() { this.needsAccount(); }

  async updateProfile(): Promise<void> {
    throw new Error('Profiles need an account (this is the offline demo).');
  }

  async setAvatar(): Promise<void> {
    throw new Error('Profile photos need an account (this is the offline demo).');
  }

  async resetToSample() {
    await this.write(sample());
  }
}
