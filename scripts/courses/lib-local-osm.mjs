// Hole-map features from a local OpenStreetMap extract (Geofabrik, Connecticut etc.), read by extract-osm.py.
// Same output shape as lib-osm.mjs's courseFeatures(), but with no Overpass requests: the extract is on disk, so
// the public servers' capacity doesn't matter, and every feature type (including multipolygon relations) is there.
//
// Only features inside the course's own outline (leisure=golf_course) are kept. With no outline mapped, there is no
// map: a neighbouring course's lines are never used.
//
// © OpenStreetMap contributors (ODbL 1.0). Extract: Geofabrik.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { chooseOutline, holeRef } from './lib-osm.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const extractScript = join(here, 'extract-osm.py');
/** Half-width of the box read around the listed point, in degrees (about 2.2 km north-south). */
const BOX_DEG = 0.02;

/** Rings (arrays of [lng, lat]) for one extracted feature. */
function ringsOf(row) {
  return row.kind === 'area' ? row.rings : [row.coords];
}

/** Even-odd point-in-polygon over all rings (outer rings and holes together). */
function inRings(pt, rings) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
}

const centre = (ring) => ({ lon: ring.reduce((a, p) => a + p[0], 0) / ring.length, lat: ring.reduce((a, p) => a + p[1], 0) / ring.length });

/** The extract rows inside a box around the course, cached per course (the extract is read once per course). */
function extractBox(course, { pbf, cacheDir, refresh }) {
  const file = join(cacheDir, `local-${course.id}.json`);
  if (refresh || !existsSync(file)) {
    const { lat, lng } = course.location;
    execFileSync('python', [extractScript, pbf, lat - BOX_DEG, lng - BOX_DEG, lat + BOX_DEG, lng + BOX_DEG, file], {
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  }
  return JSON.parse(readFileSync(file, 'utf8'));
}

/**
 * Cut a whole state's golf features into one file per course, in one pass over the extract (chunk-osm.py), before
 * its courses are built. Courses whose file already exists are skipped (or all, with refresh). Returns how many were cut.
 */
export function chunkState(courses, { pbf, cacheDir, refresh }) {
  const boxes = {};
  for (const c of courses) {
    if (!c.location || (!refresh && existsSync(join(cacheDir, `local-${c.id}.json`)))) continue;
    const { lat, lng } = c.location;
    boxes[c.id] = [lat - BOX_DEG, lng - BOX_DEG, lat + BOX_DEG, lng + BOX_DEG];
  }
  const ids = Object.keys(boxes);
  if (!ids.length) return 0;
  const boxFile = join(cacheDir, `boxes-${process.pid}.json`);
  writeFileSync(boxFile, JSON.stringify(boxes));
  try {
    execFileSync('python', [join(here, 'chunk-osm.py'), pbf, boxFile, cacheDir], { stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 });
  } finally {
    rmSync(boxFile, { force: true });
  }
  return ids.length;
}

/**
 * Features for one course from the local extract, shaped like courseFeatures():
 * { via, outline, features: [{ type, osmId, hole_number?, geometry }] }, or null when the course has no outline.
 */
/** How far outside the outline a hole line can sit and still be reported as "just outside" (yards). */
const OUTSIDE_YARDS = 150;
/** A stray hole line: numbered, outside every golf outline in the box, and within this distance of the course's outline. */
const STRAY_YARDS = 300;

/** Shortest distance in yards from a hole line's points to the outline's edges (small-area approximation). */
function distanceToOutlineYards(line, rings) {
  const k = Math.cos((line[0][1] * Math.PI) / 180) * 121740;
  const toYd = (p) => [p[0] * k, p[1] * 120888];
  const segment = (p, a, b) => {
    const [px, py] = toYd(p), [ax, ay] = toYd(a), [bx, by] = toYd(b);
    const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
    return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
  };
  let best = Infinity;
  for (const ring of rings) for (let i = 0; i + 1 < ring.length; i++) for (const p of line) best = Math.min(best, segment(p, ring[i], ring[i + 1]));
  return best;
}

export function localCourseFeatures(course, opts) {
  const rows = extractBox(course, opts);
  const outlines = rows
    .filter((r) => r.type === 'outline')
    .map((r) => {
      const rings = ringsOf(r);
      return { type: r.osm[0] === 'r' ? 'relation' : 'way', id: Number(r.osm.slice(1)), name: r.name ?? '', center: centre(rings[0]), rings };
    });
  const outline = chooseOutline(outlines, course);
  if (!outline) return null;

  const inside = (rings) => rings.some((ring) => ring.some((p) => inRings(p, outline.rings)));
  const features = [];
  // Hole lines drawn just outside the outline (not kept as features): recorded so the status can say so.
  const outside = [];
  const strays = [];
  const strayShapes = [];
  const outlineRings = outlines.map((o) => o.rings);
  for (const r of rows) {
    if (r.type === 'outline') continue;
    const osmId = Number(r.osm.slice(1));
    if (r.type === 'hole') {
      if (r.kind !== 'line') continue;
      const n = holeRef(r.ref);
      if (n === null) continue;
      if (!inside([r.coords])) {
        const distYd = Math.round(distanceToOutlineYards(r.coords, outline.rings));
        if (distYd <= OUTSIDE_YARDS) outside.push({ hole_number: n, distYd });
        if (distYd <= STRAY_YARDS && !outlineRings.some((rings) => r.coords.some((p) => inRings(p, rings)))) strays.push({ hole_number: n, distYd, coords: r.coords });
        continue;
      }
      features.push({ type: 'hole_line', osmId, hole_number: n, ...(r.name ? { name: r.name } : {}), geometry: { type: 'LineString', coordinates: r.coords } });
      continue;
    }
    const type = r.type === 'lateral_water_hazard' ? 'water_hazard' : r.type;
    if (!['green', 'tee', 'fairway', 'bunker', 'water_hazard'].includes(type)) continue;
    for (const ring of ringsOf(r)) {
      if (ring.length < 4) continue;
      if (inside([ring])) { features.push({ type, osmId, geometry: { type: 'Polygon', coordinates: [ring] } }); continue; }
      // Outside the outline: kept only as a stray shape (near the course, inside no golf outline), for a hole filled by a stray line.
      if (distanceToOutlineYards(ring, outline.rings) <= STRAY_YARDS && !outlineRings.some((rings) => ring.some((p) => inRings(p, rings)))) {
        strayShapes.push({ type, geometry: { type: 'Polygon', coordinates: [ring] } });
      }
    }
  }
  return { via: 'course outline (local extract)', outline: { type: outline.type, id: outline.id, name: outline.name }, features, outside, strays, strayShapes };
}
