-- Trading card redesign (docs/plan/trading-cards.md): cards are drawn in code, with five rarities (Bogey, Par,
-- Birdie, Eagle, Albatross) plus inserts; every set open on a round's date earns its own card; and players who already
-- hold a Winter Classic card get it rerolled, sealed again so they open a new pack.
--
-- Apply together with the app update that draws the new cards. The rows match src/data/config/cards.ts.

alter table public.card_variants drop constraint card_variants_rarity_check;

insert into public.card_sets (id, name, starts_on, ends_on) values
  ('2027', '2027 Base Set', '2027-01-01', '2027-12-31'),
  ('2026-winter-classic', 'Winter Classic 2026', '2026-12-01', '2026-12-31')
on conflict (id) do nothing;

insert into public.card_variants (set_id, id, name, rarity, odds, sort_order) values
  ('2027', 'bogey', 'Bogey', 'bogey', 42, 0),
  ('2027', 'par', 'Par', 'par', 28, 1),
  ('2027', 'birdie', 'Birdie', 'birdie', 16, 2),
  ('2027', 'insert-yardage', 'Yardage page', 'insert', 3.5, 3),
  ('2027', 'insert-postcard', 'Postcard', 'insert', 2.45, 4),
  ('2027', 'insert-scorecard', 'Scorecard', 'insert', 1.05, 5),
  ('2027', 'eagle', 'Eagle', 'eagle', 6, 6),
  ('2027', 'albatross', 'Albatross', 'albatross', 1, 7),
  ('2026-winter-classic', 'bogey', 'Bogey', 'bogey', 45, 0),
  ('2026-winter-classic', 'par', 'Par', 'par', 30, 1),
  ('2026-winter-classic', 'birdie', 'Birdie', 'birdie', 17, 2),
  ('2026-winter-classic', 'eagle', 'Eagle', 'eagle', 7, 3),
  ('2026-winter-classic', 'albatross', 'Albatross', 'albatross', 1, 4)
on conflict (set_id, id) do update set name = excluded.name, rarity = excluded.rarity, odds = excluded.odds, sort_order = excluded.sort_order;

-- The reroll: one new draw per existing Winter Classic card, at the new odds, and the pack sealed again.
with draw as (
  select id, random() * 100 as at from public.course_cards
  where set_id = '2026-winter-classic' and variant in ('winter-classic', 'winter-classic-chase')
)
update public.course_cards c
set variant = case when d.at < 45 then 'bogey' when d.at < 75 then 'par' when d.at < 92 then 'birdie' when d.at < 99 then 'eagle' else 'albatross' end,
    opened_at = null
from draw d
where c.id = d.id;

-- The old variants go. No 2027 card can exist yet (the set opens on January 1); if one did, the foreign key would
-- stop this migration rather than lose it.
delete from public.card_variants
where (set_id = '2026-winter-classic' and id in ('winter-classic', 'winter-classic-chase'))
   or (set_id = '2027' and id not in ('bogey', 'par', 'birdie', 'insert-yardage', 'insert-postcard', 'insert-scorecard', 'eagle', 'albatross'));

alter table public.card_variants
  add constraint card_variants_rarity_check check (rarity in ('bogey', 'par', 'birdie', 'insert', 'eagle', 'albatross'));

-- Same rules as before for which rounds count; now every set open on the round's date earns its own card.
create or replace function public.claim_course_cards() returns setof public.course_cards
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r record;
  s record;
  v_variant text;
  card public.course_cards;
begin
  if me is null then return; end if;
  -- Earliest first, so when several rounds at one course qualify, the first one earns the card.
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
      v_variant := public.roll_card_variant(s.id);
      continue when v_variant is null;
      insert into public.course_cards (owner_id, course_id, set_id, variant, round_id)
      values (me, r.course_id, s.id, v_variant, r.id)
      on conflict (owner_id, course_id, set_id) do nothing
      returning * into card;
      if found then return next card; end if;
    end loop;
  end loop;
end;
$$;
