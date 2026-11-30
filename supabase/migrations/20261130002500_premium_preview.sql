-- Premium "preview" checkout (docs/plan/premium.md): until payments are wired in, choosing Monthly or Yearly on the
-- Buy now screen grants Premium for that long, with no payment and nothing stored but the entitlement. Phase 2 replaces
-- this with the App Store (RevenueCat webhook), which writes entitlements with source 'app_store'.
alter table public.entitlements drop constraint entitlements_source_check;
alter table public.entitlements add constraint entitlements_source_check check (source in ('app_store', 'promo', 'tester', 'preview'));

-- Start (or extend) preview Premium for yourself: 'monthly' = 1 month, 'yearly' = 1 year, counted from today or from the
-- end of the Premium you already have. Never shortens or replaces open-ended Premium (testers, promos). Returns the end.
create function public.claim_premium(plan text) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  span interval;
  current_row public.entitlements;
  ends timestamptz;
begin
  if me is null then raise exception 'Not signed in'; end if;
  if plan = 'monthly' then span := interval '1 month';
  elsif plan = 'yearly' then span := interval '1 year';
  else raise exception 'Unknown plan: %', plan;
  end if;

  select * into current_row from public.entitlements where profile_id = me;
  if found and current_row.premium and current_row.expires_at is null then
    return null; -- already has open-ended Premium
  end if;
  ends := greatest(coalesce(case when current_row.premium then current_row.expires_at end, now()), now()) + span;

  insert into public.entitlements (profile_id, premium, source, expires_at, updated_at)
  values (me, true, 'preview', ends, now())
  on conflict (profile_id) do update set premium = true, source = 'preview', expires_at = excluded.expires_at, updated_at = now();
  return ends;
end;
$$;

-- End your own preview Premium (to try the flow again). Leaves tester / promo / App Store Premium alone.
create function public.end_premium() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  update public.entitlements set premium = false, expires_at = null, updated_at = now()
  where profile_id = auth.uid() and source = 'preview';
end;
$$;

revoke all on function public.claim_premium(text) from public, anon;
revoke all on function public.end_premium() from public, anon;
grant execute on function public.claim_premium(text) to authenticated;
grant execute on function public.end_premium() to authenticated;
