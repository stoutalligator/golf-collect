import { courseCollection, type CollectibleDef, type TierDef } from './collection';
import { totalEclecticImprovements } from './eclectic';
import type { HoleResult, RoundSummary } from './stats';
import type { Course, RoundKind, SimCourse, Tier } from './types';

export type AchievementCategory = 'career' | 'game' | 'courses' | 'collection' | 'sim' | 'secret';

/** Something that happens on a single hole (counted across your career). */
export type HoleFeat = 'ace' | 'eagle' | 'albatross' | 'snowman' | 'fourPutt' | 'sandSave';
/** Something a whole round does (earned by the first round that does it). */
export type RoundFeat = 'birdieStreak2' | 'birdieStreak3' | 'bogeyFree' | 'underPar' | 'putts25' | 'allFairways' | 'comeback'
  | 'scrambler' | 'zeroThreePutts' | 'onePutt10' | 'bounceBack';

export type AchievementRule =
  | { type: 'roundUnder'; score: number } // full 18, strokes < score
  | { type: 'careerBirdies'; count: number } // birdie or better
  | { type: 'careerRounds'; count: number }
  | { type: 'uniqueCourses'; count: number }
  | { type: 'statesPlayed'; count: number }
  | { type: 'taggedCourses'; tag: string; count: number }
  | { type: 'completeCollections'; count: number }
  | { type: 'collectiblesEarned'; count: number }
  | { type: 'holeFeat'; feat: HoleFeat; count: number }
  | { type: 'roundFeat'; feat: RoundFeat }
  | { type: 'roundsAtOneCourse'; count: number } // most rounds at any single course
  | { type: 'roundsWith'; players: number; count: number } // rounds with at least this many players on the card
  | { type: 'roundTotal'; stat: 'sandShots'; atLeast: number } // one round with at least this many (entered) of a stat
  | { type: 'groupSwing'; swing: 'choke' | 'diamonds' } // a group of four, front-nine leader vs. final standings
  | { type: 'holeCount'; result: 'par' | 'birdie' | 'eagle' } // career count of holes at exactly par / one under / two or more under
  | { type: 'seasons'; count: number } // distinct seasons played in (Dec–Feb winter, Mar–May spring, …)
  | { type: 'fullRoundsInADay'; count: number }
  | { type: 'sameScoreBackToBack' } // two full rounds in a row with the same score
  | { type: 'eclecticImprovements'; count: number } // hole bests beaten on your eclectic cards, all courses
  | { type: 'aceWitness' } // someone else in your group made a hole in one
  | { type: 'sideMatch'; feat: 'carry' | 'clutch' } // best ball: your ball counted on 12+ holes / won the match on the 18th
  | { type: 'eventFeat'; feat: 'champion' | 'commissioner' }; // won a tournament / ran a league to the end of its season

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  category: AchievementCategory;
  /** Which rounds the rule sees: real-course rounds or sim rounds — never both. */
  track: RoundKind;
  rule: AchievementRule;
  /** Hidden until earned: no name, description or progress on the badge wall. */
  secret?: boolean;
  /**
   * Premium badge (docs/plan/premium.md), shown in its usual section. Everyone earns it, but free players only see a
   * locked Premium tile, so upgrading reveals any they already have.
   */
  premium?: boolean;
  /**
   * Tiered counter badge (with a `holeCount` rule): one badge that levels up Bronze → Silver → Gold → Diamond at
   * these counts. Earned at the first tier; the count keeps running past the last one.
   */
  tiers?: { tier: Tier; at: number }[];
}

export interface AchievementState {
  def: AchievementDef;
  current: number;
  target: number;
  earned: boolean;
  earnedOn?: string;
  /** The round that completed it. */
  earnedRoundId?: string;
  /** Tiered badges: the tier reached so far (none below the first). `current` is the full running count. */
  tier?: Tier;
  /** Tiered badges: the round (and date) that reached each tier. */
  tierRounds?: Partial<Record<Tier, { roundId: string; date: string }>>;
  /** A Premium badge and the player doesn't have Premium: shown as a locked tile, never as earned. */
  locked?: boolean;
  /** Locked, but already earned: upgrading reveals it. */
  earnedSilently?: boolean;
}

/** Premium badges for a player without Premium: kept, but locked and not shown as earned (upgrading reveals them). */
export const lockPremiumBadges = (states: AchievementState[], premium: boolean): AchievementState[] =>
  premium ? states : states.map((a) => (a.def.premium
    ? { ...a, earned: false, earnedOn: undefined, earnedRoundId: undefined, current: 0, locked: true, earnedSilently: a.earned }
    : a));

