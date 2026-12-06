-- Saff v1 schema: profiles, friendships, prayer logs, nudges, streaks.
-- Privacy principles: snap photos never reach the server; friends only see "sent at" times.

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 32),
  -- Unique @username, Snapchat-style: lowercase letters, numbers, dot and underscore, 3–20 chars.
  username text unique check (username ~ '^[a-z0-9_.]{3,20}$'),
  gender text check (gender in ('brother', 'sister')),
  city text check (char_length(city) <= 64),
  -- Short code friends type to add each other (no ambiguous characters).
  invite_code text not null unique,
  created_at timestamptz not null default now()
);

create or replace function public.generate_invite_code()
returns text
language plpgsql
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.profiles where invite_code = code);
  end loop;
  return code;
end;
$$;

-- Every new auth user (anonymous included) gets a profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, invite_code) values (new.id, public.generate_invite_code());
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- ───────────────────────── friendships ─────────────────────────
-- One row per pair, stored with user_low < user_high so a pair can't be duplicated.
create table public.friendships (
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_low, user_high),
  check (user_low < user_high)
);

create index friendships_user_high_idx on public.friendships (user_high);

create or replace function public.are_friends(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.friendships
    where user_low = least(a, b) and user_high = greatest(a, b)
  );
$$;

-- Add a friend by their invite code. Returns the friend's public profile fields.
create or replace function public.add_friend_by_code(code text)
returns table (id uuid, display_name text, city text)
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
  select * into them from public.profiles p where p.invite_code = upper(trim(code));
  if not found then
    raise exception 'No one has that code';
  end if;
  if them.id = me then
    raise exception 'That is your own code';
  end if;
  insert into public.friendships (user_low, user_high)
  values (least(me, them.id), greatest(me, them.id))
  on conflict do nothing;
  return query select them.id, them.display_name, them.city;
end;
$$;

-- Add a friend by @username.
create or replace function public.add_friend_by_username(handle text)
returns table (id uuid, display_name text, city text)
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
  if not found then
    raise exception 'No one has that username';
  end if;
  if them.id = me then
    raise exception 'That is you';
  end if;
  insert into public.friendships (user_low, user_high)
  values (least(me, them.id), greatest(me, them.id))
  on conflict do nothing;
  return query select them.id, them.display_name, them.city;
end;
$$;

-- Lets the sign-up screen say "taken" before submitting.
create or replace function public.username_available(handle text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select not exists (select 1 from public.profiles where username = lower(trim(handle)));
$$;

-- ───────────────────────── prayer logs ─────────────────────────
-- One row per on-time Salah Snap. The client sends the prayer window it computed;
-- the server stamps sent_at itself and rejects snaps outside the window.
create table public.prayer_logs (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  prayer_date date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  window_start timestamptz not null,
  window_end timestamptz not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, prayer_date, prayer),
  check (window_end > window_start and window_end - window_start < interval '20 hours'),
  check (sent_at >= window_start - interval '2 minutes' and sent_at <= window_end + interval '2 minutes')
);

create index prayer_logs_date_idx on public.prayer_logs (prayer_date);

-- ───────────────────────── nudges ─────────────────────────
create table public.nudges (
  id bigint generated always as identity primary key,
  from_user uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  to_user uuid not null references public.profiles (id) on delete cascade,
  prayer_date date not null,
  prayer text not null check (prayer in ('fajr', 'dhuhr', 'asr', 'maghrib', 'isha')),
  created_at timestamptz not null default now(),
  -- One nudge per friend per prayer: no spamming.
  unique (from_user, to_user, prayer_date, prayer)
);

-- ───────────────────────── streaks ─────────────────────────
-- Consecutive days (ending today or yesterday) on which BOTH people sent all five prayers.
create or replace function public.pair_streak(a uuid, b uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $$
  with both_full as (
    select prayer_date
    from public.prayer_logs
    where user_id in (a, b)
    group by prayer_date
    having count(*) filter (where user_id = a) = 5
       and count(*) filter (where user_id = b) = 5
  ),
  islands as (
    select prayer_date,
           prayer_date + (row_number() over (order by prayer_date desc))::int as grp
    from both_full
  ),
  latest as (
    select grp from islands order by prayer_date desc limit 1
  )
  select case
    when (select max(prayer_date) from both_full) >= current_date - 1
      then (select count(*)::int from islands where grp = (select grp from latest))
    else 0
  end
  where auth.uid() in (a, b);
$$;

-- My friends with today's progress and our pair streak, in one call for the Today screen.
create or replace function public.my_saff(today date)
returns table (
  friend_id uuid,
  display_name text,
  city text,
  streak integer,
  sent_today text[],
  sent_times timestamptz[]
)
language sql
stable
security definer
set search_path = public
as $$
  with mine as (
    select case when f.user_low = auth.uid() then f.user_high else f.user_low end as fid
    from public.friendships f
    where auth.uid() in (f.user_low, f.user_high)
  )
  select p.id,
         p.display_name,
         p.city,
         public.pair_streak(auth.uid(), p.id),
         coalesce(array_agg(l.prayer order by l.sent_at) filter (where l.prayer is not null), '{}'),
         coalesce(array_agg(l.sent_at order by l.sent_at) filter (where l.prayer is not null), '{}')
  from mine m
  join public.profiles p on p.id = m.fid
  left join public.prayer_logs l on l.user_id = p.id and l.prayer_date = today
  group by p.id, p.display_name, p.city;
$$;

-- ───────────────────────── row level security ─────────────────────────
alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.prayer_logs enable row level security;
alter table public.nudges enable row level security;

create policy "see myself and my friends" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.are_friends(auth.uid(), id));

create policy "edit my own profile" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "see my friendships" on public.friendships
  for select to authenticated
  using (auth.uid() in (user_low, user_high));

create policy "remove a friendship I'm in" on public.friendships
  for delete to authenticated
  using (auth.uid() in (user_low, user_high));

create policy "see my and my friends' snaps" on public.prayer_logs
  for select to authenticated
  using (user_id = auth.uid() or public.are_friends(auth.uid(), user_id));

create policy "log my own snaps" on public.prayer_logs
  for insert to authenticated
  with check (user_id = auth.uid());

create policy "undo my own snap" on public.prayer_logs
  for delete to authenticated
  using (user_id = auth.uid());

create policy "see nudges to or from me" on public.nudges
  for select to authenticated
  using (auth.uid() in (from_user, to_user));

create policy "nudge my friends" on public.nudges
  for insert to authenticated
  with check (from_user = auth.uid() and public.are_friends(auth.uid(), to_user));

create policy "take back my nudge" on public.nudges
  for delete to authenticated
  using (from_user = auth.uid());

-- Functions callable by signed-in users only.
revoke execute on function public.add_friend_by_code(text) from public, anon;
revoke execute on function public.pair_streak(uuid, uuid) from public, anon;
revoke execute on function public.my_saff(date) from public, anon;
revoke execute on function public.add_friend_by_username(text) from public, anon;
grant execute on function public.add_friend_by_username(text) to authenticated;
grant execute on function public.username_available(text) to anon, authenticated;
grant execute on function public.add_friend_by_code(text) to authenticated;
grant execute on function public.pair_streak(uuid, uuid) to authenticated;
grant execute on function public.my_saff(date) to authenticated;

-- Live updates for the Today screen (friends' snaps and nudges).
alter publication supabase_realtime add table public.prayer_logs;
alter publication supabase_realtime add table public.nudges;
