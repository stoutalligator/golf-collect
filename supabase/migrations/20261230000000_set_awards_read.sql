-- Signed-in players could not read the set award tables (row policies existed, table grants didn't), so their awards
-- never loaded in the app. Writes still go only through the security definer functions.
grant select on public.card_awards, public.set_awards to authenticated, service_role;
