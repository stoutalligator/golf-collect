// Hole map data straight from OpenStreetMap (Overpass API), no go-between. © OpenStreetMap contributors, ODbL 1.0.
//
// Two steps keep it polite and fast:
//   1. stateHoleLines(state): every golf=hole line in a state, once (centre point and ref only), cached. A course with no
//      hole line within CANDIDATE_METRES of its location can't have a map, and costs no further request.
//   2. courseFeatures(course): one request for the course's holes, greens, tees, fairways, bunkers and water: everything
//      inside the golf course's own outline (leisure=golf_course) when it's mapped, else everything in the box around the
//      cluster of hole lines nearest the course.
//
// The pure parts (distance, clustering, turning OSM elements into GeoJSON-style features) are tested in lib-osm.test.mjs.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { nameScore } from '../../tools/art-upload/lib/birdies.js';

const HOSTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const HEADERS = { 'User-Agent': 'course-research-client', 'Content-Type': 'application/x-www-form-urlencoded' };

/** A hole line this close to a course's listed location makes it a candidate for a map. */
export const CANDIDATE_METRES = 1800;
/** Hole lines further apart than this are different courses when there's no course outline to go by. */
export const CLUSTER_GAP_METRES = 450;
/** How far from a course's listed point to look for its outline: listed points can be a few hundred metres off. */
const OUTLINE_SEARCH_METRES = 1500;
/** An outline's name must be at least this like the course's to be taken as its outline. */
const OUTLINE_NAME_MATCH = 0.6;
/** With no name to go by, a single outline this close to the listed point is taken as the course's. */
const OUTLINE_CLOSE_METRES = 400;
/** Room around a cluster of hole lines for the greens, tees and hazards beside them. */
const BOX_MARGIN_METRES = 220;

const GOLF_TAGS = 'hole|green|tee|fairway|bunker|water_hazard|lateral_water_hazard';
export const FEATURE_TYPES = ['hole_line', 'green', 'tee', 'fairway', 'bunker', 'water_hazard'];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Pure helpers ────────────────────────────────────────────────────────────

/** Metres between two { lat, lon } points (equirectangular: plenty accurate over a course). */
export function metres(a, b) {
  const kLat = 111320;
  const kLon = 111320 * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180);
  return Math.hypot((a.lon - b.lon) * kLon, (a.lat - b.lat) * kLat);
}

/** Hole number from an OSM ref: "7" → 7. Anything else ("Green_9", "1;2", "") isn't a hole number. */
export function holeRef(ref) {
  if (typeof ref !== 'string' || !/^\d{1,2}$/.test(ref.trim())) return null;
  const n = Number(ref.trim());
  return n >= 1 && n <= 18 ? n : null;
}

