-- Dua requests: ask your saff to make dua for you ("my exam tomorrow"). Friends tap
-- "I made dua" and you get a gentle notification. A request lasts 3 days; you can mark it
-- answered ("Alhamdulillah") and everyone who made dua hears about it.

alter table public.profiles add column if not exists notify_duas boolean not null default true;

create table if not exists public.dua_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 3 and 140),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '3 days',
  answered_at timestamptz
);

create index if not exists dua_requests_user_idx on public.dua_requests (user_id, created_at desc);

create table if not exists public.dua_made (
  request_id bigint not null references public.dua_requests (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);

alter table public.dua_requests enable row level security;
alter table public.dua_made enable row level security;

create policy "see my and my friends' dua requests" on public.dua_requests
  for select to authenticated using (user_id = auth.uid() or public.are_friends(auth.uid(), user_id));
create policy "ask for dua" on public.dua_requests
  for insert to authenticated with check (user_id = auth.uid());
create policy "take back my dua request" on public.dua_requests
  for delete to authenticated using (user_id = auth.uid());

create policy "see duas on my requests or made by me" on public.dua_made
  for select to authenticated using (
    user_id = auth.uid()
    or exists (select 1 from public.dua_requests r where r.id = request_id and r.user_id = auth.uid())
  );
create policy "make dua for a friend" on public.dua_made
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.dua_requests r
       where r.id = request_id
         and r.user_id <> auth.uid()
         and r.expires_at > now()
         and public.are_friends(auth.uid(), r.user_id)
    )
  );
create policy "undo my dua tap" on public.dua_made
  for delete to authenticated using (user_id = auth.uid());

-- At most 3 open requests at a time, so the saff never gets spammed.
create or replace function public.dua_request_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.dua_requests where user_id = new.user_id and expires_at > now() and answered_at is null) >= 3 then
    raise exception 'dua_limit' using errcode = 'P0001', hint = 'You can have 3 open requests at a time.';
  end if;
  new.created_at := now();
  new.expires_at := now() + interval '3 days';
  new.answered_at := null;
  new.body := btrim(new.body);
  return new;
end;
$$;

drop trigger if exists dua_request_limit on public.dua_requests;
create trigger dua_request_limit before insert on public.dua_requests
for each row execute function public.dua_request_limit();

-- New request: tell every friend who has dua notifications on.
create or replace function public.on_dua_requested()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
  friend record;
