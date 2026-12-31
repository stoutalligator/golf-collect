-- Block and report (App Store guideline 1.2): players can block each other, report a profile or a comment, and a basic
-- word filter rejects slurs in names, taglines, league names and comments. Reports are reviewed with `npm run db:reports`.

-- ── Blocks ───────────────────────────────────────────────────────────────────
create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);
alter table public.blocks enable row level security;

-- Only the blocker sees or changes a block: the other person isn't told.
create policy "see own blocks" on public.blocks for select to authenticated using (blocker_id = auth.uid());
create policy "block as yourself" on public.blocks for insert to authenticated with check (blocker_id = auth.uid());
create policy "unblock your own" on public.blocks for delete to authenticated using (blocker_id = auth.uid());
grant select, insert, delete on public.blocks to authenticated;
grant all on public.blocks to service_role;

-- Is there a block between you and this player, either way round? (About the caller only.)
create function public.is_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = other) or (b.blocker_id = other and b.blocked_id = auth.uid()));
$$;

-- Do you share a league or tournament, a scorecard, or a group with this player? Those stay readable after a block.
create function public.shares_event(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.event_members a join public.event_members b on b.event_id = a.event_id
    where a.profile_id = auth.uid() and b.profile_id = other);
$$;

create function public.shares_round(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.round_players a join public.round_players b on b.round_id = a.round_id
      where a.profile_id = auth.uid() and b.profile_id = other)
    or exists (select 1 from public.rounds x join public.round_players p on p.round_id = x.id
      where (x.owner_id = other and p.profile_id = auth.uid()) or (x.owner_id = auth.uid() and p.profile_id = other))
    or exists (select 1 from public.rounds a join public.rounds b on b.group_id = a.group_id
      where a.owner_id = auth.uid() and b.owner_id = other);
$$;

create function public.blocked_me(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks b where b.blocker_id = other and b.blocked_id = auth.uid());
$$;

-- Someone who blocked you disappears (so you can't find them), unless you already share a card or a league.
drop policy "profiles readable when signed in" on public.profiles;
create policy "profiles readable when signed in" on public.profiles for select to authenticated
  using (id = auth.uid() or not public.blocked_me(id) or public.shares_round(id) or public.shares_event(id));

-- Blocking ends the friendship, any pending request and any league invite between the two.
create function public.apply_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.friendships f
  where (f.requester_id = new.blocker_id and f.addressee_id = new.blocked_id)
     or (f.requester_id = new.blocked_id and f.addressee_id = new.blocker_id);
  delete from public.event_members m
  where m.status = 'invited'
    and ((m.profile_id = new.blocker_id and m.invited_by = new.blocked_id)
      or (m.profile_id = new.blocked_id and m.invited_by = new.blocker_id));
  return new;
end;
$$;
create trigger blocks_apply after insert on public.blocks for each row execute function public.apply_block();

-- New requests, invites and tags across a block are quietly dropped (no error, so nobody learns of the block).
create function public.drop_blocked_friendship() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.is_blocked(new.addressee_id) then return null; end if;
  return new;
end;
$$;
create trigger friendships_blocked before insert on public.friendships
  for each row execute function public.drop_blocked_friendship();

create function public.drop_blocked_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.profile_id <> auth.uid() and public.is_blocked(new.profile_id) then return null; end if;
  return new;
end;
$$;
create trigger event_members_blocked before insert on public.event_members
  for each row execute function public.drop_blocked_member();

create function public.drop_blocked_player() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.profile_id is not null and new.profile_id <> auth.uid()
     and public.is_blocked(new.profile_id) and not public.shares_event(new.profile_id) then
    return null;
  end if;
  return new;
end;
$$;
create trigger round_players_blocked before insert on public.round_players
  for each row execute function public.drop_blocked_player();

-- Comments and reactions: hidden from each other everywhere, and none on each other's rounds.
create function public.blocked_round(r uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.rounds x where x.id = r and public.is_blocked(x.owner_id));
$$;

drop policy "read comments" on public.comments;
create policy "read comments" on public.comments for select to authenticated
  using (public.can_view_round(round_id) and not public.is_blocked(user_id));
drop policy "comment as yourself" on public.comments;
create policy "comment as yourself" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_round(round_id) and not public.blocked_round(round_id));
drop policy "read reactions" on public.reactions;
create policy "read reactions" on public.reactions for select to authenticated
  using (public.can_view_round(round_id) and not public.is_blocked(user_id));
