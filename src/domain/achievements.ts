import { courseCollection, type CollectibleDef, type TierDef } from './collection';
import type { HoleResult, RoundSummary } from './stats';
import type { Course, RoundKind, SimCourse, Tier } from './types';

/** The badge wall's sections, by topic. A badge's shape (not its section) says whether it counts, repeats or is one-off. */
export type AchievementCategory = 'scoring' | 'green' | 'courses' | 'friends' | 'sim';

/** Something that happens on a single hole. */
export type HoleFeat = 'ace' | 'eagle' | 'albatross' | 'snowman' | 'fourPutt';
/** Something a whole round does. */
export type RoundFeat = 'birdieStreak2' | 'birdieStreak3' | 'bogeyFree' | 'noDoubles' | 'underPar' | 'allFairways' | 'comeback'
  | 'scrambler' | 'zeroThreePutts' | 'onePutt10' | 'parTrain';

export type AchievementRule =
  // Each round that does it counts once.
  | { type: 'roundUnder'; score: number } // full 18, strokes < score
  | { type: 'holeFeat'; feat: HoleFeat }
  | { type: 'roundFeat'; feat: RoundFeat }
  | { type: 'roundTotal'; stat: 'sandShots'; atLeast: number } // at least this many (entered) of a stat in one round
  | { type: 'fullRoundsInADay'; count: number } // the round that makes it this many full rounds on one day
  | { type: 'sameScoreBackToBack' } // a full round with the same score as the full round before it
  | { type: 'personalBest' } // a full round lower than every earlier full round
  | { type: 'groupSwing'; swing: 'choke' | 'diamonds' } // a group of four, front-nine leader vs. final standings
  | { type: 'aceWitness' } // someone else in your group made a hole in one
  | { type: 'sideMatch'; feat: 'carry' | 'clutch' } // best ball: your ball counted on 12+ holes / won the match on the 18th
  | { type: 'eventFeat'; feat: 'champion' | 'commissioner' } // won a tournament / ran a league to the end of its season
  // Counted across your career, one unit at a time.
  | { type: 'holeCount'; result: 'par' | 'birdie' | 'eagle' } // holes at exactly par / one under / two or more under
  | { type: 'careerBirdies'; count: number } // birdie or better
  | { type: 'careerRounds' }
  | { type: 'uniqueCourses' }
  | { type: 'statesPlayed' }
  | { type: 'collectiblesEarned' }
  | { type: 'roundsWith'; players: number } // rounds with at least this many players on the card
  | { type: 'seasons'; count: number } // distinct seasons played in (Dec–Feb winter, Mar–May spring, …)
  | { type: 'taggedCourses'; tag: string; count: number };

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  /** Which rounds the rule sees: real-course rounds or sim rounds — never both. */
  track: RoundKind;
  rule: AchievementRule;
  /** Drawn on the badge: an icon name from `src/components/badge-icons.ts`. */
  icon: string;
  /** Text drawn in place of the icon (the score on the Break badges). */
  mark?: string;
  /** Hidden until earned: no name, description or progress on the badge wall. */
  secret?: boolean;
  /** "Every time": counts each round that does it (at most once per round), shown as ×N. */
  repeat?: boolean;
  /** Tiered running count: Bronze → Silver → Gold → Diamond at these counts. The count keeps running past the last. */
  tiers?: { tier: Tier; at: number }[];
}

export interface AchievementState {
  def: AchievementDef;
  current: number;
  target: number;
  earned: boolean;
  earnedOn?: string;
  /** The round that first completed it. */
  earnedRoundId?: string;
  /** The last round that added to it, and when. */
  lastOn?: string;
  /** Repeat badges: how many rounds have earned it. */
  times?: number;
  /** Tiered badges: the tier reached so far (none below the first). `current` is the full running count. */
  tier?: Tier;
  /** Tiered badges: the round (and date) that reached each tier. */
  tierRounds?: Partial<Record<Tier, { roundId: string; date: string }>>;
  /** Tiered and repeat badges: the round behind each unit counted, oldest first. */
  log?: string[];
}

