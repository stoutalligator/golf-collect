/**
 * Performance analytics for the Stats dashboard. Pure functions over round summaries.
 * Every optional stat only uses holes where it was entered (undefined ≠ 0).
 */
import type { HoleResult, RoundSummary } from './stats';

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const ratio = (hit: number, of: number) => (of ? hit / of : null);

/** Completed rounds, oldest first. */
export const chronological = (summaries: RoundSummary[]) =>
  summaries.filter((s) => s.isComplete).sort((a, b) => a.date.localeCompare(b.date) || a.roundId.localeCompare(b.roundId));

/**
 * Which rounds the Stats dashboard covers: the last N rounds, a date window (this calendar year, the last 12
 * months), one past calendar year, or everything.
 */
export type StatsWindow = { kind: 'last'; n: number } | { kind: 'ytd' } | { kind: '12m' } | { kind: 'year'; year: number } | { kind: 'all' };

/** Completed rounds inside the window, oldest first. `today` is an ISO date (YYYY-MM-DD). */
export function roundsInWindow(summaries: RoundSummary[], w: StatsWindow, today: string): RoundSummary[] {
  const all = chronological(summaries);
  switch (w.kind) {
    case 'last': return all.slice(-w.n);
    case 'all': return all;
    case 'ytd': return all.filter((s) => s.date.slice(0, 4) === today.slice(0, 4) && s.date <= today);
    case '12m': {
      const from = `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`; // same day last year, exclusive
      return all.filter((s) => s.date > from && s.date <= today);
    }
    case 'year': return all.filter((s) => s.date.startsWith(`${w.year}-`));
  }
}

/** Past calendar years (newest first) that have at least one completed round, excluding the current year. */
export function pastYears(summaries: RoundSummary[], today: string): number[] {
  const current = Number(today.slice(0, 4));
  return [...new Set(chronological(summaries).map((s) => Number(s.date.slice(0, 4))))].filter((y) => y < current).sort((a, b) => b - a);
}

/** The most recent `n` completed rounds (all when n is undefined), oldest first. */
export function recentRounds(summaries: RoundSummary[], n?: number): RoundSummary[] {
  const all = chronological(summaries);
  return n === undefined ? all : all.slice(-n);
}

// ── Handicap (World Handicap System, simplified) ───────────────────────────

/** Score differential = (113 / slope) × (adjusted gross − course rating), to one decimal. */
export function scoreDifferential(strokes: number, rating: number, slope: number): number {
  return Math.round(((113 / slope) * (strokes - rating)) * 10) / 10;
}

/** How many of the lowest differentials count, and the adjustment, for 3..20 scores (WHS table). */
const WHS_TABLE: Record<number, [use: number, adjust: number]> = {
  3: [1, -2], 4: [1, -1], 5: [1, 0], 6: [2, -1], 7: [2, 0], 8: [2, 0],
  9: [3, 0], 10: [3, 0], 11: [3, 0], 12: [4, 0], 13: [4, 0], 14: [4, 0],
  15: [5, 0], 16: [5, 0], 17: [6, 0], 18: [6, 0], 19: [7, 0], 20: [8, 0],
};

/**
 * Handicap index from differentials (oldest first). Uses the most recent 20; needs at least 3.
 * Not an official index: no playing-conditions or exceptional-score adjustments, and gross (not net double bogey) scores.
 */
export function handicapIndex(differentials: number[]): number | null {
  const recent = differentials.slice(-20);
  const row = WHS_TABLE[recent.length];
  if (!row) return null;
  const [use, adjust] = row;
  const best = [...recent].sort((a, b) => a - b).slice(0, use);
  const index = best.reduce((a, b) => a + b, 0) / use + adjust;
  return Math.round(Math.min(54, index) * 10) / 10;
}

/**
 * What went into your index after the round at position `i` of the differentials (oldest first): the window of up to
 * 20 rounds ending there, how many of the lowest differentials count, and whether this round's differential is one of them.
 */
export function handicapWindow(differentials: number[], i: number): { start: number; size: number; use: number; counts: boolean } | null {
  const start = Math.max(0, i - 19);
  const window = differentials.slice(start, i + 1);
  const row = WHS_TABLE[window.length];
  if (!row || i < 0 || i >= differentials.length) return null;
  const [use] = row;
  // The lowest `use` values count; the earlier round wins a tie, as the sort keeps the order of equal values.
  const order = window.map((v, k) => ({ v, k })).sort((a, b) => a.v - b.v || a.k - b.k).slice(0, use);
  return { start, size: window.length, use, counts: order.some((o) => o.k === window.length - 1) };
}

export interface HandicapPoint {
  roundId: string;
  date: string;
  index: number;
}

/** Your index after each rated round (differentials oldest first), from the first round that gives one (WHS needs 3). */
export function handicapHistory(diffs: { roundId: string; date: string; value: number }[]): HandicapPoint[] {
  const out: HandicapPoint[] = [];
  for (let i = 0; i < diffs.length; i++) {
    const index = handicapIndex(diffs.slice(0, i + 1).map((d) => d.value));
    if (index !== null) out.push({ roundId: diffs[i].roundId, date: diffs[i].date, index });
  }
  return out;
}

