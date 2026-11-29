-- Side matches: a 2v2 best-ball game layered on a group's normal rounds (one per group). Scores aren't stored here:
-- the app works the match out from the group's hole scores. Individual rounds, stats and handicaps are untouched.
create table public.side_matches (
  group_key   uuid primary key,                       -- roundGroupKey: rounds.group_id, or a solo round's id
  format      text not null default 'match' check (format in ('match', 'stroke')),
  basis       text not null default 'gross' check (basis in ('gross', 'net')),
  team_a      uuid[] not null check (array_length(team_a, 1) = 2),
  team_b      uuid[] not null check (array_length(team_b, 1) = 2),
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.side_matches enable row level security;

-- Anyone who can see one of the group's rounds can see its side match.
create policy "side match visible with the group" on public.side_matches for select to authenticated
  using (exists (select 1 from public.rounds r where coalesce(r.group_id, r.id) = group_key and public.can_view_round(r.id)));

-- Players in the group set it up or change it, but only while a round in the group is still in progress.
create function public.can_edit_side_match(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select public.in_round_group(gid)
    and exists (select 1 from public.rounds r where coalesce(r.group_id, r.id) = gid and r.status = 'active');
$$;
grant execute on function public.can_edit_side_match(uuid) to authenticated, service_role;

create policy "group players add a side match" on public.side_matches for insert to authenticated
  with check (public.can_edit_side_match(group_key));
create policy "group players change it while playing" on public.side_matches for update to authenticated
  using (public.can_edit_side_match(group_key)) with check (public.can_edit_side_match(group_key));
create policy "group players remove it while playing" on public.side_matches for delete to authenticated
  using (public.can_edit_side_match(group_key));

grant select, insert, update, delete on public.side_matches to authenticated;
