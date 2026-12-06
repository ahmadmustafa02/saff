-- Saff v1, part 2: push notifications, excused pauses, chat, blocking and reports.

create extension if not exists pg_net with schema extensions;

-- ───────────────────────── notification preferences ─────────────────────────
alter table public.profiles
  add column notify_friend_prayers boolean not null default true,
  add column notify_messages boolean not null default true;

-- ───────────────────────── push tokens ─────────────────────────
create table public.push_tokens (
  token text primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

create policy "see my tokens" on public.push_tokens
  for select to authenticated using (user_id = auth.uid());
create policy "add my token" on public.push_tokens
  for insert to authenticated with check (user_id = auth.uid());
create policy "update my token" on public.push_tokens
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "remove my token" on public.push_tokens
  for delete to authenticated using (user_id = auth.uid());

-- Send a push through Expo's push service to every device of one user.
create or replace function public.push_to_user(target uuid, title text, body text, data jsonb default '{}')
returns void
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  msgs jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', title,
           'body', body,
           'data', data,
           'sound', 'default',
           'channelId', coalesce(data ->> 'channel', 'saff')
         ))
    into msgs
    from public.push_tokens t
   where t.user_id = target;
  if msgs is null then
    return;
  end if;
  perform net.http_post(
    url := 'https://exp.host/--/api/v2/push/send',
    body := msgs,
    headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
  );
end;
$$;

revoke execute on function public.push_to_user(uuid, text, text, jsonb) from public, anon, authenticated;

create or replace function public.prayer_label(p text)
returns text
language sql
immutable
as $$
  select case p when 'fajr' then 'Fajr' when 'dhuhr' then 'Dhuhr' when 'asr' then 'Asr'
                when 'maghrib' then 'Maghrib' when 'isha' then 'Isha' else p end;
$$;

-- ───────────────────────── blocks & reports ─────────────────────────
create table public.blocks (
  blocker uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker, blocked),
  check (blocker <> blocked)
);

alter table public.blocks enable row level security;

create policy "see my blocks" on public.blocks
  for select to authenticated using (blocker = auth.uid());
create policy "unblock" on public.blocks
  for delete to authenticated using (blocker = auth.uid());

create or replace function public.is_blocked(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.blocks where (blocker = a and blocked = b) or (blocker = b and blocked = a));
$$;

-- Block someone: also ends the friendship, so they disappear from your saff.
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or target = auth.uid() then
    raise exception 'not allowed';
  end if;
  insert into public.blocks (blocker, blocked) values (auth.uid(), target) on conflict do nothing;
  delete from public.friendships where user_low = least(auth.uid(), target) and user_high = greatest(auth.uid(), target);
end;
$$;

create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reported uuid not null references public.profiles (id) on delete cascade,
  message_id bigint,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;

create policy "file a report" on public.reports
  for insert to authenticated with check (reporter = auth.uid());

-- Adding friends must respect blocks.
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
  if not found or public.is_blocked(me, them.id) then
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
  if not found or public.is_blocked(me, them.id) then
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

-- ───────────────────────── excused pauses ─────────────────────────
-- The server only learns "paused from X to Y". The reason and cycle details stay on the phone.
create table public.pauses (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('haid', 'nifas')),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index pauses_user_idx on public.pauses (user_id, start_date desc);

alter table public.pauses enable row level security;

create policy "see my pauses" on public.pauses
  for select to authenticated using (user_id = auth.uid());