export interface HandicapProjection {
  /** Rounds ahead. */
  rounds: number;
  /** Projected index, and a likely range around it. */
  index: number;
  low: number;
  high: number;
  /** Trend per round (negative = improving). */
  perRound: number;
}

/**
 * Where your index is heading (Premium): a straight-line trend through your last 12 index values, carried on from
 * today's index for `ahead` rounds, with a likely range from how much it moves around that trend. Needs 6 values.
 * A guide, not a prediction: the WHS index itself moves in steps as old rounds drop out.
 */
export function handicapProjection(history: number[], ahead = 5): HandicapProjection | null {
  const ys = history.slice(-12);
  const n = ys.length;
  if (n < 6) return null;
  const mx = (n - 1) / 2;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = ys.reduce((a, _, i) => a + (i - mx) ** 2, 0);
  const slope = ys.reduce((a, y, i) => a + (i - mx) * (y - my), 0) / sxx;
  const fit = (i: number) => my + slope * (i - mx);
  const sd = Math.sqrt(ys.reduce((a, y, i) => a + (y - fit(i)) ** 2, 0) / Math.max(1, n - 2));
  const clamp = (v: number) => Math.round(Math.min(54, Math.max(-10, v)) * 10) / 10;
  const index = ys[n - 1] + slope * ahead;
  const spread = Math.max(0.3, 1.5 * sd + Math.abs(slope) * ahead * 0.25);
  return { rounds: ahead, index: clamp(index), low: clamp(index - spread), high: clamp(index + spread), perRound: Math.round(slope * 100) / 100 };
}

// ── Dashboard ──────────────────────────────────────────────────────────────

export interface TrendPoint {
  roundId: string;
  date: string;
  strokes: number;
  toPar: number;
}

export interface ParTypeStat {
  par: 3 | 4 | 5;
  holes: number;
  /** Average strokes on holes of this par. */
  avgStrokes: number | null;
  /** Average strokes over par. */
  avgToPar: number | null;
  birdieRate: number | null;
}

export interface Analytics {
  rounds: number;
  full18: number;
  /** Full 18-hole rounds, oldest first. */
  trend: TrendPoint[];
  avgScore: number | null;
  avgToPar: number | null;
  best: TrendPoint | null;
  scoring: { eagles: number; birdies: number; pars: number; bogeys: number; doublesPlus: number; holes: number };
  /** Per-round averages of birdies-or-better and doubles-or-worse (per 18 holes). */
  birdiesPer18: number | null;
  doublesPer18: number | null;
  parTypes: ParTypeStat[];
  driving: { entered: number; hit: number; left: number; right: number; short: number; long: number; pct: number | null };
  /** GIR (from the green result, an override or putts), plus where greens were missed when that was entered. */
  approach: { entered: number; hit: number; pct: number | null; misses: { entered: number; recorded: number; left: number; right: number; short: number; long: number } };
  putting: {
    entered: number;
    perRound: number | null;
    perHole: number | null;
    /** Putts per green hit in regulation. */
    perGir: number | null;
    onePuttPct: number | null;
    threePuttsPer18: number | null;
  };
  /** Par or better after missing the green in regulation. */
  scrambling: { chances: number; saves: number; pct: number | null };
  penaltiesPer18: number | null;
  /** Average strokes over par on each nine (full nines only). */
  frontNine: number | null;
  backNine: number | null;
}

const per18 = (count: number, holes: number) => (holes ? (count / holes) * 18 : null);

