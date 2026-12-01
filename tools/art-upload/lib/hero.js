// Course hero upload, the same steps as scripts/art/upload-hero.mjs (see docs/plan/course-art-storage.md):
// size → upload to the public `course-art` bucket → keep the original (and credit) in private `art-sources` →
// upsert `course_art` → remove older versions. The app reads course_art at launch, so no build is needed.
import sharp from 'sharp';
import { HttpError } from './http.js';
import { fetchAll, must } from './supabase.js';

const PUBLIC = 'course-art';
const SOURCES = 'art-sources';
const FULL = { width: 1290, height: 860 };
const THUMB = { width: 600, height: 400 };

export const ACCEPTED = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Centre-crops to 3:2 and strips metadata (sharp drops EXIF/GPS unless asked to keep it). */
export async function sizeHero(buffer) {
  const oriented = sharp(buffer, { failOn: 'error' }).rotate();
  const fit = { fit: 'cover', position: 'centre' };
  const full = await oriented.clone().resize(FULL.width, FULL.height, fit)
    .jpeg({ quality: 85, progressive: true, mozjpeg: true }).toBuffer();
  const thumb = await oriented.clone().resize(THUMB.width, THUMB.height, fit)
    .jpeg({ quality: 80, progressive: true, mozjpeg: true }).toBuffer();
  return { full, thumb, ...FULL };
}

export async function uploadHero(db, { courseId, buffer, mimeType, credit }) {
  const course = must(await db.from('courses').select('id, name').eq('id', courseId).maybeSingle(), 'course lookup');
  if (!course) throw new HttpError(404, `No course "${courseId}" in the database`);

  const row = must(
    await db.from('course_art').select('version').eq('course_id', courseId).eq('kind', 'hero').maybeSingle(),
    'course_art lookup',
  );
  const version = (row?.version ?? 0) + 1;

  let sized;
  try {
    sized = await sizeHero(buffer);
  } catch {
    throw new HttpError(400, 'That file is not an image sharp can read (use JPEG, PNG or WebP)');
  }

  const path = `heroes/${courseId}/v${version}.jpg`;
  const thumbPath = `heroes/${courseId}/v${version}-thumb.jpg`;
  const put = async (bucket, p, body, contentType) =>
    must(await db.storage.from(bucket).upload(p, body, { contentType, cacheControl: '31536000', upsert: true }), `upload ${bucket}/${p}`);

  await put(PUBLIC, path, sized.full, 'image/jpeg');
  await put(PUBLIC, thumbPath, sized.thumb, 'image/jpeg');

  const ext = ACCEPTED[mimeType] ?? 'jpg';
  await put(SOURCES, `${courseId}/v${version}.${ext}`, buffer, mimeType);
  if (credit) {
    const json = JSON.stringify({ courseId, version, credit, uploaded: new Date().toISOString().slice(0, 10) }, null, 2);
    await put(SOURCES, `${courseId}/v${version}.json`, Buffer.from(json), 'application/json');
  }

  must(await db.from('course_art').upsert({
    course_id: courseId,
    kind: 'hero',
    version,
    path,
    thumb_path: thumbPath,
    width: sized.width,
    height: sized.height,
    updated_at: new Date().toISOString(),
  }), 'course_art upsert');

  // Phones now ask for the new URL, so older public versions can go (originals stay in art-sources).
  const listed = must(await db.storage.from(PUBLIC).list(`heroes/${courseId}`), 'list old versions');
  const stale = listed.map((f) => `heroes/${courseId}/${f.name}`).filter((p) => p !== path && p !== thumbPath);
  if (stale.length) must(await db.storage.from(PUBLIC).remove(stale), 'remove old versions');

  return { courseId, courseName: course.name, version, removed: stale.length };
}

/** Every course, with whether it already has a hero. */
export async function courseList(db) {
  const courses = await fetchAll(
    () => db.from('courses').select('id, name, city, state').order('name'),
    'courses',
  );
  const heroes = new Set(
    (await fetchAll(() => db.from('course_art').select('course_id').eq('kind', 'hero'), 'course_art'))
      .map((r) => r.course_id),
  );
  return courses.map((c) => ({ ...c, hero: heroes.has(c.id) }));
}