-- Start a pause today. Limits follow the madhab (Hanafi: haid 3–10 days, 15 days of purity
-- between; nifas up to 40. Shafi'i/Maliki/Hanbali: haid up to 15, nifas up to 60).
create or replace function public.start_pause(kind text, madhab text, today date)
returns public.pauses
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  me uuid := auth.uid();
  last_pause public.pauses%rowtype;
  max_days int;
  created public.pauses%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if (select gender from public.profiles where id = me) is distinct from 'sister' then
    raise exception 'Excused mode is only for sisters';
  end if;
  if today not between current_date - 1 and current_date + 1 then
    raise exception 'Invalid date';
  end if;
  select * into last_pause from public.pauses where user_id = me order by start_date desc limit 1;
  if found and last_pause.end_date >= today then
    raise exception 'You are already paused';
  end if;
  if kind = 'haid' and found and last_pause.kind = 'haid' and today - last_pause.end_date < 15 then
    raise exception 'A new period can start 15 days after the last one ended';
  end if;
  max_days := case
    when kind = 'nifas' and madhab = 'hanafi' then 40
    when kind = 'nifas' then 60
    when madhab = 'hanafi' then 10
    else 15
  end;
  insert into public.pauses (user_id, kind, start_date, end_date)
  values (me, kind, today, today + (max_days - 1))
  returning * into created;
  return created;
end;
$$;

-- End the current pause (prayer is due again from today, so today is not paused).
create or replace function public.end_pause(today date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.pauses
     set end_date = greatest(start_date, today - 1)
   where user_id = auth.uid() and end_date >= today and start_date <= today;
  -- Started today and ended today: nothing was paused.
  delete from public.pauses
   where user_id = auth.uid() and start_date = today and end_date = today - 1;
end;
$$;

create or replace function public.is_paused(u uuid, d date)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.pauses where user_id = u and d between start_date and end_date);
$$;

-- ───────────────────────── streaks (with pauses) ─────────────────────────
-- A day keeps the streak alive if each person either sent all five or was paused.
-- Only days where both sent all five make it grow; paused days freeze it.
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
  a_full boolean;
  b_full boolean;
  a_ok boolean;
  b_ok boolean;
  steps int := 0;
begin
  if auth.uid() is null or auth.uid() not in (a, b) then
    return 0;
  end if;
  -- Today doesn't break the streak while it's still in progress.
  select count(*) = 5 into a_full from public.prayer_logs where user_id = a and prayer_date = d;
  select count(*) = 5 into b_full from public.prayer_logs where user_id = b and prayer_date = d;
  if a_full and b_full then
    n := 1;
  end if;
  d := d - 1;
  loop
    steps := steps + 1;
    exit when steps > 4000;
    select count(*) = 5 into a_full from public.prayer_logs where user_id = a and prayer_date = d;
    select count(*) = 5 into b_full from public.prayer_logs where user_id = b and prayer_date = d;
    a_ok := a_full or public.is_paused(a, d);
    b_ok := b_full or public.is_paused(b, d);
    exit when not (a_ok and b_ok);
    if a_full and b_full then
      n := n + 1;
    end if;
    -- Stop at the start of history (nothing logged and nobody paused before this day).
    exit when not exists (select 1 from public.prayer_logs where user_id in (a, b) and prayer_date < d)
          and not exists (select 1 from public.pauses where user_id in (a, b) and start_date < d);
    d := d - 1;
  end loop;
  return n;
end;
$$;

-- My friends with today's progress, our pair streak and a neutral "paused" flag.
drop function if exists public.my_saff(date);
create function public.my_saff(today date)
returns table (
  friend_id uuid,
  display_name text,
  username text,
  city text,
  streak integer,
  paused boolean,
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
         p.username,
         p.city,
         public.pair_streak(auth.uid(), p.id),
         public.is_paused(p.id, today),
         coalesce(array_agg(l.prayer order by l.sent_at) filter (where l.prayer is not null), '{}'),
         coalesce(array_agg(l.sent_at order by l.sent_at) filter (where l.prayer is not null), '{}')
  from mine m
  join public.profiles p on p.id = m.fid
  left join public.prayer_logs l on l.user_id = p.id and l.prayer_date = today
  group by p.id, p.display_name, p.username, p.city;
$$;

-- ───────────────────────── chat ─────────────────────────
create table public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index messages_pair_idx on public.messages (least(sender, recipient), greatest(sender, recipient), created_at desc);
create index messages_recipient_unread_idx on public.messages (recipient) where read_at is null;

alter table public.messages enable row level security;

create policy "see my conversations" on public.messages
  for select to authenticated using (auth.uid() in (sender, recipient));

create policy "message my friends" on public.messages
  for insert to authenticated
  with check (sender = auth.uid() and public.are_friends(sender, recipient) and not public.is_blocked(sender, recipient));

create policy "delete my own message" on public.messages
  for delete to authenticated using (sender = auth.uid());

-- Recipients may only mark messages read.
create policy "mark read" on public.messages
  for update to authenticated using (recipient = auth.uid()) with check (recipient = auth.uid());
revoke update on public.messages from authenticated;
grant update (read_at) on public.messages to authenticated;

-- Chat list: each friend with the last message and my unread count.
create or replace function public.my_chats()
returns table (
  friend_id uuid,
  display_name text,
  username text,
  last_body text,
  last_at timestamptz,
  last_from_me boolean,
  unread integer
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
  ),
  last_msg as (
    select distinct on (m.fid) m.fid, x.body, x.created_at, x.sender = auth.uid() as from_me
    from mine m
    join public.messages x
      on (x.sender = auth.uid() and x.recipient = m.fid) or (x.sender = m.fid and x.recipient = auth.uid())
    order by m.fid, x.created_at desc
  )
  select p.id, p.display_name, p.username, l.body, l.created_at, coalesce(l.from_me, false),
         (select count(*)::int from public.messages u where u.sender = p.id and u.recipient = auth.uid() and u.read_at is null)
  from mine m
  join public.profiles p on p.id = m.fid
  left join last_msg l on l.fid = m.fid
  order by l.created_at desc nulls last, p.display_name;
$$;

-- ───────────────────────── notification triggers ─────────────────────────
create or replace function public.on_nudge_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
begin
  select coalesce(nullif(display_name, ''), username, 'A friend') into from_name from public.profiles where id = new.from_user;
  perform public.push_to_user(
    new.to_user,
    from_name || ' nudged you',
    public.prayer_label(new.prayer) || ' is open. Your saff is waiting for you.',
    jsonb_build_object('type', 'nudge', 'url', 'saff://snap', 'channel', 'saff')
  );
  return new;
end;
$$;

create trigger nudge_push after insert on public.nudges
for each row execute function public.on_nudge_created();

create or replace function public.on_prayer_logged()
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
       and p.notify_friend_prayers
       and not public.is_paused(p.id, new.prayer_date)
       and not exists (
         select 1 from public.prayer_logs l
          where l.user_id = p.id and l.prayer_date = new.prayer_date and l.prayer = new.prayer
       )
  loop
    perform public.push_to_user(
      friend.id,
      from_name || ' prayed ' || public.prayer_label(new.prayer),
      'Your turn. Snap your mat before the time ends.',
      jsonb_build_object('type', 'friend_prayed', 'url', 'saff://snap', 'channel', 'saff')
    );
  end loop;
  return new;
end;
$$;

create trigger prayer_push after insert on public.prayer_logs
for each row execute function public.on_prayer_logged();

create or replace function public.on_message_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
begin
  if not (select notify_messages from public.profiles where id = new.recipient) then
    return new;
  end if;
  select coalesce(nullif(display_name, ''), username, 'A friend') into from_name from public.profiles where id = new.sender;
  perform public.push_to_user(
    new.recipient,
    from_name,
    left(new.body, 140),
    jsonb_build_object('type', 'message', 'url', 'saff://chat/' || new.sender, 'channel', 'messages')
  );
  return new;
end;
$$;

create trigger message_push after insert on public.messages
for each row execute function public.on_message_created();

-- ───────────────────────── grants & realtime ─────────────────────────
revoke execute on function public.block_user(uuid) from public, anon;
revoke execute on function public.start_pause(text, text, date) from public, anon;
revoke execute on function public.end_pause(date) from public, anon;
revoke execute on function public.my_chats() from public, anon;
revoke execute on function public.my_saff(date) from public, anon;
revoke execute on function public.is_paused(uuid, date) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.start_pause(text, text, date) to authenticated;
grant execute on function public.end_pause(date) to authenticated;
grant execute on function public.my_chats() to authenticated;
grant execute on function public.my_saff(date) to authenticated;

alter publication supabase_realtime add table public.messages;
