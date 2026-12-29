-- 1/1 inserts, and deleting a round takes back what it earned (docs/plan/trading-cards.md).
--
-- Each course has one 1/1 per numbered insert per set. It doesn't change the insert odds: once an insert is rolled, a
-- second roll (card_variants.one_of_one_pct) decides whether it's the 1/1, and if that course's is already held the
-- regular insert comes instead. A numbered card is its own row (serial of print_run), so numbered runs need no redesign.
--
-- A pack now remembers its rolls. Deleting its round removes the cards but keeps the pack, hidden: the next round
-- played that same day gets the same rolls (at its own course) instead of new ones, so deleting never buys a re-roll.

alter table public.course_cards add column serial integer;
alter table public.course_cards add column print_run integer;
alter table public.course_cards add constraint course_cards_numbered
  check ((serial is null) = (print_run is null) and (serial is null or serial between 1 and print_run));
alter table public.course_cards drop constraint course_cards_one_per_variant;
alter table public.course_cards add constraint course_cards_one_per_variant
  unique nulls not distinct (owner_id, course_id, set_id, variant, serial);
-- Only one holder of each number, whoever rolls it first.
create unique index course_cards_serial_once on public.course_cards (course_id, set_id, variant, serial) where serial is not null;

alter table public.card_variants add column one_of_one_pct numeric(6, 3) check (one_of_one_pct > 0 and one_of_one_pct <= 100);
update public.card_variants set one_of_one_pct = 1 where set_id = '2027' and id in ('insert-ducks', 'insert-signage');

alter table public.card_packs add column played_on date;
alter table public.card_packs add column base_variant text;
alter table public.card_packs add column insert_variant text;
alter table public.card_packs add column one_of_one boolean not null default false;
-- Set while the pack's round is deleted: the rolls are waiting for another round that day.
alter table public.card_packs add column voided_at timestamptz;
alter table public.card_packs alter column card_id drop not null;
alter table public.card_packs drop constraint card_packs_card_id_fkey;
alter table public.card_packs add constraint card_packs_card_id_fkey
  foreign key (card_id) references public.course_cards (id) on delete set null;

update public.card_packs p set
  base_variant = (select c.variant from public.course_cards c where c.id = p.card_id),
  insert_variant = (select c.variant from public.course_cards c where c.id = p.insert_card_id),
  played_on = coalesce((select r.played_on from public.rounds r where r.id = p.round_id), p.pulled_at::date);

-- A waiting pack is nobody's to see (and older versions of the app never meet one).
drop policy "read your packs" on public.card_packs;
create policy "read your packs" on public.card_packs for select to authenticated
  using (owner_id = auth.uid() and voided_at is null);

