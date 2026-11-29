import { describe, expect, it } from 'vitest';

import { sideMatchLine, sideMatchResult, sideMatchWinner, type SideCard, type SideMatch } from './sideMatch';

const pars = [4, 4, 3, 5, 4, 4, 3, 5, 4];
const teams: SideMatch['teams'] = [['me', 'mike'], ['dana', 'chris']];
const card = (playerId: string, scores: (number | null)[], strokes?: number[]): SideCard => ({ playerId, scores, strokes });
const parsCard = (id: string) => card(id, [...pars]);

describe('best-ball side match', () => {
  it('match play takes each team’s best ball per hole', () => {
    const cards = [
      card('me', [3, 5, 3, 5, 4, 4, 3, 5, 4]), // birdie on 1
      card('mike', [5, 3, 4, 5, 4, 4, 3, 5, 4]), // birdie on 2
      parsCard('dana'),
      parsCard('chris'),
    ];
    const r = sideMatchResult({ format: 'match', basis: 'gross', teams }, cards, pars, true);
    expect(r.holes[0].winner).toBe(0);
    expect(r.holes[0].counting[0]).toEqual(['me']);
    expect(r.holes[1].counting[0]).toEqual(['mike']);
    expect(r.holes[2].winner).toBe('halved');
    expect(r.up).toBe(2);
    expect(sideMatchLine(r, 'You & Mike', 'Dana & Chris')).toBe('You & Mike win 2 up');
    expect(sideMatchWinner(r)).toBe(0);
  });

  it('mid-round only counts holes both teams have entered, and calls it early when decided', () => {
    const cards = [
      card('me', [3, 3, 2, 4, 3, null, null, null, null]),
      card('mike', [4, 4, 3, 5, 4, null, null, null, null]),
      card('dana', [4, 4, 3, 5, 4, 4, null, null, null]), // Dana is a hole ahead on her own phone
      card('chris', [5, 5, 4, 6, 5, null, null, null, null]),
    ];
    const r = sideMatchResult({ format: 'match', basis: 'gross', teams }, cards, pars);
    expect(r.thru).toBe(5); // hole 6 waits for us
    expect(r.up).toBe(5);
    expect(r.decided).toBe(true); // 5 up with 4 to play
    expect(sideMatchLine(r, 'You & Mike', 'Dana & Chris')).toBe('You & Mike win 5 & 4');
  });

  it('net subtracts each player’s strokes before taking the best ball', () => {
    const strokes = [1, 1, 0, 1, 0, 0, 0, 1, 0];
    const cards = [parsCard('me'), parsCard('mike'), card('dana', [5, 5, 3, 6, 4, 4, 3, 6, 4], strokes), parsCard('chris')];
    const gross = sideMatchResult({ format: 'match', basis: 'gross', teams }, cards, pars, true);
    const net = sideMatchResult({ format: 'match', basis: 'net', teams }, cards, pars, true);
    expect(gross.up).toBe(0); // Chris's pars match ours
    expect(net.up).toBe(0); // Dana's net pars too
    const net2 = sideMatchResult({ format: 'match', basis: 'net', teams }, [parsCard('me'), parsCard('mike'), card('dana', [...pars], strokes), parsCard('chris')], pars, true);
    expect(net2.up).toBe(-4); // Dana's par nets a birdie on the 4 holes she gets a stroke
  });

  it('stroke play compares team totals to par, and flags a hole nobody on a team scored', () => {
    const cards = [card('me', [3, 4, 3, 5, 4, 4, 3, 5, 4]), parsCard('mike'), parsCard('dana'), card('chris', [4, 4, 3, 4, 4, 4, 3, 5, 4])];
    const live = sideMatchResult({ format: 'stroke', basis: 'gross', teams }, cards.map((c) => ({ ...c, scores: c.scores.map((s, i) => (i < 4 ? s : null)) })), pars);
    expect(sideMatchLine(live, 'You & Mike', 'Dana & Chris')).toBe('You & Mike −1 · Dana & Chris −1 thru 4');
    const done = sideMatchResult({ format: 'stroke', basis: 'gross', teams }, cards, pars, true);
    expect(sideMatchLine(done, 'You & Mike', 'Dana & Chris')).toBe('Tied at −1');
    const missing = sideMatchResult({ format: 'stroke', basis: 'gross', teams },
      [card('me', [...pars.slice(0, 8), null]), card('mike', [...pars.slice(0, 8), null]), parsCard('dana'), parsCard('chris')], pars, true);
    expect(missing.incomplete).toBe(true);
    expect(sideMatchWinner(missing)).toBeUndefined();
  });

  it('match play, once final, gives a hole to the only team that scored it', () => {
    const cards = [parsCard('me'), parsCard('mike'), card('dana', [...pars.slice(0, 8), null]), card('chris', [...pars.slice(0, 8), null])];
    const r = sideMatchResult({ format: 'match', basis: 'gross', teams }, cards, pars, true);
    expect(r.holes[8].winner).toBe(0);
    expect(r.up).toBe(1);
  });
});
