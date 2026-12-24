/**
 * How a collectible was earned (pure): the rounds, and the hole where there is one, that the detail screen shows.
 * Pass your own rounds at this course, completed and on the course (`eclecticRounds`).
 */
import { meetsTier, type CollectibleRule, type TierDef } from './collection';
import type { HoleResult, RoundSummary } from './stats';
import type { Course, Tier } from './types';

export interface MomentHole {
  number: number;
  par: number;
  strokes: number;
}

export interface Moment {
  roundId: string;
  date: string;
  /** The round's total. */
  total: number;
  hole?: MomentHole;
}

const asHole = (r: HoleResult): MomentHole => ({ number: r.hole.number, par: r.hole.par, strokes: r.score.strokes });

/** The hole furthest under par (the earliest played, on a tie). */
const bestOf = (results: HoleResult[]): MomentHole | undefined => {
  let best: HoleResult | undefined;
  for (const r of results) if (!best || r.toPar < best.toPar) best = r;
  return best && asHole(best);
};

const moment = (s: RoundSummary, hole: MomentHole | undefined): Moment => ({ roundId: s.roundId, date: s.date, total: s.strokes, hole });

/** Every time a piece was earned, oldest first. Round-count pieces list the visits that made them. */
export function itemMoments(course: Pick<Course, 'holes'>, rounds: RoundSummary[], rule: CollectibleRule, tiers: TierDef[]): Moment[] {
  const hardest = course.holes.find((h) => h.handicap === 1)?.number;
  const byHole = (test: (r: HoleResult) => boolean) =>
    rounds.flatMap((s) => {
      const hole = bestOf(s.results.filter(test));
      return hole ? [moment(s, hole)] : [];
    });
  const byRound = (list: RoundSummary[]) => list.map((s) => moment(s, bestOf(s.results)));
  switch (rule.type) {
    case 'roundsAtCourse':
      return byRound(rounds.slice(0, rule.count));
    case 'birdieAtCourse':
      return byHole((r) => r.toPar <= -1);
    case 'birdieOnHole':
      return byHole((r) => r.hole.number === rule.hole && r.toPar <= -1);
    case 'birdieOnParFive':
      return byHole((r) => r.hole.par === 5 && r.toPar <= -1);
    case 'parOrBetterOnHole':
      return byHole((r) => r.hole.number === rule.hole && r.toPar <= 0);
    case 'parOrBetterOnHardestHole':
      return byHole((r) => r.hole.number === hardest && r.toPar <= 0);
    case 'scoreBelowAtCourse':
      return byRound(rounds.filter((s) => s.isFull18 && s.strokes < rule.score));
    case 'tierAtCourse': {
      const def = tiers.find((t) => t.tier === rule.tier);
      return def ? byRound(rounds.filter((s) => meetsTier(def.rule, s))) : [];
    }
  }
}

/** The first round that reached each tier. One great round can be the first for several. */
export function tierMoments(rounds: RoundSummary[], tiers: TierDef[]): Partial<Record<Tier, Moment>> {
  const out: Partial<Record<Tier, Moment>> = {};
  for (const def of tiers) {
    const s = rounds.find((r) => meetsTier(def.rule, r));
    if (s) out[def.tier] = moment(s, bestOf(s.results));
  }
  return out;
}
