// Shared course-research helpers (OpenGolfAPI fetch + cache, scorecard checks, tee grouping, naming).
// Used by build-ct-seed.mjs (curated CT demo seed) and build-seed.mjs (whole states).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const here = dirname(fileURLToPath(import.meta.url));
export const root = join(here, '..', '..');
export const cacheDir = join(here, '.cache');
export const API = 'https://api.opengolfapi.org';
// OpenGolfAPI developer key from .env (OPENGOLFAPI_KEY), sent as a Bearer token; without it, requests are anonymous
// (low daily limit). Never commit the key.
try { process.loadEnvFile('.env'); } catch { /* no .env */ }
const UA = {
  'User-Agent': 'course-research-client',
  ...(process.env.OPENGOLFAPI_KEY ? { Authorization: `Bearer ${process.env.OPENGOLFAPI_KEY}` } : {}),
};
export const ATTRIBUTION = '© OpenStreetMap contributors (ODbL 1.0) via OpenGolfAPI — https://opengolfapi.org/attribution';
export const OGAPI_LICENSE = 'ODbL-1.0 — © OpenStreetMap contributors via OpenGolfAPI';

mkdirSync(cacheDir, { recursive: true });

const { regions } = JSON.parse(readFileSync(join(root, 'src', 'data', 'config', 'regions.json'), 'utf8'));
export const regionFor = (state) => {
  const r = regions.find((x) => x.states.includes(state));
  if (!r) throw new Error(`No region for state ${state}`);
  return r.id;
};
export const statesInRegion = (id) => regions.find((r) => r.id === id)?.states ?? [];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Pause before every network request (cache hits skip it). */
const PACE_MS = 350;

/** Thrown when the API's daily request quota is used up (500/day for OpenGolfAPI; resets at midnight UTC). */
export class QuotaExhausted extends Error {
  constructor(resetAt) {
    super(`OpenGolfAPI daily quota used up; resets ${resetAt ?? 'at midnight UTC'}`);
    this.resetAt = resetAt;
  }
}

/**
 * GET JSON with a permanent on-disk cache: once fetched, a record is never requested again unless `refresh`.
 * Polite retry/backoff on short 429/5xx; stops immediately when the daily quota is exhausted.
 */
export async function getJson(url, cacheName, refresh = false) {
  const file = join(cacheDir, cacheName);
  if (!refresh && existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
  for (let attempt = 0; ; attempt++) {
    await sleep(PACE_MS);
    let res;
    try {
      res = await fetch(url, { headers: UA });
    } catch (e) {
      // A dropped connection (ECONNRESET and friends): back off and try again rather than failing the whole state.
      if (attempt < 7) { await sleep(Math.min(60000, 3000 * 2 ** attempt)); continue; }
      throw e;
    }
    if (res.ok) {
      const json = await res.json();
      writeFileSync(file, JSON.stringify(json, null, 2));
      return json;
    }
    if (res.status === 429 && res.headers.get('x-ratelimit-remaining') === '0') {
      throw new QuotaExhausted(res.headers.get('x-ratelimit-reset'));
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 7) {
      const retryAfter = Number(res.headers.get('retry-after'));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : Math.min(60000, 3000 * 2 ** attempt));
      continue;
    }
    throw new Error(`${res.status} ${url}`);
  }
}

export async function stateIndex(state, refresh = false) {
  const all = [];
  for (let offset = 0; ; offset += 100) {
    const page = await getJson(`${API}/v1/courses/state/${state}?offset=${offset}&limit=100`, `${state.toLowerCase()}-${offset}.json`, refresh);
    all.push(...page.courses);
    if (all.length >= page.total || page.courses.length === 0) break;
  }
  return all;
}

export const courseDetail = (id, refresh = false) => getJson(`${API}/api/v1/courses/${id}`, `${id}.json`, refresh);

/** Run `fn` over items with limited concurrency (be polite to the API). */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }));
  return out;
}

export const ACCESS = {
  'public': 'public', 'public/municipal': 'municipal', 'municipal': 'municipal',
  'semi-private': 'semi-private', 'private': 'private', 'resort': 'public', 'public/resort': 'public',
  // Combined types from OpenGolfAPI: the more restrictive access wins when a course is both (private/resort is private).
  'resort/public': 'public', 'municipal/public': 'municipal', 'public/municipal': 'municipal',
  'semi-private/resort': 'semi-private', 'resort/semi-private': 'semi-private',
  'private/resort': 'private', 'resort/private': 'private', 'private/community': 'private',
  // Not mapped on purpose (stay excluded): 'military', null/unknown, 'parkland' (a style, not an access type).
};