-- Gives a pack the cards its rolls describe, at the pack's course.
create function public.grant_pack_cards(p_pack uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  p public.card_packs;
  v_insert text;
  v_card uuid;
  v_bonus uuid;
begin
  select * into p from public.card_packs where id = p_pack;
  insert into public.course_cards as c (owner_id, course_id, set_id, variant, round_id)
  values (p.owner_id, p.course_id, p.set_id, p.base_variant, p.round_id)
  on conflict (owner_id, course_id, set_id, variant, serial) do update set copies = c.copies + 1
  returning c.id into v_card;

  v_insert := p.insert_variant;
  -- No street, no sign: the set's other insert comes instead.
  if v_insert = 'insert-signage' and not exists (select 1 from public.courses co where co.id = p.course_id and co.street is not null) then
    select cv.id into v_insert from public.card_variants cv
    where cv.set_id = p.set_id and cv.rarity = 'insert' and cv.id <> 'insert-signage' order by cv.sort_order limit 1;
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

-- Takes one pull of a card back: a copy, or the card itself when it was the only one (a 1/1 is free again).
create function public.revoke_card(p_card uuid, p_round uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  update public.course_cards set copies = copies - 1,
    -- It now points at another round that pulled it.
    round_id = case when round_id = p_round then (
      select k.round_id from public.card_packs k join public.rounds rd on rd.id = k.round_id
      where (k.card_id = p_card or k.insert_card_id = p_card) and k.round_id <> p_round and k.voided_at is null
      order by k.pulled_at limit 1) else round_id end
  where id = p_card and copies > 1;
  if not found then delete from public.course_cards where id = p_card; end if;
end;
$$;
revoke all on function public.revoke_card(uuid, uuid) from public, anon, authenticated;

create function public.void_round_packs() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p record;
begin
  -- The whole account is going: its cards and packs go with it.
  if not exists (select 1 from public.profiles pr where pr.id = old.owner_id) then return old; end if;
  for p in select * from public.card_packs where round_id = old.id and voided_at is null loop
    if p.card_id is not null then perform public.revoke_card(p.card_id, old.id); end if;
    if p.insert_card_id is not null then perform public.revoke_card(p.insert_card_id, old.id); end if;
    update public.card_packs set card_id = null, insert_card_id = null, voided_at = now() where id = p.id;
  end loop;
  return old;
end;
$$;
create trigger rounds_void_packs before delete on public.rounds
  for each row execute function public.void_round_packs();

-- Same rules as before for which rounds count. Returns the cards from the packs made just now.
create or replace function public.claim_course_cards() returns setof public.course_cards
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r record;
  s record;
  waiting public.card_packs;
  v_variant text;
  v_insert text;
  v_one boolean;
  v_pack uuid;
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
      continue when exists (select 1 from public.card_packs p where p.round_id = r.id and p.set_id = s.id and p.voided_at is null);
      -- A deleted round's rolls from that day come first: nothing new is rolled while one is waiting.
      select * into waiting from public.card_packs p
      where p.owner_id = me and p.set_id = s.id and p.voided_at is not null and (p.round_id = r.id or p.played_on = r.played_on)
      -- Its own pack, then one from the same course (so a re-log gets back exactly its cards), then the oldest.
      order by (p.round_id = r.id) desc nulls last, (p.course_id = r.course_id) desc, p.voided_at, p.pulled_at limit 1;
      if found then
        v_pack := waiting.id;
        -- At another course these are cards they haven't seen, so the pack is sealed again.
        update public.card_packs set round_id = r.id, course_id = r.course_id, voided_at = null,
          opened_at = case when course_id = r.course_id then opened_at end
        where id = v_pack;
      else
        v_variant := public.roll_card_variant(s.id);
        continue when v_variant is null;
        v_insert := public.roll_card_insert(s.id);
        v_one := coalesce((select random() * 100 < cv.one_of_one_pct from public.card_variants cv
                           where cv.set_id = s.id and cv.id = v_insert), false);
        insert into public.card_packs (owner_id, course_id, set_id, round_id, played_on, base_variant, insert_variant, one_of_one)
        values (me, r.course_id, s.id, r.id, r.played_on, v_variant, v_insert, v_one)
        returning id into v_pack;
      end if;
      perform public.grant_pack_cards(v_pack);
      -- A pack that was already open stays open, and so do its cards.
      update public.course_cards c set opened_at = k.opened_at from public.card_packs k
      where k.id = v_pack and k.opened_at is not null and c.id in (k.card_id, k.insert_card_id) and c.opened_at is null;
      return query select c.* from public.course_cards c, public.card_packs k
        where k.id = v_pack and c.id in (k.card_id, k.insert_card_id) order by (c.id = k.insert_card_id);
    end loop;
  end loop;
end;
$$;

-- How many of each of a course's cards exist, without saying who holds them.
create function public.card_circulation(p_course text, p_set text)
returns table (variant text, serial integer, total bigint)
language sql stable security definer set search_path = '' as $$
  select c.variant, c.serial, sum(c.copies) from public.course_cards c
  where auth.uid() is not null and c.course_id = p_course and c.set_id = p_set
  group by c.variant, c.serial;
$$;
revoke all on function public.card_circulation(text, text) from public, anon;
grant execute on function public.card_circulation(text, text) to authenticated;
