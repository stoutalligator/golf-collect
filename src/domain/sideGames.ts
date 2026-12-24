/**
 * Side games layered on a group's normal rounds (pure): skins, Stableford, 1 v 1 match, nines and Nassau. Like the 2v2
 * side match (sideMatch.ts) nobody enters anything extra; everything is worked out from the group's hole scores.
 */
import type { SideBasis, SideCard } from './sideMatch';

export type SideGameType = 'skins' | 'stableford' | 'match' | 'nines' | 'nassau';

export interface SideGame {
  /** The group's key (`roundGroupKey`): one side game per group. */
  groupKey: string;
  game: SideGameType;
  basis: SideBasis;
  /** Player ids in the game. A 2v2 Nassau lists one team, then the other. */
  players: string[];
  createdBy?: string;
}

export const SIDE_GAMES: { id: SideGameType; name: string; short: string }[] = [
  { id: 'skins', name: 'Skins', short: 'Win holes outright' },
  { id: 'stableford', name: 'Stableford', short: 'Points per hole' },
  { id: 'match', name: 'Match play', short: 'Head to head' },
  { id: 'nines', name: 'Nines', short: '9 points a hole' },
  { id: 'nassau', name: 'Nassau', short: 'Front, back, 18' },
];

/** The games a group this size can play. Nassau needs 18 holes. */
export function sideGamesFor(players: number, holes: number): SideGameType[] {
  return SIDE_GAMES.map((g) => g.id).filter((id) => {
    if (id === 'match') return players === 2;
    if (id === 'nines') return players === 3;
    if (id === 'nassau') return holes === 18 && (players === 2 || players === 4);
    return players >= 2 && players <= 4;
  });
}

/** Head-to-head games give strokes off the lowest handicap in the group; Stableford gives everyone their own. */
export const strokesOffLow = (game: SideGameType) => game !== 'stableford';

export type MatchSide = 0 | 1 | 'halved' | null;

export interface Segment {
  /** Holes up for side 0 (negative = side 1 up). */
  up: number;
  thru: number;
  left: number;
  /** Won before the segment's last hole. */
  decided: boolean;
  /** Nothing left to play for: decided, out of holes, or the round is over. */
  over: boolean;
  /** Per hole of the round (by hole index); null outside the segment or not played. */
  winners: MatchSide[];
}

export interface SideGameResult {
  /** Holes that count so far. */
  thru: number;
  left: number;
  final: boolean;
  /** Skins won, or points. Empty for match and Nassau. */
  totals: Record<string, number>;
  /** What each player got on each hole (by hole index); null = the hole doesn't count yet. */
  perHole: (Record<string, number> | null)[];
  /** Skins: who took each hole; 'tie' carries; null = not played. */
  skinWinners: (string | 'tie' | null)[];
  /** Skins riding on the next hole beyond its own (ties carried). */
  carry: number;
  /** Match and Nassau: the two sides. */
  sides: [string[], string[]];
  /** Match: [all]. Nassau: [front, back, all]. */
  segments: Segment[];
}

/** 5-3-1 for three players; ties share the places they cover (4-4-1, 5-2-2, 3-3-3). */
function ninesPoints(scores: { id: string; v: number }[]): Record<string, number> {
  const sorted = [...scores].sort((a, b) => a.v - b.v);
  const places = [5, 3, 1];
  const out: Record<string, number> = {};
  for (let i = 0; i < sorted.length;) {
    let j = i;
    while (j < sorted.length && sorted[j].v === sorted[i].v) j++;
    const share = places.slice(i, j).reduce((s, p) => s + p, 0) / (j - i);
    for (let k = i; k < j; k++) out[sorted[k].id] = share;
    i = j;
  }
  return out;
}

