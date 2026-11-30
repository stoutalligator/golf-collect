-- Hole maps served from Storage instead of bundled into the app (docs/plan/hole-maps.md).
--   hole-maps  public bucket: one JSON file per course (<course id>/<content hash>.json), built from OpenStreetMap
--              shapes (ODbL) by scripts/courses/build-hole-maps.mjs --upload. A changed map gets a new path, so phones
--              never keep a stale copy.
-- The hole_maps table says which courses have a map (the app shows Map buttons only for these). It's read with the
-- course index at launch; the file itself downloads the first time a course's map is opened and stays on the phone.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hole-maps', 'hole-maps', true, 2097152, array['application/json'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create table public.hole_maps (
  course_id  text primary key references public.courses (id) on delete cascade,
  path       text not null,                    -- in the hole-maps bucket
  holes      smallint not null check (holes in (9, 18)),
  bytes      integer,
  built_on   date not null,
  updated_at timestamptz not null default now()
);

alter table public.hole_maps enable row level security;

-- Anyone can read it (it only lists public files); only the service role writes (the build script).
create policy "hole maps are public" on public.hole_maps for select to anon, authenticated using (true);
grant select on public.hole_maps to anon, authenticated;
grant all on public.hole_maps to service_role;
