-- Delete your own account (Settings → Delete account; App Store rule 5.1.1(v): apps with sign-up must offer deletion).
-- Removing the auth user cascades through public.profiles to everything that references it: your rounds and their
-- scores, friendships, reactions, comments, push tokens, wishlist, side matches you set up, and events you organise
-- (for every member). On other players' rounds you were tagged on, the player row stays with its scores but loses the
-- link to you (round_players.profile_id → null), as do hole_scores.entered_by and rounds.scored_by.
-- Profile photos are Storage files, which the database can't delete; the app removes them first (avatars/<your id>/).
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
