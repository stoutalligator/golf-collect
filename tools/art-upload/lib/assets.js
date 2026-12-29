// What the "Course assets" tab needs for one course: its scorecard facts, its painting (the sized copies, and a short
// lived link to the original) and where its hole map file is. Read only. The page draws the maps and collectibles
// itself (assets/course-assets.js).
import { HttpError } from './http.js';
import { must } from './supabase.js';

export async function courseAssets(db, id) {
  const course = must(
    await db.from('courses')
      .select('id, name, city, state, architect, year_opened, course_holes(number, par, handicap), course_tees(name, total_yards, hole_yardages)')
      .eq('id', id).maybeSingle(),
    'course',
  );
  if (!course) throw new HttpError(404, `No course "${id}" in the database`);

  const [art, map] = await Promise.all([
    db.from('course_art').select('version, path, thumb_path').eq('course_id', id).eq('kind', 'hero').maybeSingle(),
    db.from('hole_maps').select('path').eq('course_id', id).maybeSingle(),
  ]);
  const row = must(art, 'course art');
  const mapRow = must(map, 'hole map');

  let hero = null;
  if (row) {
    const url = (bucket, path) => db.storage.from(bucket).getPublicUrl(path).data.publicUrl;
    const files = must(await db.storage.from('art-sources').list(id), 'originals');
    const source = files.find((f) => f.name.startsWith(`v${row.version}.`) && !f.name.endsWith('.json'));
    const original = source
      ? must(await db.storage.from('art-sources').createSignedUrl(`${id}/${source.name}`, 3600), 'original link').signedUrl
      : null;
    hero = {
      full: url('course-art', row.path),
      thumb: url('course-art', row.thumb_path),
      original,
      originalExt: source?.name.split('.').pop() ?? null,
    };
  }

  return {
    id,
    name: course.name,
    city: course.city,
    state: course.state,
    architect: course.architect,
    year: course.year_opened,
    holes: [...course.course_holes].sort((a, b) => a.number - b.number),
    tees: [...course.course_tees]
      .sort((a, b) => b.total_yards - a.total_yards)
      .map((t) => ({ name: t.name, yardages: t.hole_yardages })),
    hero,
    mapUrl: mapRow ? db.storage.from('hole-maps').getPublicUrl(mapRow.path).data.publicUrl : null,
  };
}
