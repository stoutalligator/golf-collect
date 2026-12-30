import { describe, expect, it } from 'vitest';

import { areaId, chooseOutline, clusterPoints, holeRef, linesByHole, metres, nearestCluster, ownCourseLines, toFeatures } from './lib-osm.mjs';

const g = (...pts) => pts.map(([lat, lon]) => ({ lat, lon }));

describe('distance', () => {
  it('measures metres on the ground', () => {
    expect(metres({ lat: 41, lon: -72 }, { lat: 41.001, lon: -72 })).toBeCloseTo(111.3, 0);
    // A degree of longitude is shorter further from the equator.
    expect(metres({ lat: 41, lon: -72 }, { lat: 41, lon: -71.999 })).toBeCloseTo(84, 0);
    expect(metres({ lat: 41, lon: -72 }, { lat: 41, lon: -72 })).toBe(0);
  });
});

describe('hole refs', () => {
  it('accepts hole numbers and nothing else', () => {
    expect(holeRef('7')).toBe(7);
    expect(holeRef(' 12 ')).toBe(12);
    for (const bad of ['0', '19', '1;2', 'Green_9', '', undefined, null, '07a', '-3']) expect(holeRef(bad), String(bad)).toBeNull();
  });
});

describe('clusters of hole lines', () => {
  // Two courses ~1 km apart, three lines each.
  const a = g([41.8100, -72.7400], [41.8110, -72.7405], [41.8120, -72.7410]);
  const b = g([41.8200, -72.7400], [41.8210, -72.7405], [41.8220, -72.7410]);

  it('splits courses that are far apart and keeps one course together', () => {
    const groups = clusterPoints([...a, ...b], 300);
    expect(groups.map((x) => x.length).sort()).toEqual([3, 3]);
    expect(clusterPoints(a, 300)).toHaveLength(1);
    expect(clusterPoints([], 300)).toEqual([]);
  });

  it('chains points so a long course is one cluster', () => {
    const chain = g([41.80, -72.7], [41.803, -72.7], [41.806, -72.7], [41.809, -72.7]);   // ~330 m between ends of each hop
    expect(clusterPoints(chain, 400)).toHaveLength(1);
    expect(clusterPoints(chain, 100)).toHaveLength(4);
  });

  it('picks the cluster nearest the course and boxes just that one', () => {
    const near = nearestCluster([...a, ...b], { lat: 41.8112, lon: -72.7405 }, 300, 100);
    expect(near.size).toBe(3);
    const [south, west, north, east] = near.box;
    expect(south).toBeLessThan(41.8100);
    expect(north).toBeGreaterThan(41.8120);
    expect(north).toBeLessThan(41.8200);              // doesn't reach the other course
    expect(west).toBeLessThan(-72.7410);
    expect(east).toBeGreaterThan(-72.7400);
    expect(nearestCluster([...a, ...b], { lat: 41.8215, lon: -72.7405 }, 300, 100).box[0]).toBeGreaterThan(41.8190);
    expect(nearestCluster([], { lat: 41, lon: -72 })).toBeNull();
  });
});

describe('OpenStreetMap elements → map features', () => {
  const way = (id, tags, ...pts) => ({ type: 'way', id, tags, geometry: pts.map(([lat, lon]) => ({ lat, lon })) });
  const ring = [[1, 1], [1, 2], [2, 2], [2, 1], [1, 1]];
  const elements = [
    way(1, { golf: 'hole', ref: '1', par: '4' }, [41.0, -72.0], [41.001, -72.001]),
    way(2, { golf: 'hole', ref: 'Green_9' }, [41.0, -72.0], [41.001, -72.001]),         // not a hole number
    way(3, { golf: 'green' }, ...ring),
    way(4, { golf: 'lateral_water_hazard' }, ...ring),
    way(5, { golf: 'bunker' }, [1, 1], [1, 2], [2, 2]),                                // not closed: not an area
    way(6, { golf: 'fairway' }, ...ring),
    way(7, { golf: 'cartpath' }, [1, 1], [1, 2]),                                      // not a map feature
    { type: 'relation', id: 8, tags: { golf: 'bunker' } },
    way(9, { golf: 'tee' }, ...ring),
  ];
  const out = toFeatures(elements);

  it('keeps hole lines (as lines, with their number) and closed areas (as polygons)', () => {
    expect(out.find((f) => f.type === 'hole_line')).toMatchObject({ osmId: 1, hole_number: 1, geometry: { type: 'LineString' } });
    expect(out.find((f) => f.type === 'green').geometry).toMatchObject({ type: 'Polygon' });
    expect(out.find((f) => f.type === 'tee')).toBeTruthy();
    expect(out.find((f) => f.type === 'fairway')).toBeTruthy();
  });
  it('writes [lng, lat] coordinates', () => {
    expect(out.find((f) => f.osmId === 1).geometry.coordinates[0]).toEqual([-72.0, 41.0]);
  });
  it('treats a lateral water hazard as water and drops what isn\'t a usable map feature', () => {
    expect(out.find((f) => f.osmId === 4).type).toBe('water_hazard');
    expect(out.map((f) => f.osmId).sort((x, y) => x - y)).toEqual([1, 3, 4, 6, 9]);
  });
});

