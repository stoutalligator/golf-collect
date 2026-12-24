import type { RoundSummary } from './stats';
import type { CollectibleCategory, CollectibleItem, Course, Tier } from './types';

// ── Tiers ─────────────────────────────────────────────────────────────────

export type TierRule =
  | { type: 'scoreBelow'; score: number } // "break N": full 18, strokes < N
  | { type: 'toParAtMost'; value: number }; // e.g. 0 = even par or better

export interface TierDef {
  tier: Tier;
  name: string;
  /** Short rule label, e.g. "Break 90". */
  label: string;
  rule: TierRule;
}

export interface EarnedTier {
  tier: Tier;
  earnedOn: string;
  roundId: string;
}

const TIER_ORDER: Tier[] = ['bronze', 'silver', 'gold', 'diamond'];
export const tierRank = (t: Tier) => TIER_ORDER.indexOf(t);

export function meetsTier(rule: TierRule, s: RoundSummary): boolean {
  if (!s.isFull18) return false;
  return rule.type === 'scoreBelow' ? s.strokes < rule.score : s.toPar <= rule.value;
}

const byDate = (a: RoundSummary, b: RoundSummary) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId);

/** Highest tier reached across rounds, dated by the first round that reached it. Null = no tier yet. */
export function courseTier(summaries: RoundSummary[], tiers: TierDef[]): EarnedTier | null {
  let best: EarnedTier | null = null;
  for (const s of [...summaries].sort(byDate)) {
    for (const def of tiers) {
      if (meetsTier(def.rule, s) && (!best || tierRank(def.tier) > tierRank(best.tier))) {
        best = { tier: def.tier, earnedOn: s.date, roundId: s.roundId };
      }
    }
  }
  return best;
}

// ── Collectibles (per-course sets) ─────────────────────────────────────────

export type CollectibleRule =
  | { type: 'roundsAtCourse'; count: number }
  | { type: 'birdieAtCourse' }
  | { type: 'birdieOnHole'; hole: number }
  | { type: 'birdieOnParFive' }
  | { type: 'parOrBetterOnHole'; hole: number }
  | { type: 'parOrBetterOnHardestHole' }
  | { type: 'scoreBelowAtCourse'; score: number }
  | { type: 'tierAtCourse'; tier: Tier };

export interface CollectibleDef {
  /** Unique within a course; also the art file name (collectibles/<course>/<id>.png). */
  id: string;
  /** Art shape + collection category. */
  kind: CollectibleItem;
  name: string;
  howToEarn: string;
  rule: CollectibleRule;
  /** Premium only (docs/plan/premium.md): free players see it locked and can't earn it. */
  premium?: boolean;
}

export interface CourseSetConfig {
  remove?: string[];
  override?: Record<string, Partial<Omit<CollectibleDef, 'id'>>>;
  add?: CollectibleDef[];
}

export interface CollectiblesConfig {
  default: CollectibleDef[];
  courses: Record<string, CourseSetConfig>;
}

/** What the set needs to know about a course. Without holes it keeps every item. */
export interface CourseLike {
  id: string;
  holes?: { par: number }[];
}