export const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
export const sum = (a) => a.reduce((x, y) => x + y, 0);

/**
 * Display name from an OpenGolfAPI name. Multi-course clubs come as "Player At Lyman Orchards Golf Club" or
 * "1 At Ponkapoag Golf Club"; show them as "Lyman Orchards Golf Club (Player Course)" / "Ponkapoag Golf Club (Course 1)".
 */
export function displayName(name) {
  const m = /^(.+?) At (.+)$/.exec(name.trim());
  if (!m) return name.trim();
  const [, course, club] = m;
  const label = /^\d+$/.test(course) ? `Course ${course}` : /course$/i.test(course) ? course : `${course} Course`;
  return `${club} (${label})`;
}

/** Returns a reason string when the 18-hole scorecard fails a check, else null. */
export function cardProblem(par, handicap) {
  if (par.length !== 18) return `expected 18 holes, got ${par.length}`;
  if (par.some((p) => !Number.isInteger(p) || p < 3 || p > 6)) return 'implausible hole par';
  const si = [...handicap].sort((a, b) => a - b).join(',');
  if (si !== Array.from({ length: 18 }, (_, i) => i + 1).join(',')) return 'stroke index is not exactly 1–18';
  const total = sum(par);
  if (total < 54 || total > 76) return `implausible total par ${total}`;
  return null;
}

/** 9-hole card checks: 9 holes, par 3–6 each, stroke indexes 9 distinct values in 1–18 (1–9, odd or even sets). */
export function nineProblem(par, handicap) {
  if (par.length !== 9) return `expected 9 holes, got ${par.length}`;
  if (par.some((p) => !Number.isInteger(p) || p < 3 || p > 6)) return 'implausible hole par';
  if (handicap.some((h) => !Number.isInteger(h) || h < 1 || h > 18) || new Set(handicap).size !== 9) return 'stroke index is not 9 distinct values in 1–18';
  const total = sum(par);
  if (total < 27 || total > 38) return `implausible total par ${total}`;
  return null;
}

/**
 * Group OpenGolfAPI tee rows (one per gender) into tees; hole yardages kept only when they add up.
 * `holeCount` is the course's real holes (9 or 18). On 9-hole courses each rating keeps its basis (`ratedHoles`):
 * rows named "(18-hole)" are ratings for playing the nine twice; other rows are read by magnitude (a 9-hole rating
 * is ~27–40, an 18-hole one ~55–80). Tee yardage is always for the real holes.
 */