export interface AchievementContext {
  courses: Course[];
  simCourses: SimCourse[];
  tiers: TierDef[];
  /** Resolved collectible set per course. */
  setFor: (courseId: string) => CollectibleDef[];
  /** Every completed round in the same group as this one (each player's own round, this one included). */
  groupOf?: (roundId: string) => RoundSummary[];
  /** The player has Premium: Premium collectibles count, and Premium badges are shown (free players earn them silently). */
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
  sandSave: (h) => (h.score.sandShots ?? 0) >= 1 && h.toPar <= 0,
};

/** Longest run of consecutive birdie-or-better holes, in play order. */
const birdieRun = (s: RoundSummary) => {
  let best = 0;
  let run = 0;
  for (const h of s.results) {
    run = h.toPar <= -1 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

const ROUND_FEATS: Record<RoundFeat, (s: RoundSummary) => boolean> = {
  birdieStreak2: (s) => birdieRun(s) >= 2,
  birdieStreak3: (s) => birdieRun(s) >= 3,
  bogeyFree: (s) => s.isFull18 && s.results.every((h) => h.toPar <= 0),
  underPar: (s) => s.isFull18 && s.toPar < 0,
  // Only rounds where every hole has putts entered (an unentered stat is never 0).
  putts25: (s) => s.isFull18 && s.putts.entered === s.holesPlayed && s.putts.total <= 25,
  allFairways: (s) => {
    const tees = s.results.filter((h) => h.hole.par > 3);
    return s.isFull18 && tees.length > 0 && tees.every((h) => h.score.fairway === 'hit');
  },
  // Back nine at least 6 strokes better (relative to par) than the front.
  comeback: (s) => !!s.front && !!s.back && (s.front.strokes - s.front.par) - (s.back.strokes - s.back.par) >= 6,
  // Par or better on 5 holes where the green was missed (GIR entered as a miss).
  scrambler: (s) => s.results.filter((h) => h.gir === false && h.toPar <= 0).length >= 5,
  // A full round, putts entered on every hole, none of them three or more.
  zeroThreePutts: (s) => s.isFull18 && s.putts.entered === s.holesPlayed && s.results.every((h) => (h.score.putts ?? 0) <= 2),
  onePutt10: (s) => s.results.filter((h) => h.score.putts === 1).length >= 10,
  // A birdie (or better) on the hole right after a double bogey (or worse), in play order.
  bounceBack: (s) => s.results.some((h, i) => i > 0 && s.results[i - 1].toPar >= 2 && h.toPar <= -1),
};

/** Holes in one round at exactly par, exactly one under, or two or more under (aces on a par 3 included). */
const holeCount = (s: RoundSummary, result: 'par' | 'birdie' | 'eagle') =>
  s.results.filter((h) => (result === 'par' ? h.toPar === 0 : result === 'birdie' ? h.toPar === -1 : h.toPar <= -2)).length;

const seasonOf = (date: string) => {
  const m = Number(date.slice(5, 7));
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'fall';
};

const maxCount = (keys: string[]) => {
  const n = new Map<string, number>();
  for (const k of keys) n.set(k, (n.get(k) ?? 0) + 1);
  return Math.max(0, ...n.values());
};

function progress(rule: AchievementRule, rounds: RoundSummary[], ctx: AchievementContext): { current: number; target: number } {
  const complete = rounds.filter((s) => s.isComplete);
  const uniqueIds = [...new Set(complete.map((s) => s.courseId))];
  const courseById = new Map(ctx.courses.map((c) => [c.id, c]));
  switch (rule.type) {
    case 'roundUnder':
      return { current: complete.some((s) => s.isFull18 && s.strokes < rule.score) ? 1 : 0, target: 1 };
    case 'careerBirdies':
      return { current: complete.reduce((a, s) => a + s.birdies + s.eagles, 0), target: rule.count };
    case 'careerRounds':
      return { current: complete.length, target: rule.count };
    case 'uniqueCourses':
      return { current: uniqueIds.length, target: rule.count };
    case 'statesPlayed': {
      const states = new Set(uniqueIds.map((id) => courseById.get(id)?.state).filter(Boolean));
      return { current: states.size, target: rule.count };
    }
    case 'taggedCourses':
      return { current: uniqueIds.filter((id) => courseById.get(id)?.tags?.includes(rule.tag)).length, target: rule.count };
    case 'holeFeat':
      return { current: complete.reduce((n, s) => n + s.results.filter(HOLE_FEATS[rule.feat]).length, 0), target: rule.count };
    case 'roundFeat':
      return { current: complete.some(ROUND_FEATS[rule.feat]) ? 1 : 0, target: 1 };
    case 'holeCount':
      return { current: complete.reduce((n, s) => n + holeCount(s, rule.result), 0), target: 1 };
    case 'roundsAtOneCourse':
      return { current: maxCount(complete.map((s) => s.courseId)), target: rule.count };
    case 'roundsWith':
      return { current: complete.filter((s) => s.players >= rule.players).length, target: rule.count };
    case 'roundTotal':
      return { current: complete.some((s) => s.results.reduce((n, h) => n + (h.score.sandShots ?? 0), 0) >= rule.atLeast) ? 1 : 0, target: 1 };
    case 'groupSwing':
      return { current: complete.some((s) => !!ctx.groupOf && groupSwing(s, ctx.groupOf(s.roundId), rule.swing)) ? 1 : 0, target: 1 };
    case 'seasons':
      return { current: new Set(complete.map((s) => seasonOf(s.date))).size, target: rule.count };
    case 'fullRoundsInADay':
      return { current: maxCount(complete.filter((s) => s.isFull18).map((s) => s.date)), target: rule.count };
    case 'sameScoreBackToBack': {
      const full = complete.filter((s) => s.isFull18);
      return { current: full.some((s, i) => i > 0 && full[i - 1].strokes === s.strokes) ? 1 : 0, target: 1 };
    }
    case 'eclecticImprovements':
      return { current: totalEclecticImprovements(ctx.courses, complete), target: rule.count };
    case 'aceWitness':
      return {
        current: complete.some((s) => (ctx.groupOf?.(s.roundId) ?? []).some((o) => o.roundId !== s.roundId && o.results.some((h) => h.score.strokes === 1))) ? 1 : 0,
        target: 1,
      };
    case 'sideMatch':
      return {
        current: complete.some((s) => {
          const f = ctx.sideFeat?.(s.roundId);
          return !!f && (rule.feat === 'carry' ? f.counted >= 12 : f.clutch);
        }) ? 1 : 0,
        target: 1,
      };
    case 'eventFeat': {
      const ids = new Set(ctx.eventFeats?.[rule.feat] ?? []);
      return { current: complete.some((s) => ids.has(s.roundId)) ? 1 : 0, target: 1 };
    }
    case 'completeCollections':
    case 'collectiblesEarned': {
      const cols = ctx.courses.map((c) => courseCollection(c, rounds, ctx.tiers, ctx.setFor(c.id), ctx.premium ?? true));
      const current = rule.type === 'completeCollections'
        ? cols.filter((c) => c.complete).length
        : cols.reduce((a, c) => a + c.earnedCount, 0);
      return { current, target: rule.count };
    }
  }
}

/**
 * Evaluates every achievement. Earned date = date of the round that first
 * pushed progress to the target (rounds are replayed chronologically).
 */
export function evaluateAchievements(defs: AchievementDef[], summaries: RoundSummary[], ctx: AchievementContext): AchievementState[] {
  const sorted = [...summaries].sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId));
  return defs.map((def) => {
    const rounds = sorted.filter((s) => s.kind === def.track);
    if (def.tiers?.length && def.rule.type === 'holeCount') {
      // Running count, round by round; note the round that crosses each tier.
      const result = def.rule.result;
      let count = 0;
      const tierRounds: Partial<Record<Tier, { roundId: string; date: string }>> = {};
      for (const s of rounds.filter((r) => r.isComplete)) {
        count += holeCount(s, result);
        for (const t of def.tiers) if (count >= t.at && !tierRounds[t.tier]) tierRounds[t.tier] = { roundId: s.roundId, date: s.date };
      }
      const reached = def.tiers.filter((t) => count >= t.at);
      const next = def.tiers.find((t) => count < t.at);
      const first = tierRounds[def.tiers[0].tier];
      return {
        def,
        current: count,
        target: (next ?? def.tiers[def.tiers.length - 1]).at,
        earned: reached.length > 0,
        earnedOn: first?.date,
        earnedRoundId: first?.roundId,
        tier: reached[reached.length - 1]?.tier,
        tierRounds,
      };
    }
    const final = progress(def.rule, rounds, ctx);
    const earned = final.current >= final.target;
    let earnedOn: string | undefined;
    let earnedRoundId: string | undefined;
    if (earned) {
      for (let i = 0; i < rounds.length; i++) {
        const p = progress(def.rule, rounds.slice(0, i + 1), ctx);
        if (p.current >= p.target) { earnedOn = rounds[i].date; earnedRoundId = rounds[i].roundId; break; }
      }
    }
    return { def, current: Math.min(final.current, final.target), target: final.target, earned, earnedOn, earnedRoundId };
  });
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