/** FNV-1a hash of a course id. The same number in the app and in scripts/art/art.mjs, so a course's pick never moves. */
export function courseHash(id: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export const KIND_CATEGORY: Record<CollectibleItem, CollectibleCategory> = {
  'ball-marker': 'markers',
  'pitch-marker': 'markers',
  'bag-tag': 'bag-tags',
  patch: 'patches',
  pin: 'pins',
  'framed-scorecard': 'frames',
};

/**
 * The resolved collectible set for one course: the default set (less anything needing a par 5 where there isn't one),
 * then the course's remove → override → add.
 */
export function collectiblesFor(course: CourseLike, config: CollectiblesConfig): CollectibleDef[] {
  const custom = config.courses[course.id];
  const hasParFive = !course.holes?.length || course.holes.some((h) => h.par === 5);
  let set = config.default.filter((d) => hasParFive || d.rule.type !== 'birdieOnParFive').map((d) => ({ ...d }));
  if (!custom) return set;
  if (custom.remove) set = set.filter((d) => !custom.remove!.includes(d.id));
  if (custom.override) {
    set = set.map((d) => (custom.override![d.id] ? { ...d, ...custom.override![d.id], id: d.id } as CollectibleDef : d));
  }
  if (custom.add) set = [...set, ...custom.add.filter((a) => !set.some((d) => d.id === a.id))];
  return set;
}

/** The hole a piece is about, when its rule names one: its drawing shows that hole. */
export const ruleHole = (def: Pick<CollectibleDef, 'rule'> | undefined): number | undefined =>
  def && (def.rule.type === 'birdieOnHole' || def.rule.type === 'parOrBetterOnHole') ? def.rule.hole : undefined;

export interface ItemState {
  def: CollectibleDef;
  earned: boolean;
  earnedOn?: string;
  roundId?: string;
  progress?: { current: number; target: number };
  /** How many rounds here earned it (a birdie on the hole in 10 rounds = 10). 1 for milestones that are earned once. Newest first date in `lastEarnedOn`. */
  times?: number;
  lastEarnedOn?: string;
  /** A Premium item and this player doesn't have Premium: shown locked, never earned. */
  locked?: boolean;
}

export interface CourseCollection {
  courseId: string;
  played: boolean;
  /** Completed course rounds here (the chances for a per-round collectible). */
  rounds: number;
  tier: EarnedTier | null;
  items: ItemState[];
  earnedCount: number;
  complete: boolean;
}

/**
 * Collection state for one real course. Only completed `course` rounds count —
 * sim rounds never earn real-course collectibles.
 */
export function courseCollection(course: Course, summaries: RoundSummary[], tiers: TierDef[], defs: CollectibleDef[], premium = true,
  /** For a player whose Premium ended: the rounds they had by then. Premium pieces earned in them stay. */
  kept: RoundSummary[] = [],
): CourseCollection {
  const rounds = summaries
    .filter((s) => s.kind === 'course' && s.courseId === course.id && s.isComplete)
    .sort(byDate);
  const hardest = course.holes.find((h) => h.handicap === 1)?.number;
  const onHole = (s: RoundSummary, hole: number | undefined, test: (toPar: number) => boolean) =>
    s.results.some((r) => r.hole.number === hole && test(r.toPar));

  const items = defs.map((def): ItemState => {
    if (def.premium && !premium) {
      const had = courseCollection(course, kept, tiers, [def]).items[0];
      return had.earned ? had : { def, earned: false, locked: true };
    }
    const rule = def.rule;
    // `each` is the per-round version of `test` (they differ only for tiers, which build up over rounds): every round
    // that meets it is another time earned, so a repeatable achievement can be earned many times over.
    const firstMatch = (test: (s: RoundSummary, i: number) => boolean, each?: (s: RoundSummary) => boolean): ItemState => {
      const i = rounds.findIndex(test);
      if (i < 0) return { def, earned: false };
      const hits = rounds.filter((r, k) => (each ? each(r) : test(r, k)));
      const times = Math.max(1, hits.length);
      return { def, earned: true, earnedOn: rounds[i].date, roundId: rounds[i].roundId, times, lastEarnedOn: (hits[hits.length - 1] ?? rounds[i]).date };
    };
    switch (rule.type) {
      case 'roundsAtCourse': {
        const target = rule.count;
        const progress = { current: Math.min(rounds.length, target), target };
        if (rounds.length >= target) {
          const r = rounds[target - 1];
          return { def, earned: true, earnedOn: r.date, roundId: r.roundId, progress, times: 1, lastEarnedOn: r.date };
        }
        return { def, earned: false, progress };
      }
      case 'birdieAtCourse':
        return firstMatch((s) => s.birdies + s.eagles > 0);
      case 'birdieOnHole':
        return firstMatch((s) => onHole(s, rule.hole, (t) => t <= -1));
      case 'birdieOnParFive':
        return firstMatch((s) => s.results.some((r) => r.hole.par === 5 && r.toPar <= -1));
      case 'parOrBetterOnHole':
        return firstMatch((s) => onHole(s, rule.hole, (t) => t <= 0));
      case 'parOrBetterOnHardestHole':
        return firstMatch((s) => onHole(s, hardest, (t) => t <= 0));
      case 'scoreBelowAtCourse':
        return firstMatch((s) => s.isFull18 && s.strokes < rule.score);
      case 'tierAtCourse':
        return firstMatch((_, i) => {
          const t = courseTier(rounds.slice(0, i + 1), tiers);
          return !!t && tierRank(t.tier) >= tierRank(rule.tier);
        }, (s) => {
          const t = courseTier([s], tiers);
          return !!t && tierRank(t.tier) >= tierRank(rule.tier);
        });
    }
  });

  const earnedCount = items.filter((s) => s.earned).length;
  // A full set is everything this player can earn: Premium items don't count against free players.
  const available = items.filter((s) => !s.locked).length;
  return {
    courseId: course.id,
    played: rounds.length > 0,
    rounds: rounds.length,
    tier: courseTier(rounds, tiers),
    items,
    earnedCount,
    complete: available > 0 && earnedCount === available,
  };
}
