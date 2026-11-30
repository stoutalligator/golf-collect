-- Course data reports: a player flags something off on a course (par, yardage, tees, ratings…) from the course page.
-- Players can file reports and read their own; only the service role (npm run db:reports) sees and resolves them all.
-- Fixes still go through the research pipeline (scripts/courses → npm run db:import-courses), never edits in place.
create table public.course_reports (
  id          uuid primary key default gen_random_uuid(),
  course_id   text not null references public.courses (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null default auth.uid(),
  kind        text not null check (kind in ('par', 'yardage', 'tees', 'rating', 'stroke_index', 'location', 'details', 'other')),
  tee_id      text,
  hole        smallint check (hole between 1 and 18),
  message     text not null check (char_length(btrim(message)) between 1 and 1000),
  status      text not null default 'open' check (status in ('open', 'fixed', 'confirmed', 'wont_fix', 'duplicate')),
  resolution  text,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);

create index course_reports_open on public.course_reports (created_at) where status = 'open';
create index course_reports_course on public.course_reports (course_id);

alter table public.course_reports enable row level security;

create policy "file a report as yourself" on public.course_reports
  for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and resolution is null and resolved_at is null);

create policy "read your own reports" on public.course_reports
  for select to authenticated
  using (reporter_id = auth.uid());

-- Keep it a feedback channel, not a firehose: at most 20 reports a day per player.
create function public.course_reports_rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.course_reports r
      where r.reporter_id = new.reporter_id and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve sent a lot of reports today. Thanks! Try again tomorrow.';
  end if;
  return new;
end;
$$;

create trigger course_reports_rate_limit before insert on public.course_reports
  for each row execute function public.course_reports_rate_limit();