begin
  select coalesce(nullif(display_name, ''), username, 'A friend') into from_name from public.profiles where id = new.user_id;
  for friend in
    select p.id
      from public.friendships f
      join public.profiles p on p.id = case when f.user_low = new.user_id then f.user_high else f.user_low end
     where new.user_id in (f.user_low, f.user_high)
       and p.notify_duas
  loop
    perform public.push_to_user(
      friend.id,
      from_name || ' asked for your dua 🤲',
      new.body,
      jsonb_build_object('type', 'dua_request', 'url', 'saff://', 'channel', 'saff')
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists dua_requested_push on public.dua_requests;
create trigger dua_requested_push after insert on public.dua_requests
for each row execute function public.on_dua_requested();

-- Someone made dua: a gentle note to the person who asked.
create or replace function public.on_dua_made()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
  owner uuid;
begin
  select user_id into owner from public.dua_requests where id = new.request_id;
  if owner is null or not coalesce((select notify_duas from public.profiles where id = owner), true) then
    return new;
  end if;
  select coalesce(nullif(display_name, ''), username, 'A friend') into from_name from public.profiles where id = new.user_id;
  perform public.push_to_user(
    owner,
    from_name || ' made dua for you 🤲',
    'May Allah make it easy for you.',
    jsonb_build_object('type', 'dua_made', 'url', 'saff://', 'channel', 'saff')
  );
  return new;
end;
$$;

drop trigger if exists dua_made_push on public.dua_made;
create trigger dua_made_push after insert on public.dua_made
for each row execute function public.on_dua_made();

-- "Alhamdulillah, it went well": close the request and tell everyone who made dua.
create or replace function public.answer_dua(request bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  my_name text;
  maker record;
begin
  update public.dua_requests set answered_at = now()
   where id = request and user_id = me and answered_at is null;
  if not found then
    return;
  end if;
  select coalesce(nullif(display_name, ''), username, 'Your friend') into my_name from public.profiles where id = me;
  for maker in
    select m.user_id from public.dua_made m join public.profiles p on p.id = m.user_id
     where m.request_id = request and p.notify_duas
  loop
    perform public.push_to_user(
      maker.user_id,
      'Alhamdulillah 🌸',
      my_name || ' says your dua was answered. JazakAllahu khayran.',
      jsonb_build_object('type', 'dua_answered', 'url', 'saff://', 'channel', 'saff')
    );
  end loop;
end;
$$;

-- Open requests from me and my friends (plus ones answered in the last 3 days), newest first.
create or replace function public.my_duas()
returns table (
  id bigint,
  user_id uuid,
  display_name text,
  body text,
  created_at timestamptz,
  answered_at timestamptz,
  dua_count integer,
  made_by_me boolean,
  made_by text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id,
         r.user_id,
         coalesce(nullif(p.display_name, ''), p.username, 'Friend'),
         r.body,
         r.created_at,
         r.answered_at,
         (select count(*)::int from public.dua_made m where m.request_id = r.id),
         exists (select 1 from public.dua_made m where m.request_id = r.id and m.user_id = auth.uid()),
         -- Only the person who asked sees who made dua.
         case when r.user_id = auth.uid() then
           array(select coalesce(nullif(mp.display_name, ''), mp.username, 'Friend')
                   from public.dua_made m join public.profiles mp on mp.id = m.user_id
                  where m.request_id = r.id order by m.created_at)
         else array[]::text[] end
    from public.dua_requests r
    join public.profiles p on p.id = r.user_id
   where auth.uid() is not null
     and (r.user_id = auth.uid() or public.are_friends(auth.uid(), r.user_id))
     and (r.expires_at > now() or r.answered_at > now() - interval '3 days')
     and (r.answered_at is null or r.answered_at > now() - interval '3 days')
   order by (r.user_id = auth.uid()) desc, r.created_at desc;
$$;

-- ───────────────────────── weekly saff recap ─────────────────────────
-- The last 7 full days for you and your saff together. Group totals only: nobody is ranked.
create or replace function public.saff_week(today date)
returns table (
  members integer,
  possible integer,
  on_time integer,
  made_up integer,
  full_days integer,
  fajr integer,
  dhuhr integer,
  asr integer,
  maghrib integer,
  isha integer,
  fajr_possible integer,
  my_on_time integer,
  my_possible integer
)
language sql
stable
security definer
set search_path = public
as $$
  with me as (select auth.uid() as id),
  people as (
    select (select id from me) as id
    union
    select case when f.user_low = (select id from me) then f.user_high else f.user_low end
      from public.friendships f
     where (select id from me) in (f.user_low, f.user_high)
  ),
  days as (
    select generate_series(today - 7, today - 1, interval '1 day')::date as day
  ),
  slots as (
    select p.id, d.day from people p cross join days d
     where not public.is_paused(p.id, d.day)
  ),
  logs as (
    select l.* from public.prayer_logs l join slots s on s.id = l.user_id and s.day = l.prayer_date
  ),
  per_day as (
    select s.day,
           bool_and((select count(*) from logs l where l.user_id = s.id and l.prayer_date = s.day) = 5) as everyone
      from slots s group by s.day
  )
  select (select count(*)::int from people),
         (select count(*)::int * 5 from slots),
         (select count(*)::int from logs where not made_up),
         (select count(*)::int from logs where made_up),
         (select count(*)::int from per_day where everyone),
         (select count(*)::int from logs where not made_up and prayer = 'fajr'),
         (select count(*)::int from logs where not made_up and prayer = 'dhuhr'),
         (select count(*)::int from logs where not made_up and prayer = 'asr'),
         (select count(*)::int from logs where not made_up and prayer = 'maghrib'),
         (select count(*)::int from logs where not made_up and prayer = 'isha'),
         (select count(*)::int from slots),
         (select count(*)::int from logs where not made_up and user_id = (select id from me)),
         (select count(*)::int * 5 from slots where id = (select id from me))
   where auth.uid() is not null;
$$;

revoke execute on function public.dua_request_limit() from public, anon, authenticated;
revoke execute on function public.answer_dua(bigint) from public, anon;
revoke execute on function public.my_duas() from public, anon;
revoke execute on function public.saff_week(date) from public, anon;
grant execute on function public.answer_dua(bigint) to authenticated;
grant execute on function public.my_duas() to authenticated;
grant execute on function public.saff_week(date) to authenticated;

-- Live updates on the Today screen.
alter publication supabase_realtime add table public.dua_requests;
alter publication supabase_realtime add table public.dua_made;
