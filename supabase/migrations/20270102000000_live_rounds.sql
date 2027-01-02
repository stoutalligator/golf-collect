-- Live rounds: friends hear when you tee off, and can follow a round in progress hole by hole.
--
-- Both are sent from one trigger, on a hole score landing on the round owner's own card while the round is active:
--   * "Dana teed off", once per round (rounds.friends_live_notified_at), to accepted friends who aren't in the round
--     (tagged friends already get "teed off with you"). The first saved hole, not the round's creation, so a round
--     started by accident tells nobody.
--   * hole alerts to the round's followers (round_follows): every hole, or only big moments (birdie or better,
--     double bogey or worse). Once per hole (round_hole_alerts), so correcting a score doesn't send it again.
-- Only rounds shared with friends, not imported, not scrambles, being played today. A push is best-effort: any
-- failure is swallowed so it can never block the score being saved.

alter table public.rounds add column friends_live_notified_at timestamptz;
update public.rounds set friends_live_notified_at = now();

create table public.round_follows (
  round_id    uuid not null references public.rounds (id) on delete cascade,
  profile_id  uuid not null references public.profiles (id) on delete cascade,
  level       text not null check (level in ('big', 'all')),
  created_at  timestamptz not null default now(),
  primary key (round_id, profile_id)
);
alter table public.round_follows enable row level security;
create policy "own follows" on public.round_follows for all to authenticated
  using (profile_id = auth.uid())
  with check (profile_id = auth.uid() and public.can_view_round(round_id));
grant select, insert, update, delete on public.round_follows to authenticated;
grant all on public.round_follows to service_role;

-- Holes already announced. Only the trigger reads or writes it (no policies).
create table public.round_hole_alerts (
  round_id    uuid not null references public.rounds (id) on delete cascade,
  hole_number int not null,
  primary key (round_id, hole_number)
);
alter table public.round_hole_alerts enable row level security;
grant all on public.round_hole_alerts to service_role;

create function public.push_live_score() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  rd record; course text; who text; hole_par int; total int; total_par int; thru int;
  diff int; line text; standing text; f uuid; fol record;
begin
  select r.* into rd from public.rounds r
    join public.round_players p on p.round_id = r.id
   where p.id = new.round_player_id and p.is_owner
     and r.status = 'active' and r.visibility = 'friends' and r.import_source is null and r.format <> 'scramble'
     and r.created_at > now() - interval '12 hours'
     and r.played_on >= ((now() at time zone 'utc') + make_interval(mins => coalesce(r.created_tz_offset_min, 0)))::date - 1
     and new.hole_number = any (r.hole_numbers);
  if rd.id is null then return new; end if;

  if rd.sim_course_id is not null then
    select c.name into course from public.sim_courses c where c.id = rd.sim_course_id;
  else
    select c.name into course from public.courses c where c.id = rd.course_id;
  end if;
  course := coalesce(course, 'The course');
  who := public.display_name(rd.owner_id);

  -- Claim it, so two holes saved at once can't send it twice.
  update public.rounds set friends_live_notified_at = now() where id = rd.id and friends_live_notified_at is null;
  if found then
    for f in
      select case when fr.requester_id = rd.owner_id then fr.addressee_id else fr.requester_id end
        from public.friendships fr
       where fr.status = 'accepted' and (fr.requester_id = rd.owner_id or fr.addressee_id = rd.owner_id)
    loop
      if exists (select 1 from public.round_players p where p.round_id = rd.id and p.profile_id = f) then continue; end if;
      perform public.send_push(f, who || ' teed off' || case when rd.kind = 'sim' then ' on the simulator' else '' end,
        course || '. Tap to follow along.', '/round/' || rd.id);
    end loop;
  end if;

  insert into public.round_hole_alerts (round_id, hole_number) values (rd.id, new.hole_number) on conflict do nothing;
  if not found then return new; end if;
  if not exists (select 1 from public.round_follows x where x.round_id = rd.id) then return new; end if;

  -- Par for this hole, and the running score over the holes entered so far.
  if rd.sim_course_id is not null then
    select (h ->> 'par')::int into hole_par from public.sim_courses c, jsonb_array_elements(c.holes) h
     where c.id = rd.sim_course_id and (h ->> 'number')::int = new.hole_number;
    select count(*), sum(s.strokes), sum((h ->> 'par')::int) into thru, total, total_par
      from public.hole_scores s
      join public.sim_courses c on c.id = rd.sim_course_id
      cross join lateral jsonb_array_elements(c.holes) h
     where s.round_player_id = new.round_player_id and (h ->> 'number')::int = s.hole_number;
  else
    select h.par into hole_par from public.course_holes h where h.course_id = rd.course_id and h.number = new.hole_number;
    select count(*), sum(s.strokes), sum(h.par) into thru, total, total_par
      from public.hole_scores s
      join public.course_holes h on h.course_id = rd.course_id and h.number = s.hole_number
     where s.round_player_id = new.round_player_id;
  end if;
  if hole_par is null then return new; end if;

  diff := new.strokes - hole_par;
  line := case
    when new.strokes = 1 then who || ' aced hole ' || new.hole_number || '. A hole in one!'
    when diff <= -3 then who || ' made an albatross on ' || new.hole_number || '. Unreal.'
    when diff = -2 then who || ' eagled ' || new.hole_number || '!'
    when diff = -1 then who || ' birdied ' || new.hole_number || '.'
    when diff = 0 then who || ' parred ' || new.hole_number || '.'
    when diff = 1 then who || ' bogeyed ' || new.hole_number || '.'
    when diff = 2 then who || ' made a double bogey on ' || new.hole_number || '. Oof.'
    when diff = 3 then who || ' made a triple bogey on ' || new.hole_number || '. Yikes.'
    else who || ' carded a ' || new.strokes || ' on ' || new.hole_number || '. Let’s not talk about it.'
  end;
  standing := case when total = total_par then 'E' when total > total_par then '+' || (total - total_par) else '-' || (total_par - total) end
    || ' thru ' || thru;

  for fol in
    select x.profile_id from public.round_follows x
     where x.round_id = rd.id
       and (x.level = 'all' or new.strokes = 1 or diff <= -1 or diff >= 2)
       and (public.are_friends(rd.owner_id, x.profile_id)
         or exists (select 1 from public.round_players p where p.round_id = rd.id and p.profile_id = x.profile_id))
  loop
    perform public.send_push(fol.profile_id, course || ' · ' || standing, line, '/round/' || rd.id);
  end loop;
  return new;
exception when others then
  raise warning 'push_live_score failed: %', sqlerrm;
  return new;
end;
$$;
revoke all on function public.push_live_score() from public, anon, authenticated;

create trigger hole_scores_live_push after insert or update on public.hole_scores
  for each row execute function public.push_live_score();
