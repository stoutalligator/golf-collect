-- Push your friends when you finish a round, with your score: "Dana finished a round" / "Keney Park: 84 (+12)".
--
-- Sent once per round (rounds.friends_notified_at), only when
--   * the round is complete and every hole being played has a score (the last hole's score can land a moment after
--     the status flips, so this runs from both the rounds and the hole_scores triggers);
--   * it's shared with friends (not private), not imported from another app and not a scramble (team scores count
--     for nothing personal);
--   * it was played today or yesterday (so logging an old round after the fact doesn't ping everyone).
-- It goes to the owner's accepted friends who weren't in the round. Rounds that are already complete are marked as
-- notified here, so turning this on sends nothing for history.
-- A push is best-effort: any failure is swallowed so it can never block the write that caused it.

alter table public.rounds add column friends_notified_at timestamptz;
update public.rounds set friends_notified_at = now() where status = 'complete';

create function public.notify_friends_of_round(r uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  rd record; slot uuid; played int; strokes int; par int; course text; diff text; title text; f uuid;
begin
  select * into rd from public.rounds
   where id = r and status = 'complete' and friends_notified_at is null
     and visibility = 'friends' and import_source is null and format <> 'scramble'
     and played_on >= (now() - interval '2 days')::date;
  if rd.id is null then return; end if;

  select id into slot from public.round_players where round_id = r and is_owner;
  if slot is null then return; end if;
  select count(*), sum(s.strokes) into played, strokes
    from public.hole_scores s where s.round_player_id = slot and s.hole_number = any (rd.hole_numbers);
  if played <> array_length(rd.hole_numbers, 1) then return; end if;

  -- Claim it, so two saves at once (or a later edit) can't send it twice.
  update public.rounds set friends_notified_at = now() where id = r and friends_notified_at is null;
  if not found then return; end if;

  if rd.sim_course_id is not null then
    select c.name, (select sum((h ->> 'par')::int) from jsonb_array_elements(c.holes) h where (h ->> 'number')::int = any (rd.hole_numbers))
      into course, par from public.sim_courses c where c.id = rd.sim_course_id;
  else
    select c.name, (select sum(h.par) from public.course_holes h where h.course_id = c.id and h.number = any (rd.hole_numbers))
      into course, par from public.courses c where c.id = rd.course_id;
  end if;
  diff := case when par is null then '' when strokes = par then ' (E)' when strokes > par then ' (+' || (strokes - par) || ')' else ' (-' || (par - strokes) || ')' end;
  title := public.display_name(rd.owner_id) || ' finished a round' || case when rd.kind = 'sim' then ' on the simulator' else '' end;

  for f in
    select case when fr.requester_id = rd.owner_id then fr.addressee_id else fr.requester_id end
      from public.friendships fr
     where fr.status = 'accepted' and (fr.requester_id = rd.owner_id or fr.addressee_id = rd.owner_id)
  loop
    if exists (select 1 from public.round_players p where p.round_id = r and p.profile_id = f) then continue; end if;
    perform public.send_push(f, title, coalesce(course, 'A round') || ': ' || strokes || diff, '/round/' || r);
  end loop;
exception when others then
  raise warning 'notify_friends_of_round failed: %', sqlerrm;
end;
$$;
revoke all on function public.notify_friends_of_round(uuid) from public, anon, authenticated;

create function public.push_round_finished_to_friends() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'complete' and (tg_op = 'INSERT' or old.status <> 'complete') then
    perform public.notify_friends_of_round(new.id);
  end if;
  return new;
exception when others then return new;
end;
$$;
create trigger rounds_friends_push after insert or update of status on public.rounds
  for each row execute function public.push_round_finished_to_friends();

create function public.push_score_to_friends() returns trigger
language plpgsql security definer set search_path = '' as $$
declare rid uuid;
begin
  select round_id into rid from public.round_players where id = new.round_player_id;
  if rid is not null then perform public.notify_friends_of_round(rid); end if;
  return new;
exception when others then return new;
end;
$$;
create trigger hole_scores_friends_push after insert or update on public.hole_scores
  for each row execute function public.push_score_to_friends();
