-- Premium ends by date, not by the hour, and the mark is tidied once a day; one painting choice covers Home and profile.

-- Premium lasts through the end of its end date (UTC): a month from Nov 30 is "until Dec 30", good all of Dec 30.
create or replace function public.claim_premium(plan text) returns timestamptz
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
  -- From today, or from the end of the Premium you already have; the last second of the end date.
  ends := date_trunc('day', greatest(coalesce(case when current_row.premium then current_row.expires_at end, now()), now()) + span)
    + interval '1 day' - interval '1 second';

  insert into public.entitlements (profile_id, premium, source, expires_at, updated_at)
  values (me, true, 'preview', ends, now())
  on conflict (profile_id) do update set premium = true, source = 'preview', expires_at = excluded.expires_at, updated_at = now();
  return ends;
end;
$$;

-- Clear expired Premium marks once a day at midnight US Eastern (05:00 UTC) instead of hourly.
select cron.unschedule('expire-premium-marks');
select cron.schedule('expire-premium-marks', '0 5 * * *', $$select public.expire_premium_marks()$$);

-- Profile themes are gone: the painting chosen for Home (profiles.home_hero) is also the profile header.
alter table public.profiles drop column profile_theme;
