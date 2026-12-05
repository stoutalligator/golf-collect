-- Profile showcase: the collectibles, badges and trading cards a player chooses to show off on their profile.
--
-- profiles.showcase is a short list (at most 6) of references the app draws on the profile, in the order chosen:
--   {"t":"item","course":"keney-park","item":"ball-marker","tier":"gold"}   a course collectible (tier for ball markers)
--   {"t":"badge","id":"break-90","tier":"silver"}                          a badge
--   {"t":"card","id":"<course_cards id>"}                                  a trading card
-- Collectibles and badges are worked out in the app from rounds, so the list only says which to show. A trading card's
-- rarity is rolled by the server and must not be fakeable, so a card is shown to friends only through its real row:
-- the policy below lets a friend read an OPENED card, and only when its owner has put exactly that card in their
-- showcase. Nothing else about anyone's cards becomes visible.

alter table public.profiles
  add column showcase jsonb not null default '[]'::jsonb
  check (jsonb_typeof(showcase) = 'array' and jsonb_array_length(showcase) <= 6);

create policy "friends read showcased cards" on public.course_cards for select to authenticated
  using (
    opened_at is not null
    and public.are_friends(owner_id, auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = course_cards.owner_id
        and p.showcase @> jsonb_build_array(jsonb_build_object('t', 'card', 'id', course_cards.id::text))
    )
  );
