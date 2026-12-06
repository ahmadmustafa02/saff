-- Friend requests (adding by @username needs the other person to accept),
-- weekly grace for streaks, and friendship age for ordering gardens.

-- ───────────────────────── friend requests ─────────────────────────
create table public.friend_requests (
  from_user uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (from_user, to_user),
  check (from_user <> to_user)
);

create index friend_requests_to_idx on public.friend_requests (to_user);

alter table public.friend_requests enable row level security;

create policy "see requests to or from me" on public.friend_requests
  for select to authenticated using (auth.uid() in (from_user, to_user));
create policy "cancel or decline a request" on public.friend_requests
  for delete to authenticated using (auth.uid() in (from_user, to_user));

-- Adding by @username now sends a request. If they already asked me, it becomes a friendship.
-- Returns 'requested', 'friends' (mutual) or 'already'.
drop function if exists public.add_friend_by_username(text);
create function public.add_friend_by_username(handle text)
returns table (id uuid, display_name text, status text)
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  them public.profiles%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into them from public.profiles p where p.username = lower(trim(both '@' from trim(handle)));
  if not found or public.is_blocked(me, them.id) then
    raise exception 'No one has that username';
  end if;
  if them.id = me then
    raise exception 'That is you';
  end if;
  if public.are_friends(me, them.id) then
    return query select them.id, them.display_name, 'already'::text;
    return;
  end if;
  if exists (select 1 from public.friend_requests r where r.from_user = them.id and r.to_user = me) then
    delete from public.friend_requests r where r.from_user = them.id and r.to_user = me;
    insert into public.friendships (user_low, user_high) values (least(me, them.id), greatest(me, them.id)) on conflict do nothing;
    return query select them.id, them.display_name, 'friends'::text;
    return;
  end if;
  insert into public.friend_requests (from_user, to_user) values (me, them.id) on conflict do nothing;
  return query select them.id, them.display_name, 'requested'::text;
end;
$$;