describe('one line per hole', () => {
  const line = (n, id) => ({ type: 'hole_line', hole_number: n, osmId: id, geometry: { type: 'LineString', coordinates: [] } });
  it('indexes lines by hole number', () => {
    const { lines, duplicated } = linesByHole([line(1, 10), line(2, 11), { type: 'green' }]);
    expect([...lines.keys()]).toEqual([1, 2]);
    expect(duplicated).toEqual([]);
  });
  it('reports hole numbers that have more than one line', () => {
    const { duplicated } = linesByHole([line(3, 1), line(1, 2), line(3, 3), line(1, 4), line(2, 5)]);
    expect(duplicated).toEqual([1, 3]);
  });
});

describe('finding the outline of a course', () => {
  const o = (id, name, lat, lon, type = 'way') => ({ type, id, name, center: { lat, lon } });
  const course = { name: 'Gillette Ridge', location: { lat: 41.8117, lng: -72.7438 } };
  // OpenGolfAPI's listed point for Gillette Ridge is ~600 m from the outline's centre; other courses sit around it.
  const around = [
    o(1, 'Wampanoag Country Club', 41.8150, -72.7660),
    o(2, 'Tumble Brook Country Club', 41.8190, -72.7440),
    o(3, 'Hartford Golf Club', 41.8330, -72.7440),
    o(4, 'Gillette Ridge Golf Club', 41.8170, -72.7400, 'relation'),
  ];

  it('takes the outline whose name matches, even when the listed point is a few hundred metres off', () => {
    expect(chooseOutline(around, course)).toMatchObject({ id: 4, type: 'relation' });
  });
  it('never takes a neighbour just because it is nearest', () => {
    expect(chooseOutline(around.slice(0, 3), course)).toBeNull();
  });
  it('with no name match, takes a lone outline right beside the point', () => {
    const lone = [o(9, 'Some Other Name', 41.8118, -72.7439)];
    expect(chooseOutline(lone, course)?.id).toBe(9);
    expect(chooseOutline([...lone, o(10, 'Another', 41.8119, -72.7440)], course)).toBeNull();   // two close: can't tell
  });
  it('prefers the better name, then the nearer outline, and handles an unnamed outline', () => {
    const two = [o(5, 'Gillette Ridge Golf Club', 41.90, -72.70), o(6, 'Gillette Ridge Golf Club', 41.8170, -72.7400)];
    expect(chooseOutline(two, course)?.id).toBe(6);
    expect(chooseOutline([o(7, '', 41.8118, -72.7439)], course)?.id).toBe(7);
    expect(chooseOutline([], course)).toBeNull();
  });
  it('turns an outline into an Overpass area id', () => {
    expect(areaId({ type: 'way', id: 28430836 })).toBe(2428430836);
    expect(areaId({ type: 'relation', id: 4090477 })).toBe(3604090477);
  });
});

describe('courses sharing an outline', () => {
  const lines = (label, from, to) => Array.from({ length: to - from + 1 }, (_, i) => ({ type: 'hole_line', hole_number: from + i, ...(label ? { name: `${label} ${from + i}` } : {}) }));
  const green = { type: 'green' };
  const names = (fs) => [...new Set(fs.filter((f) => f.type === 'hole_line').map((f) => f.name?.replace(/ \d+$/, '') ?? ''))];

  it('keeps the lines named for this course', () => {
    const all = [...lines('Ocean', 1, 18), ...lines('Lakes', 1, 18), ...lines(null, 4, 4), green];
    const kept = ownCourseLines(all, 'The Olympic Club Ocean Course');
    expect(names(kept)).toEqual(['Ocean']);
    expect(kept).toHaveLength(19);
  });
  it('drops lines named for another course when none is named for this one', () => {
    const all = [...lines(null, 1, 18), ...lines('Mountain Course', 1, 18)];
    expect(names(ownCourseLines(all, 'Mirror Lake Golf Club Lake Course'))).toEqual(['']);
  });
  it('changes nothing when names leave numbers repeated', () => {
    const all = [...lines('Tortolita', 1, 9), ...lines('Wild Burro', 1, 9)];
    expect(ownCourseLines(all, 'Dove Mountain Tortolita Wild Burro')).toBe(all);
  });
  it("ignores a hole's own name, and lines that don't repeat", () => {
    const own = [...lines(null, 1, 18), { type: 'hole_line', hole_number: 3, name: 'Biarritz' }];
    expect(ownCourseLines(own, 'Some Course')).toBe(own);
    const single = lines('Mountain', 1, 18);
    expect(ownCourseLines(single, 'Lake Course')).toBe(single);
  });
});