export interface AchievementContext {
  courses: Course[];
  simCourses: SimCourse[];
  tiers: TierDef[];
  /** Resolved collectible set per course. */
  setFor: (course: Course) => CollectibleDef[];
  /** Every completed round in the same group as this one (each player's own round, this one included). */
  groupOf?: (roundId: string) => RoundSummary[];
  /** The player has Premium, so Premium collectibles count toward Keepsakes. No badge is Premium itself. */
  premium?: boolean;
  /** Best-ball side match on this round, from this player's side: holes their ball counted, and won on the 18th. */
  sideFeat?: (roundId: string) => { counted: number; clutch: boolean } | undefined;
  /** The player's rounds that won a tournament / finished a league they ran (computed from events after handicaps). */
  eventFeats?: { champion: string[]; commissioner: string[] };
}

/**
 * In a group of exactly four full 18-hole rounds: were you alone at the top (or bottom) after the front nine, and
 * alone at the other end after 18? Gross strokes; any tie at either end doesn't count.
 */
function groupSwing(s: RoundSummary, group: RoundSummary[], swing: 'choke' | 'diamonds'): boolean {
  const full = group.filter((g) => g.isComplete && g.isFull18 && g.front);
  if (full.length !== 4 || !s.isFull18 || !s.front || !full.some((g) => g.roundId === s.roundId)) return false;
  const others = full.filter((g) => g.roundId !== s.roundId);
  const frontBest = others.every((o) => s.front!.strokes < o.front!.strokes);
  const frontWorst = others.every((o) => s.front!.strokes > o.front!.strokes);
  const finalBest = others.every((o) => s.strokes < o.strokes);
  const finalWorst = others.every((o) => s.strokes > o.strokes);
  return swing === 'choke' ? frontBest && finalWorst : frontWorst && finalBest;
}

const HOLE_FEATS: Record<HoleFeat, (h: HoleResult) => boolean> = {
  ace: (h) => h.score.strokes === 1,
  eagle: (h) => h.toPar <= -2,
  albatross: (h) => h.toPar <= -3,
  snowman: (h) => h.score.strokes === 8,
  fourPutt: (h) => (h.score.putts ?? 0) >= 4,
};

