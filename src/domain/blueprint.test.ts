import { describe, expect, it } from 'vitest';

import { blueprint, PLAN_BOX } from './blueprint';
import type { CourseHoleMap, HoleMapShapes, LngLat } from './holeMap';

const hole = (number: number, from: LngLat, to: LngLat): HoleMapShapes => ({
  number, line: [from, to], greenCenter: to, green: undefined, tees: [], fairways: [], bunkers: [], water: [],
} as unknown as HoleMapShapes);

// Two long holes running east, side by side: wider than the box is tall, so the plan turns them.
const map: CourseHoleMap = { courseId: 'x', holes: [hole(1, [-72, 41], [-71.985, 41]), hole(2, [-72, 41.0005], [-71.985, 41.0005])] };

describe('blueprint', () => {
  const plan = blueprint(map)!;

  it('keeps every hole inside the plan box', () => {
    const pts = [...plan.lines.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    expect(pts).toHaveLength(4);
    for (const [x, y] of pts) {
      expect(x).toBeGreaterThanOrEqual(PLAN_BOX.x - 0.1);
      expect(x).toBeLessThanOrEqual(PLAN_BOX.x + PLAN_BOX.w + 0.1);
      expect(y).toBeGreaterThanOrEqual(PLAN_BOX.y - 0.1);
      expect(y).toBeLessThanOrEqual(PLAN_BOX.y + PLAN_BOX.h + 0.1);
    }
  });

  it('keeps the hole numbers apart', () => {
    const [a, b] = plan.numbers;
    expect([a.n, b.n]).toEqual([1, 2]);
    expect(Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1])).toBeGreaterThanOrEqual(40);
  });

  it('has nothing to draw without a hole line', () => {
    expect(blueprint({ courseId: 'x', holes: [] })).toBeNull();
  });
});
