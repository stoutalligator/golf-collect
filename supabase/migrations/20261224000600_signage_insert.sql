-- The second insert, Signage Series: a street sign with the road the course is on. Half of packs now have a bonus,
-- split evenly between the two inserts. A course with no street on file gives the duck instead.
-- Rows match src/data/config/cards.ts.

alter table public.courses add column street text;

update public.card_variants set sort_order = 6 where set_id = '2027' and id = 'albatross';
update public.card_variants set sort_order = 5 where set_id = '2027' and id = 'eagle';
update public.card_variants set odds = 25 where set_id = '2027' and id = 'insert-ducks';
insert into public.card_variants (set_id, id, name, rarity, odds, sort_order) values
  ('2027', 'insert-signage', 'Signage Series', 'insert', 25, 4);

create or replace function public.claim_course_cards() returns setof public.course_cards
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r record;
  s record;
  v_variant text;
  v_insert text;
  card public.course_cards;
  bonus public.course_cards;
begin
  if me is null then return; end if;
  -- Two phones claiming at once would otherwise both roll the same round.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  for r in
    select rd.id, rd.course_id, rd.played_on
    from public.rounds rd
    where rd.owner_id = me
      and rd.kind = 'course' and rd.course_id is not null
      and rd.status = 'complete' and rd.format = 'individual'
      and rd.import_source is null
      and rd.completed_at is not null
      and rd.completed_at >= rd.created_at
      and rd.completed_at - rd.created_at <= interval '12 hours'
      and now() - rd.completed_at <= interval '7 days'
      -- created on its play date, in the player's own day
      and rd.played_on = ((rd.created_at at time zone 'UTC') + make_interval(mins => coalesce(rd.created_tz_offset_min, 0)))::date
      and (select count(*) from public.hole_scores hs join public.round_players rp on rp.id = hs.round_player_id
           where rp.round_id = rd.id and rp.is_owner) >= 9
    order by rd.completed_at, rd.id
  loop
    for s in select cs.id from public.card_sets cs where r.played_on between cs.starts_on and cs.ends_on order by cs.starts_on, cs.id loop
      continue when exists (select 1 from public.card_packs p where p.round_id = r.id and p.set_id = s.id);
      v_variant := public.roll_card_variant(s.id);
      continue when v_variant is null;
      insert into public.course_cards as c (owner_id, course_id, set_id, variant, round_id)
      values (me, r.course_id, s.id, v_variant, r.id)
      on conflict (owner_id, course_id, set_id, variant) do update set copies = c.copies + 1
      returning * into card;
      bonus := null;
      v_insert := public.roll_card_insert(s.id);
      -- No street, no sign: the set's other insert comes instead.
      if v_insert = 'insert-signage' and not exists (select 1 from public.courses co where co.id = r.course_id and co.street is not null) then
        select cv.id into v_insert from public.card_variants cv
        where cv.set_id = s.id and cv.rarity = 'insert' and cv.id <> 'insert-signage' order by cv.sort_order limit 1;
      end if;
      if v_insert is not null then
        insert into public.course_cards as c (owner_id, course_id, set_id, variant, round_id)
        values (me, r.course_id, s.id, v_insert, r.id)
        on conflict (owner_id, course_id, set_id, variant) do update set copies = c.copies + 1
        returning * into bonus;
      end if;
      insert into public.card_packs (owner_id, course_id, set_id, round_id, card_id, insert_card_id)
      values (me, r.course_id, s.id, r.id, card.id, bonus.id);
      return next card;
      if bonus.id is not null then return next bonus; end if;
    end loop;
  end loop;
end;
$$;
