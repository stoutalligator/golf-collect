-- Premium, phase 1 (docs/plan/premium.md): who has it, and the database side of the gates. Payments come later; until
-- then rows are written by hand / by `npm run db:seed-test` (service role). Premium gates *starting* things, never
-- joining them ("one pays, the group plays").

-- Who has Premium. Written only by the service role (later: the RevenueCat webhook). You can read your own row.
create table public.entitlements (
  profile_id  uuid primary key references public.profiles (id) on delete cascade,
  premium     boolean not null default false,
  source      text not null default 'tester' check (source in ('app_store', 'promo', 'tester')),
  expires_at  timestamptz,
  updated_at  timestamptz not null default now()
);
alter table public.entitlements enable row level security;
create policy "read own entitlement" on public.entitlements for select to authenticated using (profile_id = auth.uid());
grant select on public.entitlements to authenticated;
grant select, insert, update, delete on public.entitlements to service_role;

create function public.is_premium(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entitlements e
    where e.profile_id = uid and e.premium and (e.expires_at is null or e.expires_at > now())
  );
$$;
grant execute on function public.is_premium(uuid) to authenticated, service_role;

-- Public "is Premium" flag for the mark after a player's name. Mirrors entitlements; players can't set it themselves.
alter table public.profiles add column is_premium boolean not null default false;

create function public.guard_profile_premium() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.is_premium is distinct from old.is_premium and coalesce(current_setting('gk.sync_premium', true), '') <> 'on' then
    new.is_premium := old.is_premium;
  end if;
  return new;
end;
$$;
create trigger profiles_guard_premium before update on public.profiles
  for each row execute function public.guard_profile_premium();

create function public.sync_profile_premium() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  pid uuid := coalesce(new.profile_id, old.profile_id);
begin
  perform set_config('gk.sync_premium', 'on', true);
  update public.profiles set is_premium = public.is_premium(pid) where id = pid;
  perform set_config('gk.sync_premium', '', true);
  return null;
end;
$$;
create trigger entitlements_sync_profile after insert or update or delete on public.entitlements
  for each row execute function public.sync_profile_premium();

-- Gates. auth.uid() is null for the service role (scripts, webhook), which is never gated.
create function public.require_premium_side_match() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null and not public.is_premium(auth.uid()) then
    raise exception 'Premium is needed to start a side match' using errcode = 'P0001', hint = 'premium';
  end if;
  return new;
end;
$$;
-- Inserting a new side match only: anyone in the group can still change or remove an existing one.
create trigger side_matches_require_premium before insert on public.side_matches
  for each row execute function public.require_premium_side_match();

create function public.require_premium_event() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null
     and new.kind in ('league', 'tournament')
     and (tg_op = 'INSERT' or old.kind is distinct from new.kind)
     and not public.is_premium(auth.uid()) then
    raise exception 'Premium is needed to create a league or tournament' using errcode = 'P0001', hint = 'premium';
  end if;
  return new;
end;
$$;
-- Creating a league or tournament (or turning an outing into one). Outings stay free; running an existing event isn't gated.
create trigger events_require_premium before insert or update on public.events
  for each row execute function public.require_premium_event();
