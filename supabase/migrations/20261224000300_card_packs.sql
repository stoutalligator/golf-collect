-- Trading card packs (docs/plan/trading-cards.md).
--
-- Every qualifying round now opens a pack, at a course you've played before too. A pack holds one base card and, one
-- time in five, a bonus insert. A card you already have isn't stored twice: its `copies` goes up. So a pack needs its
-- own record (`card_packs`), which is also what stops one round being rolled twice.
--
-- Variant odds now mean "percent of packs": the base variants of a set add up to 100, and its inserts add up to the
-- chance of a bonus. The rows match src/data/config/cards.ts.

alter table public.course_cards add column copies integer not null default 1 check (copies >= 1);
alter table public.course_cards drop constraint course_cards_owner_id_course_id_set_id_key;
alter table public.course_cards add constraint course_cards_one_per_variant unique (owner_id, course_id, set_id, variant);

create table public.card_packs (
  id             uuid primary key default gen_random_uuid(),
  owner_id       uuid not null references public.profiles (id) on delete cascade,
  course_id      text not null references public.courses (id),
  set_id         text not null,
  -- No foreign key: the record has to outlive the round, or deleting and restoring a round would roll it again.
  round_id       uuid,
  card_id        uuid not null references public.course_cards (id) on delete cascade,
  insert_card_id uuid references public.course_cards (id) on delete set null,
  pulled_at      timestamptz not null default now(),
  opened_at      timestamptz,
  unique (round_id, set_id)
);
create index card_packs_owner on public.card_packs (owner_id, pulled_at);

alter table public.card_packs enable row level security;
create policy "read your packs" on public.card_packs for select to authenticated using (owner_id = auth.uid());
create policy "open your own packs" on public.card_packs for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
revoke all on public.card_packs from authenticated;
grant select on public.card_packs to authenticated;
grant update (opened_at) on public.card_packs to authenticated;
grant all on public.card_packs to service_role;

-- Cards already earned came from one pack each.
insert into public.card_packs (owner_id, course_id, set_id, round_id, card_id, pulled_at, opened_at)
select owner_id, course_id, set_id, round_id, id, earned_at, opened_at from public.course_cards;

-- Opening a pack marks its cards as seen.
create function public.open_pack_cards() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.course_cards set opened_at = new.opened_at
  where id in (new.card_id, new.insert_card_id) and opened_at is null;
  return new;
end;
$$;
create trigger card_pack_opened after update of opened_at on public.card_packs
  for each row when (new.opened_at is not null) execute function public.open_pack_cards();

-- The new odds: the inserts' old 7% goes to Bogey; inserts are a 20% bonus, split as before (50 / 35 / 15).
update public.card_variants set odds = 49 where set_id = '2027' and id = 'bogey';
update public.card_variants set odds = 10 where set_id = '2027' and id = 'insert-yardage';
update public.card_variants set odds = 7 where set_id = '2027' and id = 'insert-postcard';
update public.card_variants set odds = 3 where set_id = '2027' and id = 'insert-scorecard';

-- The base card: a weighted roll over the set's variants that aren't inserts.
create or replace function public.roll_card_variant(p_set text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare total numeric; at numeric; v record;
begin
  select sum(odds) into total from public.card_variants where set_id = p_set and rarity <> 'insert';
  if total is null then return null; end if;
  at := random() * total;
  for v in select id, odds from public.card_variants where set_id = p_set and rarity <> 'insert' order by sort_order loop
    if at < v.odds then return v.id; end if;
    at := at - v.odds;
  end loop;
  return (select id from public.card_variants where set_id = p_set and rarity <> 'insert' order by sort_order desc limit 1);
end;
$$;
revoke all on function public.roll_card_variant(text) from public, anon, authenticated;

-- The bonus: each insert's odds are its percent of all packs, so most rolls fall past them and give nothing.
create function public.roll_card_insert(p_set text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare at numeric := random() * 100; v record;
begin
  for v in select id, odds from public.card_variants where set_id = p_set and rarity = 'insert' order by sort_order loop
    if at < v.odds then return v.id; end if;
    at := at - v.odds;
  end loop;
  return null;
end;
$$;
revoke all on function public.roll_card_insert(text) from public, anon, authenticated;

-- Same rules as before for which rounds count. Returns the cards from the packs made just now.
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
