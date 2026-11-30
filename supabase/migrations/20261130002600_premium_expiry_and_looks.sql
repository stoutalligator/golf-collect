-- Premium expiry, and the Premium looks (docs/plan/premium.md, phase 3).
--
-- Expiry: Premium ends on its expires_at unless it auto-renews. A renewing subscription (App Store, phase 2) gets three
-- days' grace while the renewal is processed (the webhook then moves expires_at on). An hourly job clears the public
-- Premium mark (profiles.is_premium) for anyone whose Premium has ended, since nothing else writes to them then.
alter table public.entitlements add column auto_renews boolean not null default false;

create or replace function public.is_premium(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.entitlements e
    where e.profile_id = uid and e.premium
      and (e.expires_at is null or e.expires_at > now() or (e.auto_renews and e.expires_at > now() - interval '3 days'))
  );
$$;

create function public.expire_premium_marks() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  n integer;
begin
  perform set_config('gk.sync_premium', 'on', true);
  update public.profiles p set is_premium = false
  where p.is_premium and not public.is_premium(p.id);
  get diagnostics n = row_count;
  perform set_config('gk.sync_premium', '', true);
  return n;
end;
$$;
revoke all on function public.expire_premium_marks() from public, anon, authenticated;

create extension if not exists pg_cron;
select cron.schedule('expire-premium-marks', '7 * * * *', $$select public.expire_premium_marks()$$);

-- Premium looks, stored on the profile: the Home painting (a course whose painting you want on Home; null = the
-- seasonal one) and the profile theme (header painting + ring colour, shown to anyone viewing a Premium player).
-- The app only applies them while the player has Premium.
alter table public.profiles add column home_hero text references public.courses (id) on delete set null;
alter table public.profiles add column profile_theme text check (profile_theme in ('classic', 'spring', 'summer', 'autumn', 'winter', 'home-course'));