export function sideGameResult(sg: Pick<SideGame, 'game' | 'basis' | 'players'>, cards: SideCard[], pars: number[], final = false): SideGameResult {
  const byId = new Map(cards.map((c) => [c.playerId, c]));
  const score = (id: string, i: number) => {
    const c = byId.get(id);
    const s = c?.scores[i];
    if (s == null) return null;
    return sg.basis === 'net' ? s - (c?.strokes?.[i] ?? 0) : s;
  };
  const half = Math.ceil(sg.players.length / 2);
  const head = sg.game === 'match' || sg.game === 'nassau';
  const sides: [string[], string[]] = head ? [sg.players.slice(0, half), sg.players.slice(half)] : [[], []];
  const totals: Record<string, number> = head ? {} : Object.fromEntries(sg.players.map((id) => [id, 0]));
  const perHole: SideGameResult['perHole'] = [];
  const skinWinners: SideGameResult['skinWinners'] = [];
  const holeWinners: MatchSide[] = [];
  let carry = 0;
  let thru = 0;

  for (let i = 0; i < pars.length; i++) {
    let counted = false;
    let got: Record<string, number> | null = null;
    let skin: string | 'tie' | null = null;
    let winner: MatchSide = null;

    if (head) {
      const best = (side: string[]) => {
        const v = side.map((id) => score(id, i)).filter((x): x is number => x !== null);
        return v.length ? Math.min(...v) : null;
      };
      const a = best(sides[0]);
      const b = best(sides[1]);
      if (a !== null && b !== null) winner = a < b ? 0 : b < a ? 1 : 'halved';
      else if (final && (a !== null || b !== null)) winner = a !== null ? 0 : 1;
      counted = winner !== null;
    } else {
      const scored = sg.players.map((id) => ({ id, v: score(id, i) })).filter((x): x is { id: string; v: number } => x.v !== null);
      // A hole counts once everyone has scored it; after the round, whoever did (nines needs all three).
      const ready = scored.length === sg.players.length || (final && sg.game !== 'nines' && scored.length > 0);
      if (ready) {
        counted = true;
        got = Object.fromEntries(sg.players.map((id) => [id, 0]));
        if (sg.game === 'skins') {
          const low = Math.min(...scored.map((x) => x.v));
          const lows = scored.filter((x) => x.v === low);
          if (lows.length === 1) {
            skin = lows[0].id;
            got[skin] = 1 + carry;
            carry = 0;
          } else {
            skin = 'tie';
            carry++;
          }
        } else if (sg.game === 'stableford') {
          for (const x of scored) got[x.id] = Math.max(0, 2 + pars[i] - x.v);
        } else {
          Object.assign(got, ninesPoints(scored));
        }
        for (const id of sg.players) totals[id] += got[id];
      }
    }
    if (counted) thru++;
    perHole.push(got);
    skinWinners.push(skin);
    holeWinners.push(winner);
  }

  const segment = (from: number, to: number): Segment => {
    let up = 0;
    let played = 0;
    const winners = holeWinners.map((w, i) => (i >= from && i < to ? w : null));
    for (const w of winners) {
      if (w === null) continue;
      played++;
      up += w === 0 ? 1 : w === 1 ? -1 : 0;
    }
    const left = to - from - played;
    const decided = Math.abs(up) > left;
    return { up, thru: played, left, decided, over: decided || left === 0 || final, winners };
  };
  const segments = sg.game === 'nassau' ? [segment(0, 9), segment(9, 18), segment(0, pars.length)]
    : sg.game === 'match' ? [segment(0, pars.length)] : [];

  return { thru, left: pars.length - thru, final, totals, perHole, skinWinners, carry, sides, segments };
}

/** Players ranked by skins or points, with shared places ("1, 2, 3, 3"). */
export function sideStandings(r: SideGameResult): { id: string; total: number; place: number }[] {
  const sorted = Object.entries(r.totals).sort((a, b) => b[1] - a[1]);
  return sorted.map(([id, total]) => ({ id, total, place: sorted.findIndex((x) => x[1] === total) + 1 }));
}

/** Whoever is in front (more than one on a tie), and by how much. Match and Nassau read the last segment (the 18). */
export function sideLeaders(r: SideGameResult): { ids: string[]; margin: number } {
  if (r.segments.length) {
    const up = r.segments[r.segments.length - 1].up;
    return { ids: up > 0 ? r.sides[0] : up < 0 ? r.sides[1] : [], margin: Math.abs(up) };
  }
  const table = sideStandings(r);
  if (!table.length) return { ids: [], margin: 0 };
  const top = table[0].total;
  const ids = table.filter((x) => x.total === top).map((x) => x.id);
  return { ids, margin: ids.length > 1 ? 0 : top - (table[1]?.total ?? 0) };
}

/** A match as the result reads under the winner's photo: "2 up", "3 & 2", "All square", "Halved". */
export function segmentText(s: Segment): string {
  if (s.up === 0) return s.over && s.thru ? 'Halved' : 'All square';
  if (s.decided && s.left > 0) return `${Math.abs(s.up)} & ${s.left}`;
  return `${Math.abs(s.up)} up`;
}