export function analytics(summaries: RoundSummary[]): Analytics {
  const rounds = chronological(summaries);
  const full = rounds.filter((s) => s.isFull18);
  const holes: HoleResult[] = rounds.flatMap((s) => s.results);
  const trend = full.map((s) => ({ roundId: s.roundId, date: s.date, strokes: s.strokes, toPar: s.toPar }));
  const best = trend.reduce<TrendPoint | null>((b, t) => (!b || t.strokes < b.strokes ? t : b), null);

  const count = (test: (h: HoleResult) => boolean) => holes.filter(test).length;
  const scoring = {
    eagles: count((h) => h.toPar <= -2),
    birdies: count((h) => h.toPar === -1),
    pars: count((h) => h.toPar === 0),
    bogeys: count((h) => h.toPar === 1),
    doublesPlus: count((h) => h.toPar >= 2),
    holes: holes.length,
  };

  const parTypes = ([3, 4, 5] as const).map((par): ParTypeStat => {
    const hs = holes.filter((h) => h.hole.par === par);
    return {
      par,
      holes: hs.length,
      avgStrokes: avg(hs.map((h) => h.score.strokes)),
      avgToPar: avg(hs.map((h) => h.toPar)),
      birdieRate: ratio(hs.filter((h) => h.toPar <= -1).length, hs.length),
    };
  });

  const tee = holes.filter((h) => h.hole.par > 3 && h.score.fairway !== undefined);
  const fw = (v: string) => tee.filter((h) => h.score.fairway === v).length;
  const girHoles = holes.filter((h) => h.gir !== undefined);
  const greenMisses = holes.filter((h) => h.score.green !== undefined && h.score.green !== 'hit');
  const gm = (v: string) => greenMisses.filter((h) => h.score.green === v).length;
  const putts = holes.filter((h) => h.score.putts !== undefined);
  const puttsOnGir = putts.filter((h) => h.gir === true);
  const missed = holes.filter((h) => h.gir === false);
  const pens = holes.filter((h) => h.score.penalties !== undefined);

  const nine = (pick: (s: RoundSummary) => { strokes: number; par: number } | null) =>
    avg(rounds.map(pick).filter((n): n is { strokes: number; par: number } => n !== null).map((n) => n.strokes - n.par));

  return {
    rounds: rounds.length,
    full18: full.length,
    trend,
    avgScore: avg(full.map((s) => s.strokes)),
    avgToPar: avg(full.map((s) => s.toPar)),
    best,
    scoring,
    birdiesPer18: per18(scoring.birdies + scoring.eagles, scoring.holes),
    doublesPer18: per18(scoring.doublesPlus, scoring.holes),
    parTypes,
    driving: { entered: tee.length, hit: fw('hit'), left: fw('left'), right: fw('right'), short: fw('short'), long: fw('long'), pct: ratio(fw('hit'), tee.length) },
    approach: {
      entered: girHoles.length, hit: girHoles.filter((h) => h.gir).length, pct: ratio(girHoles.filter((h) => h.gir).length, girHoles.length),
      misses: { entered: greenMisses.length, recorded: holes.filter((h) => h.score.green !== undefined).length, left: gm('left'), right: gm('right'), short: gm('short'), long: gm('long') },
    },
    putting: {
      entered: putts.length,
      perRound: putts.length ? (putts.reduce((a, h) => a + h.score.putts!, 0) / putts.length) * 18 : null,
      perHole: avg(putts.map((h) => h.score.putts!)),
      perGir: avg(puttsOnGir.map((h) => h.score.putts!)),
      onePuttPct: ratio(putts.filter((h) => h.score.putts! <= 1).length, putts.length),
      threePuttsPer18: per18(putts.filter((h) => h.score.putts! >= 3).length, putts.length),
    },
    scrambling: { chances: missed.length, saves: missed.filter((h) => h.toPar <= 0).length, pct: ratio(missed.filter((h) => h.toPar <= 0).length, missed.length) },
    penaltiesPer18: pens.length ? per18(pens.reduce((a, h) => a + h.score.penalties!, 0), pens.length) : null,
    frontNine: nine((s) => s.front),
    backNine: nine((s) => s.back),
  };
}

/** Change between the older and newer half of a series (negative = lower/better scores). */
export function trendDelta(values: number[]): number | null {
  if (values.length < 4) return null;
  const half = Math.floor(values.length / 2);
  const a = avg(values.slice(0, half))!;
  const b = avg(values.slice(-half))!;
  return b - a;
}

// ── Stats range (shared by Stats, Home and profiles) ───────────────────────

/** A Stats range: last N rounds, this year, last 12 months, one past year (`y2025`), or everything. */
export type StatsRange = 'last10' | 'last20' | 'ytd' | '12m' | 'all' | `y${number}`;

export const DEFAULT_STATS_RANGE: StatsRange = 'all';

/** Ranges free players can use (docs/plan/premium.md); every other range is Premium. */
export const FREE_STATS_RANGES: readonly StatsRange[] = ['all'];

export const isFreeStatsRange = (r: StatsRange): boolean => FREE_STATS_RANGES.includes(r);

/** The range actually shown: a free player's saved Premium range falls back to All time (and returns if they upgrade). */
export const allowedStatsRange = (r: StatsRange, premium: boolean): StatsRange => (premium || isFreeStatsRange(r) ? r : DEFAULT_STATS_RANGE);

export const isStatsRange = (v: unknown): v is StatsRange =>
  typeof v === 'string' && (['last10', 'last20', 'ytd', '12m', 'all'].includes(v) || /^y\d{4}$/.test(v));

export const rangeWindow = (r: StatsRange): StatsWindow =>
  r === 'last10' ? { kind: 'last', n: 10 } : r === 'last20' ? { kind: 'last', n: 20 } : r === 'ytd' ? { kind: 'ytd' }
    : r === '12m' ? { kind: '12m' } : r === 'all' ? { kind: 'all' } : { kind: 'year', year: Number(r.slice(1)) };

export const rangeLabel = (r: StatsRange): string =>
  r === 'last10' ? 'Last 10' : r === 'last20' ? 'Last 20' : r === 'ytd' ? 'This year' : r === '12m' ? 'Last 12 months' : r === 'all' ? 'All time' : r.slice(1);

/** Average 18-hole score over a Stats range: the one "average score" shown everywhere (Stats, Home, profiles). */
export function rangeAverage(summaries: RoundSummary[], r: StatsRange, today: string): number | null {
  return analytics(roundsInWindow(summaries, rangeWindow(r), today)).avgScore;
}
