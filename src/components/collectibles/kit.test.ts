import { describe, expect, it } from 'vitest';

import type { CourseHoleMap } from '@/domain/holeMap';
import type { CollectibleItem } from '@/domain/types';

import { draw, type DrawCourse } from './kit';

const KINDS: CollectibleItem[] = ['ball-marker', 'pitch-marker', 'bag-tag', 'patch', 'pin', 'framed-scorecard'];
/** Enough ids that every kind gets each of its looks. */
const IDS = ['keney-park', 'shennecossett', 'gillette-ridge', 'bandon-trails', 'a', 'b', 'c'];
const course = (n: number): DrawCourse => ({
  name: 'Pine Hills Golf Course', city: 'Town', state: 'CT',
  holes: Array.from({ length: n }, (_, i) => ({ par: [4, 5, 3][i % 3], handicap: i + 1 })),
});

/** A small made-up course: each hole a straight line with a square green, bunker and fairway. */
const square = (x: number, y: number, r: number): [number, number][] => [[x - r, y - r], [x + r, y - r], [x + r, y + r], [x - r, y + r]];
const map = {
  holes: Array.from({ length: 18 }, (_, i) => {
    const x = -72.7 + (i % 6) * 0.002, y = 41.7 + Math.floor(i / 6) * 0.004;
    return { number: i + 1, line: [[x, y], [x, y + 0.003]], greenCenter: [x, y + 0.003], green: square(x, y + 0.003, 0.00015), tees: [square(x, y, 0.00005)], fairways: [square(x, y + 0.0015, 0.0003)], bunkers: [square(x + 0.0002, y + 0.0029, 0.00005)], water: [] };
  }),
} as unknown as CourseHoleMap;

const sound = (svg: string) => {
  expect(svg.startsWith('<svg viewBox=')).toBe(true);
  expect(svg).not.toMatch(/NaN|undefined|Infinity|\[object|>null</);
};

describe('collectible drawings', () => {
  it('draws every kind with and without a map, earned and locked, for 9 and 18 holes', () => {
    for (const id of IDS) for (const kind of KINDS) for (const holes of [9, 18]) for (const m of [map, undefined]) {
      sound(draw(kind, id, course(holes), { map: m, rim: 'gold' }));
      sound(draw(kind, id, course(holes), { map: m, locked: true }));
    }
  });

  it('writes your scores on the framed scorecard and leaves unplayed holes empty', () => {
    const scores = Array.from({ length: 18 }, (_, i) => (i < 9 ? 7 : null));
    for (const id of IDS) {
      const svg = draw('framed-scorecard', id, course(18), { map, scores, best: 'Best 82 · Dec 2026' });
      sound(svg);
      expect(svg.match(/>7<\/text>/g)!.length).toBeGreaterThanOrEqual(9);
    }
  });

  it('falls back to card art when a map has nothing to draw', () => {
    for (const kind of KINDS) sound(draw(kind, 'keney-park', course(18), { map: { holes: [] } as unknown as CourseHoleMap }));
  });
});
