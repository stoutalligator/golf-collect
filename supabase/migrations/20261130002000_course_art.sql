-- Course art served from Storage instead of bundled into the app (docs/plan/course-art-storage.md).
--   course-art   public bucket: the sized images phones download (heroes/<course id>/v<n>.jpg and v<n>-thumb.jpg).
--                Paths are versioned, so a repaint gets a new URL and phones never show a stale cached copy.
--   art-sources  private bucket: the original paintings and their photo credits (service role only).
-- Both are written only by `npm run art:upload` with the service-role key; the repo record is src/art/remote-art.json.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-art', 'course-art', true, 2097152, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit)
values ('art-sources', 'art-sources', false, 52428800)
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit;

-- Which courses have their own art, loaded with the course index at launch (one row per course and kind).
create table public.course_art (
  course_id   text not null references public.courses (id) on delete cascade,
  kind        text not null default 'hero' check (kind in ('hero')),
  version     integer not null check (version > 0),
  path        text not null,                 -- full size, in the course-art bucket
  thumb_path  text not null,                 -- small copy for cards and lists
  width       integer,
  height      integer,
  updated_at  timestamptz not null default now(),
  primary key (course_id, kind)
);

alter table public.course_art enable row level security;

-- Anyone can read it (it only says which public images exist); nobody but the service role writes.
create policy "course art is public" on public.course_art for select to anon, authenticated using (true);
grant select on public.course_art to anon, authenticated;