/** Group points that are within `gap` metres of each other (directly or through a chain of others). */
export function clusterPoints(points, gap = CLUSTER_GAP_METRES) {
  const parent = points.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < points.length; i++) {
    for (let j = i + 1; j < points.length; j++) {
      if (metres(points[i], points[j]) <= gap) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  points.forEach((p, i) => (groups.get(find(i)) ?? groups.set(find(i), []).get(find(i))).push(p));
  return [...groups.values()];
}

/** The cluster whose nearest point is closest to `at`, and the box around it (south, west, north, east). */
export function nearestCluster(points, at, gap = CLUSTER_GAP_METRES, margin = BOX_MARGIN_METRES) {
  if (!points.length) return null;
  const clusters = clusterPoints(points, gap);
  const distance = (c) => Math.min(...c.map((p) => metres(p, at)));
  const best = clusters.sort((a, b) => distance(a) - distance(b))[0];
  const dLat = margin / 111320;
  const dLon = margin / (111320 * Math.cos(at.lat * Math.PI / 180));
  return {
    size: best.length,
    box: [
      Math.min(...best.map((p) => p.lat)) - dLat, Math.min(...best.map((p) => p.lon)) - dLon,
      Math.max(...best.map((p) => p.lat)) + dLat, Math.max(...best.map((p) => p.lon)) + dLon,
    ],
  };
}

const polygonTypes = new Set(['green', 'tee', 'fairway', 'bunker', 'water_hazard']);

/**
 * Overpass `out tags geom` elements → features the map build reads: [{ type, osmId, hole_number?, geometry }].
 * Hole lines are LineStrings; the rest are Polygons (closed ways). Coordinates are [lng, lat].
 */
export function toFeatures(elements) {
  const out = [];
  for (const e of elements) {
    if (e.type !== 'way' || !Array.isArray(e.geometry) || e.geometry.length < 2) continue;
    const golf = e.tags?.golf;
    const type = golf === 'lateral_water_hazard' ? 'water_hazard' : golf === 'hole' ? 'hole_line' : golf;
    if (!FEATURE_TYPES.includes(type)) continue;
    const coords = e.geometry.map((g) => [g.lon, g.lat]);
    if (type === 'hole_line') {
      const n = holeRef(e.tags.ref);
      if (n !== null) out.push({ type, osmId: e.id, hole_number: n, geometry: { type: 'LineString', coordinates: coords } });
    } else if (polygonTypes.has(type)) {
      const [a, b] = [coords[0], coords[coords.length - 1]];
      if (coords.length >= 4 && a[0] === b[0] && a[1] === b[1]) out.push({ type, osmId: e.id, geometry: { type: 'Polygon', coordinates: [coords] } });
    }
  }
  return out;
}

/** Hole lines by number, or the numbers that have more than one line (a multi-course site can't be told apart). */
export function linesByHole(features) {
  const lines = new Map();
  const duplicated = new Set();
  for (const f of features) {
    if (f.type !== 'hole_line') continue;
    if (lines.has(f.hole_number)) duplicated.add(f.hole_number);
    else lines.set(f.hole_number, f);
  }
  return { lines, duplicated: [...duplicated].sort((a, b) => a - b) };
}

/** A line's name is a course label when at least this many lines share it; fewer and it's likely a hole's own name. */
const COURSE_LABEL_LINES = 5;
const words = (s) => String(s ?? '').toLowerCase().replace(/[^a-z]+/g, ' ').split(' ').filter((w) => w && !['hole', 'course', 'golf', 'club', 'the'].includes(w));

/**
 * Where courses share one outline, their hole lines repeat numbers, but the lines are often named for their course
 * ("Ocean 4", "Mountain Course 7"). Then: keep the lines named for this course, or, when no name is ours, drop the ones
 * named for another. Only when numbers repeat and the names settle it completely; otherwise nothing is changed.
 */
export function ownCourseLines(features, courseName) {
  if (!linesByHole(features).duplicated.length) return features;
  const label = (f) => words(f.name).join(' ');
  const count = new Map();
  for (const f of features) if (f.type === 'hole_line' && label(f)) count.set(label(f), (count.get(label(f)) ?? 0) + 1);
  const labels = [...count].filter(([, n]) => n >= COURSE_LABEL_LINES).map(([l]) => l);
  if (!labels.length) return features;
  const ours = new Set(words(courseName));
  const mine = labels.filter((l) => l.split(' ').every((w) => ours.has(w)));
  const keep = (f) => (mine.length ? mine.includes(label(f)) : !labels.includes(label(f)));
  const kept = features.filter((f) => f.type !== 'hole_line' || keep(f));
  return linesByHole(kept).duplicated.length ? features : kept;
}

/**
 * Which golf course outline (leisure=golf_course) is this course's? [{ type, id, name, center: { lat, lon } }] in,
 * one out (or null). The best name match wins (nearest on a tie); with no name match, a lone outline right next to
 * the listed point. Never "the nearest outline": a neighbouring course isn't ours.
 */
export function chooseOutline(outlines, course, score = nameScore) {
  const at = { lat: course.location.lat, lon: course.location.lng };
  const scored = outlines
    .map((o) => ({ o, s: o.name ? score(course.name, o.name) : 0, d: metres(o.center, at) }))
    .sort((a, b) => b.s - a.s || a.d - b.d);
  if (scored[0] && scored[0].s >= OUTLINE_NAME_MATCH) return scored[0].o;
  const close = outlines.filter((o) => metres(o.center, at) <= OUTLINE_CLOSE_METRES);
  return close.length === 1 ? close[0] : null;
}

/** The Overpass area id for a way or relation. */
export const areaId = (o) => (o.type === 'relation' ? 3600000000 : 2400000000) + o.id;

// ── Overpass ────────────────────────────────────────────────────────────────

let hostIndex = 0;
/** Run an Overpass query, trying the public servers in turn and backing off when they're busy. */
export async function overpass(query) {
  let lastError = 'no response';
  for (let attempt = 0; attempt < 9; attempt++) {
    const host = HOSTS[hostIndex % HOSTS.length];
    try {
      const res = await fetch(host, { method: 'POST', headers: HEADERS, body: `data=${encodeURIComponent(query)}`, signal: AbortSignal.timeout(300000) });
      if (res.ok) {
        const text = await res.text();
        // A busy server can answer 200 with an error remark inside; treat that as "try again".
        const json = JSON.parse(text);
        if (!json.remark || json.elements?.length) return json;
        lastError = json.remark;
      } else {
        lastError = `HTTP ${res.status}`;
      }
    } catch (e) {
      lastError = e.message;
    }
    hostIndex++;
    await sleep(Math.min(60000, 3000 * 2 ** attempt));
  }
  throw new Error(`Overpass: ${lastError}`);
}

function cached(file, refresh) {
  return !refresh && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
}
function store(file, dir, data) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(file, JSON.stringify(data));
}

