-- Side games: skins, Stableford, 1 v 1 match, nines and Nassau, layered on a group's normal rounds (one per group).
-- A new table rather than more formats on side_matches, so phones on an older version aren't handed rows they can't
-- read. Scores aren't stored here: the app works each game out from the group's hole scores.
create table public.side_games (
  group_key   uuid primary key,                       -- roundGroupKey: rounds.group_id, or a solo round's id
  game        text not null check (game in ('skins', 'stableford', 'match', 'nines', 'nassau')),
  basis       text not null default 'gross' check (basis in ('gross', 'net')),
  players     uuid[] not null,                        -- a 2v2 Nassau lists one team, then the other
  created_by  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint side_games_players check (
    cardinality(players) between 2 and 4
    and (game <> 'match' or cardinality(players) = 2)
    and (game <> 'nines' or cardinality(players) = 3)
    and (game <> 'nassau' or cardinality(players) in (2, 4))
  )
);

alter table public.side_games enable row level security;

-- Same rules as side matches: visible with the group's rounds; the group's players set it up or change it while a
-- round is still in progress.
create policy "side game visible with the group" on public.side_games for select to authenticated
  using (exists (select 1 from public.rounds r where coalesce(r.group_id, r.id) = group_key and public.can_view_round(r.id)));
create policy "group players add a side game" on public.side_games for insert to authenticated
  with check (public.can_edit_side_match(group_key));
create policy "group players change a side game while playing" on public.side_games for update to authenticated
  using (public.can_edit_side_match(group_key)) with check (public.can_edit_side_match(group_key));
create policy "group players remove a side game while playing" on public.side_games for delete to authenticated
  using (public.can_edit_side_match(group_key));

grant select, insert, update, delete on public.side_games to authenticated, service_role;

-- Starting one is Premium; joining, playing and changing it aren't.
create function public.require_premium_side_game() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_premium(auth.uid()) then
    raise exception 'Premium is needed to start a side game' using errcode = 'P0001', hint = 'premium';
  end if;
  return new;
end;
$$;
create trigger side_games_require_premium before insert on public.side_games
  for each row execute function public.require_premium_side_game();
