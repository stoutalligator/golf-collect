-- A friend's profile shows their card collection (docs/plan/trading-cards.md): friends may read each other's OPENED
-- cards. Sealed packs stay private, and nobody but a friend can read them.

create policy "friends read opened cards" on public.course_cards for select to authenticated
  using (opened_at is not null and public.are_friends(owner_id, auth.uid()));
