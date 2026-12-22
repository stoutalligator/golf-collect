// OpenStreetMap state extracts from Geofabrik, used by build-hole-maps.mjs (read locally with osmium, so no Overpass
// limits). `downloadExtract(state)` fetches one and checks it against Geofabrik's published size and MD5 before
// moving it into place, so a cut-off download is never used. © OpenStreetMap contributors, ODbL 1.0.
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
export const extractDir = join(root, 'scripts', 'courses', '.cache', 'osm-extract');

/** State (lower-case) → Geofabrik's name for its extract (download.geofabrik.de/north-america/us/<name>-latest.osm.pbf). */
export const EXTRACT_NAMES = {
  al: 'alabama', ak: 'alaska', az: 'arizona', ar: 'arkansas', ca: 'california', co: 'colorado', ct: 'connecticut',
  de: 'delaware', dc: 'district-of-columbia', fl: 'florida', ga: 'georgia', hi: 'hawaii', id: 'idaho', il: 'illinois',
  in: 'indiana', ia: 'iowa', ks: 'kansas', ky: 'kentucky', la: 'louisiana', me: 'maine', md: 'maryland',
  ma: 'massachusetts', mi: 'michigan', mn: 'minnesota', ms: 'mississippi', mo: 'missouri', mt: 'montana',
  ne: 'nebraska', nv: 'nevada', nh: 'new-hampshire', nj: 'new-jersey', nm: 'new-mexico', ny: 'new-york',
  nc: 'north-carolina', nd: 'north-dakota', oh: 'ohio', ok: 'oklahoma', or: 'oregon', pa: 'pennsylvania',
  ri: 'rhode-island', sc: 'south-carolina', sd: 'south-dakota', tn: 'tennessee', tx: 'texas', ut: 'utah',
  vt: 'vermont', va: 'virginia', wa: 'washington', wv: 'west-virginia', wi: 'wisconsin', wy: 'wyoming',
};

export const extractFor = (state) => join(extractDir, `${EXTRACT_NAMES[state.toLowerCase()]}-latest.osm.pbf`);
const urlFor = (state) => `https://download.geofabrik.de/north-america/us/${EXTRACT_NAMES[state.toLowerCase()]}-latest.osm.pbf`;

const md5Of = async (file) => {
  const hash = createHash('md5');
  await pipeline(createReadStream(file), hash);
  return hash.digest('hex');
};

/**
 * Downloads a state's extract unless one newer than `maxAgeDays` is already on disk. Returns its path.
 * Throws (leaving any existing extract untouched) if the download is cut short or the MD5 doesn't match.
 */
export async function downloadExtract(state, { maxAgeDays = 14, log = console.log } = {}) {
  if (!EXTRACT_NAMES[state.toLowerCase()]) throw new Error(`No Geofabrik extract name for ${state}`);
  const file = extractFor(state);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < maxAgeDays * 86400000) {
    log(`Extract for ${state.toUpperCase()} is recent; keeping ${file}`);
    return file;
  }
  mkdirSync(extractDir, { recursive: true });
  const url = urlFor(state);
  const expectedMd5 = (await fetchText(`${url}.md5`)).trim().split(/\s+/)[0];

  const size = await downloadWithResume(url, file, { log, md5: expectedMd5 });
  log(`Downloaded ${url} (${(size / 1048576).toFixed(0)} MB, MD5 ok)`);
  return file;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** A small file (the .md5): a dropped connection waits and retries rather than ending the state. */
async function fetchText(url, attempts = 6) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      if (attempt >= attempts) throw e;
      await sleep(Math.min(60000, 5000 * 2 ** (attempt - 1)));
    }
  }
}

/**
 * Downloads `url` to `file`. A dropped connection doesn't restart a large file: the partial `${file}.part` is kept and
 * the next attempt asks the server for the rest (HTTP Range). The part is checked (size, and MD5 if given) before it
 * replaces `file`, so a bad download never overwrites a good one. Throws after `attempts` failed tries. Returns the size.
 */
export async function downloadWithResume(url, file, { log = console.log, md5 = null, attempts = 6, backoffMs = 5000 } = {}) {
  const part = `${file}.part`;
  const partSize = () => (existsSync(part) ? statSync(part).size : 0);
  let total = 0;
  for (let attempt = 1; ; attempt++) {
    try {
      const have = partSize();
      const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {} });
      // 416 after a resume means the part already holds the whole file (the cut came at the very end).
      if (res.status === 416 && have) { total = have; break; }
      if (!res.ok || !res.body) throw new Error(`${url}: HTTP ${res.status}`);
      const resumed = res.status === 206;
      total = resumed
        ? Number(res.headers.get('content-range')?.split('/')[1])
        : Number(res.headers.get('content-length'));
      await pipeline(Readable.fromWeb(res.body), createWriteStream(part, { flags: resumed ? 'a' : 'w' }));
      break;
    } catch (e) {
      if (attempt >= attempts) throw e;
      const cause = e.cause ? ` (${e.cause.code ?? e.cause.message ?? e.cause})` : '';
      const wait = Math.min(60000, backoffMs * 2 ** (attempt - 1));
      log(`Download cut off at ${partSize()} bytes: ${e.message}${cause}; resuming in ${wait / 1000}s`);
      await sleep(wait);
    }
  }

  const size = partSize();
  if (total && size !== total) { rmSync(part, { force: true }); throw new Error(`${url}: got ${size} of ${total} bytes`); }
  if (md5) {
    const actual = await md5Of(part);
    if (actual !== md5) { rmSync(part, { force: true }); throw new Error(`${url}: MD5 ${actual} ≠ ${md5}`); }
  }
  renameSync(part, file);
  return size;
}

// CLI: node scripts/courses/extracts.mjs VA [MD …]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const s of process.argv.slice(2)) await downloadExtract(s, { maxAgeDays: 0 });
}