export function teesFrom(d, notes, holeCount = 18) {
  const teeMap = new Map();
  const cardPar = sum((d.holes_data ?? []).slice(0, holeCount).map((h) => h.par ?? 0));
  for (const t of d.tees ?? []) {
    if (!t.tee_name) continue;
    // On a 9-hole course, a row whose par is ~double the card's describes playing it twice (18 holes).
    const tagged18 = /\(18-hole\)/i.test(t.tee_name) || (holeCount === 9 && !!t.par && t.par >= cardPar * 1.6);
    const tagged9 = /\(9-hole\)/i.test(t.tee_name);
    if (holeCount === 18 && tagged9) continue; // 9-hole rating rows don't describe an 18-hole card
    const name = titleCase(t.tee_name.replace(/\s*\((18|9)-hole\)\s*/i, '').trim());
    const id = slug(name);
    const tee = teeMap.get(id) ?? { id, name, par: null, totalYards: 0, yardages: null, ratings: {} };
    // Yardage and par describe the real holes; an 18-hole row on a 9-hole course doesn't.
    if (!(holeCount === 9 && tagged18)) {
      if (!tee.totalYards && t.yardage) tee.totalYards = t.yardage;
      if (!tee.par && t.par) tee.par = t.par;
    }
    if (t.course_rating && t.slope) {
      const ratedHoles = holeCount === 18 ? 18 : tagged18 ? 18 : tagged9 ? 9 : t.course_rating < 45 ? 9 : 18;
      if (tee.ratedHoles && tee.ratedHoles !== ratedHoles) {
        notes.push(`${name}: mixed 9- and 18-hole ratings; kept the ${tee.ratedHoles}-hole rating.`);
      } else {
        tee.ratedHoles = ratedHoles;
        tee.ratings[t.gender === 'Female' ? 'women' : 'men'] = { rating: t.course_rating, slope: t.slope };
      }
    }
    teeMap.set(id, tee);
  }
  const holes = (d.holes_data ?? []).slice(0, holeCount);
  const coursePar = cardPar;
  // Per-hole yardage rows, keyed loosely ("ladies'" and "Ladies" are the same tee); only rows covering every hole.
  const rowKey = (k) => slug(k.replace(/_/g, ' '));
  const rows = new Map();
  for (const k of new Set(holes.flatMap((h) => Object.keys(h.yardages ?? {})))) {
    const ys = holes.map((h) => h.yardages?.[k]);
    if (ys.length === holeCount && ys.every((y) => typeof y === 'number' && y > 0) && !rows.has(rowKey(k))) rows.set(rowKey(k), { key: k, ys });
  }
  const usedRows = new Set();
  for (const tee of teeMap.values()) {
    if (!tee.par) tee.par = holeCount === 9 ? coursePar : d.par ?? coursePar;
    if (holeCount === 9 && tee.par !== coursePar) {
      // Usually a women's par. Keep the tee when it has its own hole yardages (scored against the card's par).
      if (rows.has(tee.id) || rows.has(rowKey(tee.name))) {
        notes.push(`${tee.name}: listed as par ${tee.par}; scored against the card (par ${coursePar}).`);
        tee.par = coursePar;
      } else {
        notes.push(`${tee.name}: tee par ${tee.par} doesn't match the card (par ${coursePar}); tee left out.`);
        tee.totalYards = 0; // dropped below
        continue;
      }
    }
    if (holeCount === 18 || !tee.ratedHoles) delete tee.ratedHoles;
    // Per-hole yardages win: when a tee has one for every hole, use them and derive the total from them.
    const row = rows.get(tee.id) ?? rows.get(rowKey(tee.name));
    if (row) {
      usedRows.add(rowKey(row.key));
      tee.yardages = row.ys;
      if (tee.totalYards && sum(row.ys) !== tee.totalYards) notes.push(`${tee.name}: listed as ${tee.totalYards} yards; total taken from the hole yardages (${sum(row.ys)}).`);
      tee.totalYards = sum(row.ys);
    }
  }
  for (const [k, row] of rows) {
    if (usedRows.has(k) || /\b(18|9)-hole\b/.test(k)) continue;
    if (k === 'web') {
      // The course website's row names no tee: use it only for a tee whose listed total it matches exactly.
      const tee = [...teeMap.values()].find((t) => !t.yardages && t.totalYards && t.totalYards === sum(row.ys));
      if (tee) {
        tee.yardages = row.ys;
        notes.push(`${tee.name}: hole yardages from the course website (they add up to its ${tee.totalYards} yards).`);
      }
      continue;
    }
    // A tee that has hole yardages but no tee listing: add it (no rating), total from its holes.
    if (teeMap.has(k)) continue;
    const name = titleCase(row.key.replace(/_/g, ' ').trim());
    teeMap.set(k, { id: k, name, par: holeCount === 9 ? coursePar : d.par ?? coursePar, totalYards: sum(row.ys), yardages: row.ys, ratings: {} });
    notes.push(`${name}: tee from its hole yardages only (not in the tee list; no rating).`);
  }
  return [...teeMap.values()].filter((t) => t.totalYards > 0).sort((a, b) => b.totalYards - a.totalYards);
}

export function describe(c) {
  const access = { public: 'Public', municipal: 'Municipal', 'semi-private': 'Semi-private', private: 'Private' }[c.access];
  const maxYards = Math.max(...c.tees.map((t) => t.totalYards));
  const n = c.holes.length;
  const parts = [`${access} ${n}-hole course in ${c.city}, par ${sum(c.holes.map((h) => h.par))}, playing up to ${maxYards.toLocaleString('en-US')} yards${n === 9 ? ' (play it twice for 18)' : ''}`];
  if (c.architect) parts.push(`designed by ${c.architect}`);
  if (c.yearOpened) parts.push(`dating to ${c.yearOpened}`);
  return parts.join(', ') + '.';
}

export const ogapiSource = (id, checked) => ({ name: 'OpenGolfAPI', url: `${API}/api/v1/courses/${id}`, checked, license: OGAPI_LICENSE });
