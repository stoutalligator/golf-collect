-- When a logged round teed off (the schedule's tee time, on the round itself). Null = no set time. Older app versions
-- never send or read it.
alter table public.rounds add column tee_time time;
