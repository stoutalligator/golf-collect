/**
 * Side match: a 2v2 best-ball game layered on a group's normal rounds (pure). Nobody enters anything extra: each
 * team's score on a hole is its partners' best (gross, or net of handicap strokes), and the match is played as match
 * play (holes won) or stroke play (team totals). Individual rounds, stats and handicaps are untouched.
 */
export type SideFormat = 'match' | 'stroke';
export type SideBasis = 'gross' | 'net';

/** Net side matches use 85% of each player's course handicap (the usual four-ball allowance). */
export const SIDE_MATCH_ALLOWANCE = 85;

export interface SideMatch {
  /** The group's key (`roundGroupKey`): one side match per group. */
  groupKey: string;
  format: SideFormat;
  basis: SideBasis;
  /** Two teams of two player ids. */
  teams: [[string, string], [string, string]];
  createdBy?: string;
}

/** One player's card for the side match: strokes per hole index (null = not entered) and handicap strokes received. */
export interface SideCard {
  playerId: string;
  scores: (number | null)[];
  /** Strokes received per hole index (net only; omitted or zeros for gross). */
  strokes?: number[];
}

export interface SideHole {
  /** Each team's best (net or gross) score on the hole, or null when nobody on the team has entered one. */
  best: [number | null, number | null];
  /** Players whose score is the team's best (both on a tie). */
  counting: [string[], string[]];
  /** 0 / 1 = that team won the hole, 'halved', or null = not decided yet. */
  winner: 0 | 1 | 'halved' | null;
}

export interface SideResult {
  format: SideFormat;
  holes: SideHole[];
  /** Holes that count so far (both teams scored; or, once final, at least one did). */
  thru: number;
  /** Holes left to play. */
  left: number;
  /** Match play: holes up for team 0 (negative = team 1 up). */
  up: number;
  /** Match play: won before the last hole (up by more than holes left). */
  decided: boolean;
  /** Stroke play: each team's total over the counted holes, and to par over them. */
  totals: [number, number];
  toPar: [number, number];
  /** Every card is finished. */
  final: boolean;
  /** Stroke play, final: a hole where a team has no score at all, so the result can't be settled. */
  incomplete: boolean;
}

/**
 * Best ball for a 2v2 side match. `pars` per hole index. Mid-round, a hole counts once both teams have a score on it
 * (players on different phones enter at different times). Once `final`, a hole only one team scored goes to that team
 * in match play; in stroke play it leaves the result incomplete.
 */
export function sideMatchResult(sm: Pick<SideMatch, 'format' | 'basis' | 'teams'>, cards: SideCard[], pars: number[], final = false): SideResult {
  const byId = new Map(cards.map((c) => [c.playerId, c]));
  const holes: SideHole[] = [];
  let up = 0;
  let thru = 0;
  let incomplete = false;
  const totals: [number, number] = [0, 0];
  const parSum: [number, number] = [0, 0];

  for (let i = 0; i < pars.length; i++) {
    const team = (t: 0 | 1) => {
      let best: number | null = null;
      let counting: string[] = [];
      for (const pid of sm.teams[t]) {
        const c = byId.get(pid);
        const s = c?.scores[i];
        if (s == null) continue;
        const v = sm.basis === 'net' ? s - (c?.strokes?.[i] ?? 0) : s;
        if (best === null || v < best) { best = v; counting = [pid]; }
        else if (v === best) counting.push(pid);
      }
      return { best, counting };
    };
    const a = team(0);
    const b = team(1);
    let winner: SideHole['winner'] = null;
    if (a.best !== null && b.best !== null) {
      winner = a.best < b.best ? 0 : b.best < a.best ? 1 : 'halved';
    } else if (final && (a.best !== null || b.best !== null)) {
      if (sm.format === 'match') winner = a.best !== null ? 0 : 1;
      else incomplete = true;
    }
    if (winner !== null) {
      thru++;
      if (winner === 0) up++;
      else if (winner === 1) up--;
      if (sm.format === 'stroke' && a.best !== null && b.best !== null) {
        totals[0] += a.best;
        totals[1] += b.best;
        parSum[0] += pars[i];
        parSum[1] += pars[i];
      }
    }
    holes.push({ best: [a.best, b.best], counting: [a.counting, b.counting], winner });
  }
  const left = pars.length - thru;
  return {
    format: sm.format,
    holes,
    thru,
    left,
    up,
    decided: sm.format === 'match' && Math.abs(up) > left,
    totals,
    toPar: [totals[0] - parSum[0], totals[1] - parSum[1]],
    final,
    incomplete,
  };
}

const signed = (n: number) => (n === 0 ? 'E' : n > 0 ? `+${n}` : `−${-n}`);

/**
 * One line for the side match. Team names are already joined ("You & Mike"), so verbs are plural:
 * "You & Mike are 2 up thru 7", "Dana & Chris win 3 & 2", "All square thru 4", "Halved";
 * stroke play: "You & Mike −3 · Dana & Chris −1 thru 7", "You & Mike win by 2", "Tied".
 */
export function sideMatchLine(r: SideResult, nameA: string, nameB: string): string {
  if (r.format === 'stroke') {
    if (!r.thru) return 'Stroke play · no holes yet';
    if (r.final && r.incomplete) return `${nameA} ${signed(r.toPar[0])} · ${nameB} ${signed(r.toPar[1])} · a hole is missing scores`;
    if (r.final || r.left === 0) {
      const diff = r.totals[0] - r.totals[1];
      return diff === 0 ? `Tied at ${signed(r.toPar[0])}` : `${diff < 0 ? nameA : nameB} win by ${Math.abs(diff)}`;
    }
    return `${nameA} ${signed(r.toPar[0])} · ${nameB} ${signed(r.toPar[1])} thru ${r.thru}`;
  }
  if (!r.thru) return 'All square';
  const lead = Math.abs(r.up);
  const who = r.up > 0 ? nameA : nameB;
  if (r.left === 0 || r.final) return r.up === 0 ? 'Halved' : `${who} win ${lead} up`;
  if (r.decided) return `${who} win ${lead} & ${r.left}`;
  return r.up === 0 ? `All square thru ${r.thru}` : `${who} are ${lead} up thru ${r.thru}`;
}

/** Which team (0 / 1) a player is on, or undefined. */
export const sideTeamOf = (sm: Pick<SideMatch, 'teams'>, playerId: string): 0 | 1 | undefined =>
  sm.teams[0].includes(playerId) ? 0 : sm.teams[1].includes(playerId) ? 1 : undefined;

/** The winning team once there's a result (decided early or finished), or 'halved'; undefined while it's open. */
export function sideMatchWinner(r: SideResult): 0 | 1 | 'halved' | undefined {
  if (r.format === 'match') {
    if (!r.decided && !(r.final || r.left === 0)) return undefined;
    return r.up > 0 ? 0 : r.up < 0 ? 1 : 'halved';
  }
  if (!(r.final || r.left === 0) || r.incomplete) return undefined;
  return r.totals[0] < r.totals[1] ? 0 : r.totals[1] < r.totals[0] ? 1 : 'halved';
}
