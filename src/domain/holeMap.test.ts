import { describe, expect, it } from 'vitest';

import { clampToView, greenReach, holeView, lineYards, pointBackFromGreen, teeSpot, yardsBetween, yardsFromLine, type HoleMapShapes } from './holeMap';

// A hole running due east, 330 yards long, near 41.8° N.
const tee: [number, number] = [-72.68, 41.8];
const green: [number, number] = [-72.68 + 330 / (Math.cos((41.8 * Math.PI) / 180) * 121740), 41.8];
const hole: HoleMapShapes = { number: 1, line: [tee, green], green: null, greenCenter: green, tees: [], fairways: [], bunkers: [], water: [] };

describe('hole maps', () => {
  it('measures yards between points', () => {
    expect(yardsBetween(tee, green)).toBeCloseTo(330, 0);
    expect(lineYards(hole)).toBeCloseTo(330, 0);
  });

  it('puts the tee centred near the bottom and the green centred near the top', () => {
    const v = holeView(hole, 300, 600, { top: 64, bottom: 56 });
    const [tx, ty] = v.toView(tee);
    const [gx, gy] = v.toView(green);
    expect(tx).toBeCloseTo(150, 1);
    expect(gx).toBeCloseTo(150, 1);
    expect(ty).toBeCloseTo(600 - 56, 1);
    expect(gy).toBeCloseTo(64, 1);
  });

  it('turns a spot on the map back into a position (planning a shot)', () => {
    const v = holeView(hole, 300, 600);
    const mid: [number, number] = [(tee[0] + green[0]) / 2, 41.8 + 20 / 120888];
    const back = v.fromView(v.toView(mid));
    expect(yardsBetween(back, mid)).toBeLessThan(0.01);
  });

  it('places your tees by their yardage back from the green, snapping to a nearby tee box', () => {
    const spot = pointBackFromGreen(hole, 300);
    expect(yardsBetween(spot, green)).toBeCloseTo(300, 0);
    expect(teeSpot(hole, 300)).toEqual(spot); // no tee boxes mapped: the point on the line
    const box: [number, number][] = [[spot[0] + 0.00005, spot[1]], [spot[0] + 0.00007, spot[1] + 0.00002], [spot[0] + 0.00006, spot[1] - 0.00002]];
    const snapped = teeSpot({ ...hole, tees: [box] }, 300);
    expect(yardsBetween(snapped, spot)).toBeLessThan(10);
    expect(snapped).not.toEqual(spot);
    expect(teeSpot(hole, null)).toEqual(tee);
  });

  it('keeps an off-map position at the edge', () => {
    expect(clampToView([-40, 300], 300, 600)).toEqual({ at: [16, 300], clamped: true });
    expect(clampToView([100, 200], 300, 600).clamped).toBe(false);
  });

  it('knows how far a player is from the playing line', () => {
    const mid: [number, number] = [(tee[0] + green[0]) / 2, 41.8 + 55 / 120888]; // 55 yards off the middle
    expect(yardsFromLine(hole, mid)).toBeCloseTo(55, 0);
  });
});

describe('front, middle and back of the green', () => {
  const east = (yards: number): [number, number] => [tee[0] + yards / (Math.cos((41.8 * Math.PI) / 180) * 121740), 41.8];
  const withGreen: HoleMapShapes = { ...hole, green: [east(318), east(330), east(344)] };

  it('measures along your line to the green', () => {
    const r = greenReach(withGreen, tee)!;
    expect(r.front).toBeCloseTo(318, 0);
    expect(r.middle).toBeCloseTo(330, 0);
    expect(r.back).toBeCloseTo(344, 0);
  });

  it('has nothing to say without a drawn green', () => {
    expect(greenReach(hole, tee)).toBeNull();
  });
});
