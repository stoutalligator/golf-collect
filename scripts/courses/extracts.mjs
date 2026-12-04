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
  const md5Res = await fetch(`${url}.md5`);
  if (!md5Res.ok) throw new Error(`${url}.md5: HTTP ${md5Res.status}`);
  const expectedMd5 = (await md5Res.text()).trim().split(/\s+/)[0];

  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`${url}: HTTP ${res.status}`);
  const expectedSize = Number(res.headers.get('content-length'));
  const part = `${file}.part`;
  rmSync(part, { force: true });
  await pipeline(Readable.fromWeb(res.body), createWriteStream(part));

  const size = statSync(part).size;
  if (expectedSize && size !== expectedSize) { rmSync(part, { force: true }); throw new Error(`${url}: got ${size} of ${expectedSize} bytes`); }
  const md5 = await md5Of(part);
  if (md5 !== expectedMd5) { rmSync(part, { force: true }); throw new Error(`${url}: MD5 ${md5} ≠ ${expectedMd5}`); }
  renameSync(part, file);
  log(`Downloaded ${url} (${(size / 1048576).toFixed(0)} MB, MD5 ok)`);
  return file;
}

// CLI: node scripts/courses/extracts.mjs VA [MD …]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  for (const s of process.argv.slice(2)) await downloadExtract(s, { maxAgeDays: 0 });
}
