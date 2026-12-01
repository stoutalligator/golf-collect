-- Rounds imported from another app (today: testers' 18Birdies archives, via the tools site's "18Birdies" tab).
--   import_source  where it came from ('18birdies')
--   import_ref     that app's id for the round
-- Together with the owner they're unique, so importing the same file twice doesn't duplicate rounds, and every
-- imported round can be found (and removed) by source. Both are null for rounds logged in the app. Unique
-- constraints treat nulls as distinct, so ordinary rounds never conflict.
alter table public.rounds
  add column import_source text,
  add column import_ref    text,
  add constraint rounds_import_both check ((import_source is null) = (import_ref is null)),
  add constraint rounds_import_unique unique (owner_id, import_source, import_ref);