drop policy "react as yourself" on public.reactions;
create policy "react as yourself" on public.reactions for insert to authenticated
  with check (user_id = auth.uid() and public.can_view_round(round_id) and not public.blocked_round(round_id));

-- ── Reports ──────────────────────────────────────────────────────────────────
create table public.player_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null default auth.uid(),
  reported_id uuid references public.profiles (id) on delete set null,
  comment_id  uuid references public.comments (id) on delete set null,
  reason      text not null check (reason in ('name_photo', 'harassment', 'spam', 'other')),
  -- What was there when it was reported, filled in by the database (it may be edited or deleted afterwards).
  snapshot    jsonb,
  status      text not null default 'open' check (status in ('open', 'removed', 'dismissed')),
  resolution  text,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create index player_reports_open on public.player_reports (created_at) where status = 'open';
alter table public.player_reports enable row level security;

-- Players file reports and can't read them back; only the service role reviews them.
create policy "report as yourself" on public.player_reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open' and resolution is null and resolved_at is null);
grant insert on public.player_reports to authenticated;
grant all on public.player_reports to service_role;

create function public.prepare_player_report() returns trigger
language plpgsql security definer set search_path = '' as $$
declare c record;
begin
  if (select count(*) from public.player_reports r
      where r.reporter_id = new.reporter_id and r.created_at > now() - interval '1 day') >= 20 then
    raise exception 'You''ve sent a lot of reports today. Try again tomorrow.';
  end if;
  if new.comment_id is not null then
    select user_id, round_id, body into c from public.comments where id = new.comment_id;
    if c is null or not public.can_view_round(c.round_id) then raise exception 'That comment isn''t there any more.'; end if;
    new.reported_id := c.user_id;
  end if;
  if new.reported_id is null or new.reported_id = new.reporter_id then raise exception 'Pick someone else to report.'; end if;
  select jsonb_build_object('name', p.display_name, 'username', p.username, 'tagline', p.tagline, 'photo', p.avatar_url, 'comment', c_body)
    into new.snapshot
  from public.profiles p, (select (select body from public.comments where id = new.comment_id) as c_body) as b
  where p.id = new.reported_id;
  return new;
end;
$$;
create trigger player_reports_prepare before insert on public.player_reports
  for each row execute function public.prepare_player_report();

-- ── Word filter ──────────────────────────────────────────────────────────────
-- Whole words only, so ordinary words containing one aren't caught. Slurs and sexual abuse, not everyday swearing.
create table public.banned_words (word text primary key check (word = lower(word)));
alter table public.banned_words enable row level security;
grant all on public.banned_words to service_role;

-- Stored in rot13 so the list isn't readable in the repository.
insert into public.banned_words (word)
select translate(w, 'abcdefghijklmnopqrstuvwxyz', 'nopqrstuvwxyzabcdefghijklm') from (values ('avttre'), ('avttn'), ('snttbg'), ('snt'), ('ergneq'), ('ergneqrq'), ('fcvp'), ('puvax'), ('xvxr'), ('jrgonpx'), ('genaal'), ('pbba'), ('tbbx'), ('phag'), ('juber'), ('fyhg'), ('encvfg'), ('xlf')) as t(w);

create function public.has_banned_word(t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.banned_words b where lower(coalesce(t, '')) ~ ('\m' || b.word || '(s|es)?\M'));
$$;

create function public.filter_profile_words() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    -- Never fail a sign-up over a name taken from the email address.
    if public.has_banned_word(new.display_name) then new.display_name := 'Golfer'; end if;
    return new;
  end if;
  if (new.display_name is distinct from old.display_name and public.has_banned_word(new.display_name))
     or (new.username is distinct from old.username and public.has_banned_word(replace(new.username, '_', ' ')))
     or (new.tagline is distinct from old.tagline and public.has_banned_word(new.tagline)) then
    raise exception 'That wording isn''t allowed. Try something else.';
  end if;
  return new;
end;
$$;
create trigger profiles_words before insert or update on public.profiles
  for each row execute function public.filter_profile_words();

create function public.filter_comment_words() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if public.has_banned_word(new.body) then raise exception 'That wording isn''t allowed. Try something else.'; end if;
  return new;
end;
$$;
create trigger comments_words before insert or update of body on public.comments
  for each row execute function public.filter_comment_words();

create function public.filter_event_words() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT' or new.name is distinct from old.name) and public.has_banned_word(new.name) then
    raise exception 'That wording isn''t allowed. Try something else.';
  end if;
  return new;
end;
$$;
create trigger events_words before insert or update on public.events
  for each row execute function public.filter_event_words();
