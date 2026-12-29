-- Set awards (docs/plan/trading-cards.md): holding one of a set's inserts from enough different courses earns a special card,
-- which waits in a sealed award pack until it's opened. Only opened cards count, so progress never gives away what's
-- still sealed; a 1/1 counts like any other. Losing a counted card (a deleted round) takes the award back.

create table public.card_awards (
  id             text primary key,
  set_id         text not null,
  variant        text not null,
  courses_needed smallint not null check (courses_needed > 0),
  foreign key (set_id, variant) references public.card_variants (set_id, id) on delete cascade
);
alter table public.card_awards enable row level security;
create policy "read card awards" on public.card_awards for select to authenticated using (true);

insert into public.card_awards (id, set_id, variant, courses_needed) values
  ('2027-ducks', '2027', 'insert-ducks', 5),
  ('2027-signage', '2027', 'insert-signage', 5);

create table public.set_awards (
  owner_id  uuid not null references public.profiles (id) on delete cascade,
  award_id  text not null references public.card_awards (id) on delete cascade,
  earned_at timestamptz not null,
  -- Null until the award pack is opened.
  opened_at timestamptz,
  primary key (owner_id, award_id)
);
alter table public.set_awards enable row level security;
-- Only the functions below write here.
create policy "read your awards" on public.set_awards for select to authenticated using (owner_id = auth.uid());

-- Makes a player's awards for a card match the cards they hold.
create function public.sync_set_awards(p_owner uuid, p_set text, p_variant text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  a record;
  v_earned timestamptz;
begin
  for a in select * from public.card_awards where set_id = p_set and variant = p_variant loop
    -- When the last course needed was first collected (null while there aren't enough).
    select k.first_at into v_earned from (
      select min(c.earned_at) as first_at from public.course_cards c
      where c.owner_id = p_owner and c.set_id = p_set and c.variant = p_variant and c.opened_at is not null
      group by c.course_id
    ) k order by k.first_at offset a.courses_needed - 1 limit 1;
    if v_earned is null then
      delete from public.set_awards where owner_id = p_owner and award_id = a.id;
    elsif exists (select 1 from public.profiles pr where pr.id = p_owner) then
      insert into public.set_awards (owner_id, award_id, earned_at) values (p_owner, a.id, v_earned)
      on conflict (owner_id, award_id) do nothing;
    end if;
  end loop;
end;
$$;
revoke all on function public.sync_set_awards(uuid, text, text) from public, anon, authenticated;

create function public.course_cards_awards() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c public.course_cards;
begin
  if tg_op = 'DELETE' then c := old; else c := new; end if;
  perform public.sync_set_awards(c.owner_id, c.set_id, c.variant);
  return null;
end;
$$;
create trigger course_cards_awards after insert or delete or update of opened_at on public.course_cards
  for each row execute function public.course_cards_awards();

create function public.open_set_award(p_award text) returns void
language sql volatile security definer set search_path = '' as $$
  update public.set_awards set opened_at = now() where owner_id = auth.uid() and award_id = p_award and opened_at is null;
$$;
revoke all on function public.open_set_award(text) from public, anon;
grant execute on function public.open_set_award(text) to authenticated;

-- How many players have earned an award, without saying who.
create function public.set_award_count(p_award text) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.set_awards where award_id = p_award and auth.uid() is not null;
$$;
revoke all on function public.set_award_count(text) from public, anon;
grant execute on function public.set_award_count(text) to authenticated;

-- Anything already collected.
select public.sync_set_awards(k.owner_id, k.set_id, k.variant)
from (select distinct c.owner_id, c.set_id, c.variant from public.course_cards c) k;
