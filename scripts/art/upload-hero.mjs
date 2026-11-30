// Upload course heroes to Supabase Storage (docs/plan/course-art-storage.md). No app build or update needed:
// phones pick a new hero up on their next launch.
//
//   npm run art:upload -- <course-id> <painting> [--credit "Painted from a photo by …, used with permission"]
//   npm run art:upload -- --bundled      move any heroes still bundled in assets/art/courses/<id>/hero.* to Storage
//
// For each hero: sizes it (scripts/art/size-hero.py → full 1290×860 + 600×400 thumbnail), uploads both to the public
// `course-art` bucket at a new version (heroes/<id>/v<n>.jpg), keeps the original and its credit in the private
// `art-sources` bucket, records it in `course_art`, removes the older versions, and updates src/art/remote-art.json
// (the repo's record, which the app also ships with). A bundled copy of the hero is deleted afterwards; run
// `npm run art:sync` when this finishes so the app stops bundling it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { createClient } = require('@supabase/supabase-js');

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const manifestFile = join(root, 'src', 'art', 'remote-art.json');
const coursesArt = join(root, 'assets', 'art', 'courses');
const PUBLIC = 'course-art';
const SOURCES = 'art-sources';
const CONTENT = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Needs EXPO_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env');
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args.splice(i, 2)[1] : undefined;
};
const credit = flag('--credit');
const bundled = args.includes('--bundled');

const manifest = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, 'utf8')) : { heroes: {} };
const saveManifest = () => {
  const heroes = Object.fromEntries(Object.entries(manifest.heroes).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(manifestFile, JSON.stringify({
    _readme: 'Course heroes served from Supabase Storage (bucket course-art). Written by `npm run art:upload`; do not edit by hand. The app builds each URL from the id and version, and also reads the course_art table at launch so heroes uploaded after this build still show.',
    heroes,
  }, null, 2) + '\n');
};

const must = (res, what) => {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return res.data;
};

async function uploadHero(courseId, source) {
  if (!existsSync(source)) throw new Error(`No file at ${source}`);
  const course = must(await db.from('courses').select('id, name').eq('id', courseId).maybeSingle(), 'course lookup');
  if (!course) throw new Error(`No course "${courseId}" in the database (check the id, or import the course first)`);

  const row = must(await db.from('course_art').select('version').eq('course_id', courseId).eq('kind', 'hero').maybeSingle(), 'course_art lookup');
  const version = Math.max(row?.version ?? 0, manifest.heroes[courseId]?.version ?? 0) + 1;

  const work = mkdtempSync(join(tmpdir(), 'hero-'));
  try {
    const full = join(work, 'full.jpg');
    const thumb = join(work, 'thumb.jpg');
    const [width, height] = execFileSync('python', [join(root, 'scripts', 'art', 'size-hero.py'), source, full, thumb], { encoding: 'utf8' })
      .trim().split(/\s+/).map(Number);

    const path = `heroes/${courseId}/v${version}.jpg`;
    const thumbPath = `heroes/${courseId}/v${version}-thumb.jpg`;
    const put = async (bucket, p, file, contentType) =>
      must(await db.storage.from(bucket).upload(p, readFileSync(file), { contentType, cacheControl: '31536000', upsert: true }), `upload ${bucket}/${p}`);
    await put(PUBLIC, path, full, 'image/jpeg');
    await put(PUBLIC, thumbPath, thumb, 'image/jpeg');

    const ext = extname(source).toLowerCase();
    await put(SOURCES, `${courseId}/v${version}${ext}`, source, CONTENT[ext] ?? 'application/octet-stream');
    if (credit) {
      const creditFile = join(work, 'credit.json');
      writeFileSync(creditFile, JSON.stringify({ courseId, version, credit, uploaded: new Date().toISOString().slice(0, 10) }, null, 2));
      await put(SOURCES, `${courseId}/v${version}.json`, creditFile, 'application/json');
    }

    must(await db.from('course_art').upsert({
      course_id: courseId, kind: 'hero', version, path, thumb_path: thumbPath, width, height, updated_at: new Date().toISOString(),
    }), 'course_art upsert');

    // Older versions: phones now ask for the new URL, so the old images can go (originals stay in art-sources).
    const listed = must(await db.storage.from(PUBLIC).list(`heroes/${courseId}`), 'list old versions');
    const stale = listed.map((f) => `heroes/${courseId}/${f.name}`).filter((p) => p !== path && p !== thumbPath);
    if (stale.length) must(await db.storage.from(PUBLIC).remove(stale), 'remove old versions');

    manifest.heroes[courseId] = { version, width, height };
    saveManifest();
    console.log(`✓ ${courseId} (${course.name}) → v${version}${stale.length ? `, removed ${stale.length} old file(s)` : ''}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** The bundled copy of a course's hero, if there is one. */
const bundledHero = (courseId) => {
  const dir = join(coursesArt, courseId);
  if (!existsSync(dir)) return undefined;
  const f = readdirSync(dir).find((n) => /^hero\.(png|jpe?g|webp)$/i.test(n));
  return f ? join(dir, f) : undefined;
};

const removeBundled = (courseId) => {
  const file = bundledHero(courseId);
  if (!file) return false;
  rmSync(file);
  const dir = dirname(file);
  if (!readdirSync(dir).length) rmSync(dir, { recursive: true });
  return true;
};

let failed = 0;
if (bundled) {
  const ids = existsSync(coursesArt) ? readdirSync(coursesArt).filter((id) => bundledHero(id)) : [];
  if (!ids.length) console.log('No bundled course heroes left.');
  for (const id of ids) {
    try {
      await uploadHero(id, bundledHero(id));
      removeBundled(id);
    } catch (e) {
      failed++;
      console.error(`✗ ${id}: ${e.message}`);
    }
  }
} else {
  const [courseId, file] = args;
  if (!courseId || !file) {
    console.error('Usage: npm run art:upload -- <course-id> <painting> [--credit "…"]   |   npm run art:upload -- --bundled');
    process.exit(1);
  }
  try {
    await uploadHero(courseId, file);
    if (removeBundled(courseId)) console.log(`Removed the bundled copy of ${courseId}'s hero.`);
  } catch (e) {
    failed++;
    console.error(`✗ ${courseId}: ${e.message}`);
  }
}
console.log('Run `npm run art:sync` so the app stops bundling any removed hero.');
process.exit(failed ? 1 : 0);
