-- The third insert, Course Blueprint: the course's hole map drawn as a plan, with a 1/1 per course like the others.
-- The bonus stays at half of packs, now split three ways. A course with no hole map gives another insert instead, the
-- same way a course with no street does for the sign. Rows match src/data/config/cards.ts.

update public.card_variants set sort_order = 7 where set_id = '2027' and id = 'albatross';
update public.card_variants set sort_order = 6 where set_id = '2027' and id = 'eagle';
update public.card_variants set odds = 17 where set_id = '2027' and id in ('insert-ducks', 'insert-signage');
insert into public.card_variants (set_id, id, name, rarity, odds, sort_order, one_of_one_pct) values
  ('2027', 'insert-blueprint', 'Course Blueprint', 'insert', 16, 5, 1);

create or replace function public.grant_pack_cards(p_pack uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.card_packs;
  v_insert text;
  v_card uuid;
  v_bonus uuid;
  v_street boolean;
  v_map boolean;
begin
  select * into p from public.card_packs where id = p_pack;
  insert into public.course_cards as c (owner_id, course_id, set_id, variant, round_id)
  values (p.owner_id, p.course_id, p.set_id, p.base_variant, p.round_id)
  on conflict (owner_id, course_id, set_id, variant, serial) do update set copies = c.copies + 1
  returning c.id into v_card;

  v_insert := p.insert_variant;
  v_street := exists (select 1 from public.courses co where co.id = p.course_id and co.street is not null);
  v_map := exists (select 1 from public.hole_maps h where h.course_id = p.course_id);
  -- No street, no sign; no map, no blueprint: the first of the set's inserts this course can give comes instead.
  if (v_insert = 'insert-signage' and not v_street) or (v_insert = 'insert-blueprint' and not v_map) then
    select cv.id into v_insert from public.card_variants cv
    where cv.set_id = p.set_id and cv.rarity = 'insert'
      and (cv.id <> 'insert-signage' or v_street) and (cv.id <> 'insert-blueprint' or v_map)
    order by cv.sort_order limit 1;
  end if;
  if v_insert is not null then
    if p.one_of_one then
      -- Nothing comes back when somebody already holds it.
      insert into public.course_cards (owner_id, course_id, set_id, variant, round_id, serial, print_run)
      values (p.owner_id, p.course_id, p.set_id, v_insert, p.round_id, 1, 1)
      on conflict do nothing
      returning id into v_bonus;
    end if;
    if v_bonus is null then
      insert into public.course_cards as c (owner_id, course_id, set_id, variant, round_id)
      values (p.owner_id, p.course_id, p.set_id, v_insert, p.round_id)
      on conflict (owner_id, course_id, set_id, variant, serial) do update set copies = c.copies + 1
      returning c.id into v_bonus;
    end if;
  end if;
  update public.card_packs set card_id = v_card, insert_card_id = v_bonus where id = p_pack;
end;
$$;
revoke all on function public.grant_pack_cards(uuid) from public, anon, authenticated;