create or replace function public.respond_friend_request(requester uuid, accept boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if not exists (select 1 from public.friend_requests where from_user = requester and to_user = me) then
    raise exception 'No such request';
  end if;
  delete from public.friend_requests where from_user = requester and to_user = me;
  if accept and not public.is_blocked(me, requester) then
    insert into public.friendships (user_low, user_high) values (least(me, requester), greatest(me, requester)) on conflict do nothing;
  end if;
end;
$$;

create or replace function public.my_friend_requests()
returns table (user_id uuid, display_name text, username text, incoming boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.username, r.to_user = auth.uid(), r.created_at
  from public.friend_requests r
  join public.profiles p on p.id = case when r.to_user = auth.uid() then r.from_user else r.to_user end
  where auth.uid() in (r.from_user, r.to_user)
  order by r.created_at desc;
$$;

-- People who asked to add me can see my name (so the request shows who it's from).
create policy "see people with a pending request" on public.profiles
  for select to authenticated
  using (exists (select 1 from public.friend_requests r where (r.from_user = id and r.to_user = auth.uid()) or (r.to_user = id and r.from_user = auth.uid())));

create or replace function public.on_friend_request()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
begin
  select coalesce(nullif(display_name, ''), username, 'Someone') into from_name from public.profiles where id = new.from_user;
  perform public.push_to_user(
    new.to_user,
    from_name || ' wants to pray with you',
    'Accept their request to start a streak and a garden together.',
    jsonb_build_object('type', 'friend_request', 'url', 'saff://add-friend', 'channel', 'saff')
  );
  return new;
end;
$$;

create trigger friend_request_push after insert on public.friend_requests
for each row execute function public.on_friend_request();

-- ───────────────────────── streaks with weekly grace ─────────────────────────
-- A day keeps the streak if each person sent all five, was paused, or missed exactly one
-- prayer while having no other grace in the 7 days before. Grace days still count.
create or replace function public.day_ok(u uuid, d date, last_grace date)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  n int;
begin
  select count(*) into n from public.prayer_logs where user_id = u and prayer_date = d;
  if n >= 5 then
    return 'full';
  end if;
  if public.is_paused(u, d) then
    return 'paused';
  end if;
  if n = 4 and (last_grace is null or last_grace - d >= 7) then
    return 'grace';
  end if;
  return 'no';
end;
$$;

create or replace function public.pair_streak(a uuid, b uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date := current_date;
  n int := 0;
  sa text;
  sb text;
  ga date := null;
  gb date := null;
  steps int := 0;
begin
  if auth.uid() is null or auth.uid() not in (a, b) then
    return 0;
  end if;
  -- Today counts once both have sent all five; it never breaks the streak while in progress.
  if (select count(*) from public.prayer_logs where user_id = a and prayer_date = d) >= 5
     and (select count(*) from public.prayer_logs where user_id = b and prayer_date = d) >= 5 then
    n := 1;
  end if;
  d := d - 1;
  loop
    steps := steps + 1;
    exit when steps > 4000;
    sa := public.day_ok(a, d, ga);
    sb := public.day_ok(b, d, gb);
    exit when sa = 'no' or sb = 'no';
    -- Nothing logged by either and nobody paused: the start of history.
    exit when sa = 'paused' and sb = 'paused'
          and not exists (select 1 from public.prayer_logs where user_id in (a, b) and prayer_date <= d);
    if sa = 'grace' then ga := d; end if;
    if sb = 'grace' then gb := d; end if;
    if sa <> 'paused' and sb <> 'paused' then
      n := n + 1;
    end if;
    exit when not exists (select 1 from public.prayer_logs where user_id in (a, b) and prayer_date < d)
          and not exists (select 1 from public.pauses where user_id in (a, b) and start_date < d);
    d := d - 1;
  end loop;
  return n;
end;
$$;

-- ───────────────────────── saff with friendship age ─────────────────────────
drop function if exists public.my_saff(date);
create function public.my_saff(today date)
returns table (
  friend_id uuid,
  display_name text,
  username text,
  city text,
  streak integer,
  paused boolean,
  had_garden boolean,
  since timestamptz,
  sent_today text[],
  sent_times timestamptz[]
)
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select case when f.user_low = auth.uid() then f.user_high else f.user_low end as fid, f.created_at as since
    from public.friendships f
    where auth.uid() in (f.user_low, f.user_high)
  )
  select p.id,
         p.display_name,
         p.username,
         p.city,
         public.pair_streak(auth.uid(), p.id),
         public.is_paused(p.id, today),
         exists (
           select 1 from public.prayer_logs a
           where a.user_id = auth.uid() and a.prayer_date < today
           group by a.prayer_date
           having count(*) = 5
              and (select count(*) from public.prayer_logs b where b.user_id = p.id and b.prayer_date = a.prayer_date) = 5
         ),
         m.since,
         coalesce(array_agg(l.prayer order by l.sent_at) filter (where l.prayer is not null), '{}'),
         coalesce(array_agg(l.sent_at order by l.sent_at) filter (where l.prayer is not null), '{}')
  from mine m
  join public.profiles p on p.id = m.fid
  left join public.prayer_logs l on l.user_id = p.id and l.prayer_date = today
  group by p.id, p.display_name, p.username, p.city, m.since;
$$;

revoke execute on function public.add_friend_by_username(text) from public, anon;
revoke execute on function public.respond_friend_request(uuid, boolean) from public, anon;
revoke execute on function public.my_friend_requests() from public, anon;
revoke execute on function public.my_saff(date) from public, anon;
revoke execute on function public.day_ok(uuid, date, date) from public, anon, authenticated;
grant execute on function public.add_friend_by_username(text) to authenticated;
grant execute on function public.respond_friend_request(uuid, boolean) to authenticated;
grant execute on function public.my_friend_requests() to authenticated;
grant execute on function public.my_saff(date) to authenticated;

alter publication supabase_realtime add table public.friend_requests;