/** Longest run of consecutive holes passing the test, in play order. */
const longestRun = (s: RoundSummary, test: (h: HoleResult) => boolean) => {
  let best = 0;
  let run = 0;
  for (const h of s.results) {
    run = test(h) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

const ROUND_FEATS: Record<RoundFeat, (s: RoundSummary) => boolean> = {
  birdieStreak2: (s) => longestRun(s, (h) => h.toPar <= -1) >= 2,
  birdieStreak3: (s) => longestRun(s, (h) => h.toPar <= -1) >= 3,
  parTrain: (s) => longestRun(s, (h) => h.toPar <= 0) >= 5,
  bogeyFree: (s) => s.isFull18 && s.results.every((h) => h.toPar <= 0),
  noDoubles: (s) => s.isFull18 && s.results.every((h) => h.toPar <= 1),
  underPar: (s) => s.isFull18 && s.toPar < 0,
  allFairways: (s) => {
    const tees = s.results.filter((h) => h.hole.par > 3);
    return s.isFull18 && tees.length > 0 && tees.every((h) => h.score.fairway === 'hit');
  },
  // Back nine at least 6 strokes better (relative to par) than the front.
  comeback: (s) => !!s.front && !!s.back && (s.front.strokes - s.front.par) - (s.back.strokes - s.back.par) >= 6,
  // Par or better on 5 holes where the green was missed (GIR entered as a miss).
  scrambler: (s) => s.results.filter((h) => h.gir === false && h.toPar <= 0).length >= 5,
  // A full round, putts entered on every hole (an unentered stat is never 0), none of them three or more.
  zeroThreePutts: (s) => s.isFull18 && s.putts.entered === s.holesPlayed && s.results.every((h) => (h.score.putts ?? 0) <= 2),
  onePutt10: (s) => s.results.filter((h) => h.score.putts === 1).length >= 10,
};

/** Holes in one round at exactly par, exactly one under, or two or more under (aces on a par 3 included). */
const holeCount = (s: RoundSummary, result: 'par' | 'birdie' | 'eagle') =>
  s.results.filter((h) => (result === 'par' ? h.toPar === 0 : result === 'birdie' ? h.toPar === -1 : h.toPar <= -2)).length;

const seasonOf = (date: string) => {
  const m = Number(date.slice(5, 7));
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall';
};

/** One thing counted toward a badge: the round behind it. */
type Unit = { roundId: string; date: string };
const unit = (s: RoundSummary): Unit => ({ roundId: s.roundId, date: s.date });

/** The first round for each new key (course, state, season). */
const firsts = (rounds: RoundSummary[], key: (s: RoundSummary) => string | undefined): Unit[] => {
  const seen = new Set<string>();
  return rounds.flatMap((s) => {
    const k = key(s);
    if (!k || seen.has(k)) return [];
    seen.add(k);
    return [unit(s)];
  });
};

/** Everything counted toward a rule, oldest first. `rounds` are complete and in date order. */
function units(rule: AchievementRule, rounds: RoundSummary[], ctx: AchievementContext): Unit[] {
  const where = (test: (s: RoundSummary, i: number) => boolean) => rounds.filter(test).map(unit);
  const each = (count: (s: RoundSummary) => number) => rounds.flatMap((s) => Array<Unit>(count(s)).fill(unit(s)));
  const courseById = () => new Map(ctx.courses.map((c) => [c.id, c]));
  switch (rule.type) {
    case 'roundUnder':
      return where((s) => s.isFull18 && s.strokes < rule.score);
    case 'holeFeat':
      return where((s) => s.results.some(HOLE_FEATS[rule.feat]));
    case 'roundFeat':
      return where(ROUND_FEATS[rule.feat]);
    case 'roundTotal':
      return where((s) => s.results.reduce((n, h) => n + (h.score.sandShots ?? 0), 0) >= rule.atLeast);
    case 'fullRoundsInADay': {
      const perDay = new Map<string, number>();
      return where((s) => {
        if (!s.isFull18) return false;
        const n = (perDay.get(s.date) ?? 0) + 1;
        perDay.set(s.date, n);
        return n === rule.count;
      });
    }
    case 'sameScoreBackToBack': {
      const full = rounds.filter((s) => s.isFull18);
      return full.filter((s, i) => i > 0 && full[i - 1].strokes === s.strokes).map(unit);
    }
    case 'personalBest': {
      // The first full round sets the mark; it takes a later, lower one to beat it.
      let best: number | undefined;
      return where((s) => {
        if (!s.isFull18) return false;
        const beat = best !== undefined && s.strokes < best;
        if (best === undefined || s.strokes < best) best = s.strokes;
        return beat;
      });
    }
    case 'groupSwing':
      return where((s) => !!ctx.groupOf && groupSwing(s, ctx.groupOf(s.roundId), rule.swing));
    case 'aceWitness':
      return where((s) => (ctx.groupOf?.(s.roundId) ?? []).some((o) => o.roundId !== s.roundId && o.results.some((h) => h.score.strokes === 1)));
    case 'sideMatch':
      return where((s) => {
        const f = ctx.sideFeat?.(s.roundId);
        return !!f && (rule.feat === 'carry' ? f.counted >= 12 : f.clutch);
      });
    case 'eventFeat': {
      const ids = new Set(ctx.eventFeats?.[rule.feat] ?? []);
      return where((s) => ids.has(s.roundId));
    }
    case 'holeCount':
      return each((s) => holeCount(s, rule.result));
    case 'careerBirdies':
      return each((s) => s.birdies + s.eagles);
    case 'careerRounds':
      return where(() => true);
    case 'roundsWith':
      return where((s) => s.players >= rule.players);
    case 'uniqueCourses':
      return firsts(rounds, (s) => s.courseId);
    case 'statesPlayed': {
      const courses = courseById();
      return firsts(rounds, (s) => courses.get(s.courseId)?.state);
    }
    case 'taggedCourses': {
      const courses = courseById();
      return firsts(rounds, (s) => (courses.get(s.courseId)?.tags?.includes(rule.tag) ? s.courseId : undefined));
    }
    case 'seasons':
      return firsts(rounds, (s) => seasonOf(s.date));
    case 'collectiblesEarned': {
      const courses = courseById();
      const played = [...new Set(rounds.map((s) => s.courseId))];
      return played
        .flatMap((id) => {
          const c = courses.get(id);
          return c ? courseCollection(c, rounds, ctx.tiers, ctx.setFor(c), ctx.premium ?? true).items : [];
        })
        .flatMap((i) => (i.earned && i.roundId && i.earnedOn ? [{ roundId: i.roundId, date: i.earnedOn }] : []))
        .sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId));
    }
  }
}

