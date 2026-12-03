-- Course trading cards (docs/plan/trading-cards.md).
--
-- A player earns one card per course per set (year), the first time they complete a LIVE round there during the set's
-- dates. The variant is rolled once, by the database, with the set's odds, and saved: it can't be chosen, re-rolled by
-- deleting and re-logging a round, or changed when the odds do. Everything else about a card is derived in the app.
--
--   card_sets / card_variants   the sets (e.g. '2027') and their variants with odds. Written by `npm run db:sync-cards`
--                               from src/data/config/cards.ts (the config is the source of truth); players can read them.
--   course_cards                the saved pulls. Players read their own and may only mark a pack opened.
--   claim_course_cards()        the app calls it after finishing a round and at launch. For the signed-in player's finished
--                               rounds it awards the cards they've earned and returns the new ones. Offline-safe: a round
--                               scored with no signal earns its card the next time the app is online.
--   rounds.created_tz_offset_min  the player's UTC offset (minutes) when the round was created, so "the same day" means
--                               their own day.
--
-- A round earns a card only when it is: a real course (not sim), an individual round (not a scramble), not imported,
-- the player's own, complete with at least 9 holes scored, created on its play date (in the player's day), completed
-- within 12 hours of being created, and claimed within 7 days of completing. Rounds logged for a past date earn nothing.

alter table public.rounds
  add column created_tz_offset_min smallint check (created_tz_offset_min between -840 and 840);

-- ── Sets and variants ───────────────────────────────────────────────────────────────────────────────────────────
create table public.card_sets (
  id        text primary key,                    -- the year, e.g. '2027': also the art folder
  name      text not null,
  starts_on date not null,
  ends_on   date not null,
  check (starts_on <= ends_on)
);

create table public.card_variants (
  set_id     text not null references public.card_sets (id) on delete cascade,
  id         text not null,                      -- also the frame art name, e.g. 'holo'
  name       text not null,
  rarity     text not null check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary')),
  odds       numeric(7, 3) not null check (odds > 0),   -- percent; a set's variants add up to 100
  sort_order smallint not null,                  -- the roll walks the variants in this order
  primary key (set_id, id)
);

alter table public.card_sets enable row level security;
alter table public.card_variants enable row level security;
create policy "read card sets" on public.card_sets for select to authenticated using (true);
create policy "read card variants" on public.card_variants for select to authenticated using (true);
grant select on public.card_sets, public.card_variants to authenticated;
grant all on public.card_sets, public.card_variants to service_role;

-- ── Saved pulls ─────────────────────────────────────────────────────────────────────────────────────────────────
create table public.course_cards (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null references public.profiles (id) on delete cascade,
  course_id  text not null references public.courses (id),
  set_id     text not null,
  variant    text not null,
  earned_at  timestamptz not null default now(),
  -- The round that earned it. The card stays if the round is deleted.
  round_id   uuid references public.rounds (id) on delete set null,
  -- Null until the player has opened the pack (so a pack earned offline, or on another phone, still gets its reveal).
  opened_at  timestamptz,
  foreign key (set_id, variant) references public.card_variants (set_id, id),
  unique (owner_id, course_id, set_id)
);
create index course_cards_owner on public.course_cards (owner_id, earned_at desc);

alter table public.course_cards enable row level security;
create policy "read your cards" on public.course_cards for select to authenticated using (owner_id = auth.uid());
create policy "open your packs" on public.course_cards for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- Players can't insert, delete or change a pull: only the claim function creates them, and the only thing a player
-- may change is when the pack was opened.
revoke all on public.course_cards from authenticated;
grant select on public.course_cards to authenticated;
grant update (opened_at) on public.course_cards to authenticated;
grant all on public.course_cards to service_role;

-- ── Rolling and claiming ────────────────────────────────────────────────────────────────────────────────────────
-- One weighted roll for a set, in the variants' order (the same walk as rollVariant in src/domain/cards.ts).
create function public.roll_card_variant(p_set text) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare total numeric; at numeric; v record;
begin
  select sum(odds) into total from public.card_variants where set_id = p_set;
  if total is null then return null; end if;
  at := random() * total;
  for v in select id, odds from public.card_variants where set_id = p_set order by sort_order loop
    if at < v.odds then return v.id; end if;
    at := at - v.odds;
  end loop;
  return (select id from public.card_variants where set_id = p_set order by sort_order desc limit 1);
end;
$$;
revoke all on function public.roll_card_variant(text) from public, anon, authenticated;

create function public.claim_course_cards() returns setof public.course_cards
language plpgsql volatile security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r record;
  v_set text;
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
    select cs.id into v_set from public.card_sets cs where r.played_on between cs.starts_on and cs.ends_on limit 1;
    continue when v_set is null;
    v_variant := public.roll_card_variant(v_set);
    continue when v_variant is null;
    insert into public.course_cards (owner_id, course_id, set_id, variant, round_id)
    values (me, r.course_id, v_set, v_variant, r.id)
    on conflict (owner_id, course_id, set_id) do nothing
    returning * into card;
    if found then return next card; end if;
  end loop;
end;
$$;
revoke all on function public.claim_course_cards() from public, anon;
grant execute on function public.claim_course_cards() to authenticated;