/** Every golf=hole line in a state: [{ id, ref, lat, lon }]. Fetched once and cached. */
export async function stateHoleLines(state, cacheDir, refresh = false) {
  const file = `${cacheDir}/state-${state.toLowerCase()}.json`;
  const hit = cached(file, refresh);
  if (hit) return hit;
  const q = `[out:json][timeout:280];area["ISO3166-2"="US-${state.toUpperCase()}"][admin_level=4]->.s;way["golf"="hole"](area.s);out tags center;`;
  const { elements } = await overpass(q);
  const lines = elements.filter((e) => e.center).map((e) => ({ id: e.id, ref: e.tags?.ref ?? null, lat: e.center.lat, lon: e.center.lon }));
  store(file, cacheDir, lines);
  return lines;
}

/**
 * A course's map features: { via, outline, features }. `via` is 'course outline' (everything inside the course's own
 * leisure=golf_course outline) or 'nearby hole lines' (no outline found: the box around the nearest cluster of hole
 * lines). `candidates` are the state's hole lines near the course (from stateHoleLines). Null when there's nothing to fetch.
 */
export async function courseFeatures(course, candidates, cacheDir, refresh = false) {
  const file = `${cacheDir}/course-${course.id}.json`;
  const hit = cached(file, refresh);
  if (hit) return hit;
  const { lat, lng } = course.location;
  const filter = `["golf"~"^(${GOLF_TAGS})$"]`;

  // 1. The course's own outline, when it's mapped: found by name among the outlines around the listed point.
  const around = await overpass(
    `[out:json][timeout:60];(way(around:${OUTLINE_SEARCH_METRES},${lat},${lng})["leisure"="golf_course"];rel(around:${OUTLINE_SEARCH_METRES},${lat},${lng})["leisure"="golf_course"];);out tags center;`,
  );
  const outlines = around.elements.filter((e) => e.center).map((e) => ({ type: e.type, id: e.id, name: e.tags?.name ?? '', center: e.center }));
  const outline = chooseOutline(outlines, course);
  let features = [];
  let via = 'nearby hole lines';
  if (outline) {
    const inside = await overpass(`[out:json][timeout:120];area(${areaId(outline)})->.ca;(way(area.ca)${filter};);out tags geom;`);
    features = toFeatures(inside.elements);
    if (features.some((f) => f.type === 'hole_line')) via = 'course outline';
  }
  // 2. No usable outline: the box around the nearest cluster of hole lines.
  if (via !== 'course outline') {
    const cluster = nearestCluster(candidates, { lat, lon: lng });
    if (!cluster) return null;
    const [s, w, n, e] = cluster.box;
    const byBox = await overpass(`[out:json][timeout:120];(way(${s},${w},${n},${e})${filter};);out tags geom;`);
    features = toFeatures(byBox.elements);
  }
  const result = { via, outline: outline ? { type: outline.type, id: outline.id, name: outline.name } : null, features };
  store(file, cacheDir, result);
  return result;
}