/** How many units a one-off badge needs. */
const targetOf = (rule: AchievementRule) =>
  rule.type === 'careerBirdies' || rule.type === 'seasons' || rule.type === 'taggedCourses' ? rule.count : 1;

/**
 * Evaluates every badge. A round's date is the date it was earned (rounds are counted chronologically).
 */
export function evaluateAchievements(defs: AchievementDef[], summaries: RoundSummary[], ctx: AchievementContext): AchievementState[] {
  const sorted = [...summaries].sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId));
  return defs.map((def): AchievementState => {
    const found = units(def.rule, sorted.filter((s) => s.kind === def.track && s.isComplete), ctx);
    const n = found.length;
    const lastOn = found[n - 1]?.date;
    if (def.tiers?.length) {
      const reached = def.tiers.filter((t) => n >= t.at);
      const tierRounds: Partial<Record<Tier, Unit>> = {};
      for (const t of reached) tierRounds[t.tier] = found[t.at - 1];
      const first = tierRounds[def.tiers[0].tier];
      return {
        def,
        current: n,
        target: (def.tiers.find((t) => n < t.at) ?? def.tiers[def.tiers.length - 1]).at,
        earned: reached.length > 0,
        earnedOn: first?.date,
        earnedRoundId: first?.roundId,
        lastOn,
        tier: reached[reached.length - 1]?.tier,
        tierRounds,
        log: found.map((u) => u.roundId),
      };
    }
    const target = targetOf(def.rule);
    const done = found[target - 1];
    return {
      def,
      current: Math.min(n, target),
      target,
      earned: !!done,
      earnedOn: done?.date,
      earnedRoundId: done?.roundId,
      lastOn: done ? lastOn : undefined,
      ...(def.repeat ? { times: n, log: found.map((u) => u.roundId) } : {}),
    };
  });
}

/**
 * What a badge got from one round, if anything: a one-off it completed, the highest tier it reached on a tiered count,
 * or another "time" on a repeat badge. The count and times are as of that round, not today's.
 */
export function earnedBy(a: AchievementState, roundId: string): AchievementState | undefined {
  if (a.def.tiers) {
    const hit = a.def.tiers.filter((t) => a.tierRounds?.[t.tier]?.roundId === roundId).pop();
    return hit ? { ...a, tier: hit.tier, current: (a.log?.lastIndexOf(roundId) ?? -1) + 1 } : undefined;
  }
  if (a.def.repeat) {
    const at = a.log?.indexOf(roundId) ?? -1;
    return at < 0 ? undefined : { ...a, times: at + 1 };
  }
  return a.earnedRoundId === roundId ? a : undefined;
}

const TIER_NAME: Record<Tier, string> = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', diamond: 'Diamond' };
const n = (v: number) => v.toLocaleString('en-US');

/**
 * Words for a tiered counter badge: "Silver · 70 / 100" (heading for Gold at 100), "Diamond · 1,070 / 1,000"
 * (past the top tier the count keeps running), or "4 / 10 to Bronze" before the first tier.
 */
export function tierLine(a: AchievementState): string {
  const tiers = a.def.tiers ?? [];
  if (!tiers.length) return `${n(a.current)} / ${n(a.target)}`;
  const next = tiers.find((t) => a.current < t.at);
  if (!a.tier) return `${n(a.current)} / ${n(a.target)} to ${TIER_NAME[next!.tier]}`;
  return `${TIER_NAME[a.tier]} · ${n(a.current)} / ${n(a.target)}`;
}

export const tierName = (t: Tier) => TIER_NAME[t];
