-- Saff v1, part 3: preset nudges, history, winter gardens, account deletion,
-- groups (streak, chat) and group Quran khatam.

-- ───────────────────────── nudges with a preset message ─────────────────────────
alter table public.nudges add column message text check (char_length(message) <= 80);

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
    coalesce(new.message, public.prayer_label(new.prayer) || ' is open. Your saff is waiting for you.'),
    jsonb_build_object('type', 'nudge', 'url', 'saff://snap', 'channel', 'saff')
  );
  return new;
end;
$$;

-- ───────────────────────── my history (private) ─────────────────────────
-- Per day since `since`: how many prayers I sent on time, and whether I was paused.
create or replace function public.my_history(since date)
returns table (day date, sent integer, paused boolean)
language sql
stable
security definer
set search_path = public
as $$
  with days as (
    select generate_series(since, current_date + 1, interval '1 day')::date as day
  )
  select d.day,
         (select count(*)::int from public.prayer_logs l where l.user_id = auth.uid() and l.prayer_date = d.day),
         public.is_paused(auth.uid(), d.day)
  from days d
  where auth.uid() is not null
  order by d.day;
$$;

-- ───────────────────────── saff with winter + best streak ─────────────────────────
-- "had_garden": we've had at least one full day together, so a 0 streak means winter, not "new".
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
         exists (
           select 1 from public.prayer_logs a
           where a.user_id = auth.uid() and a.prayer_date < today
           group by a.prayer_date
           having count(*) = 5
              and (select count(*) from public.prayer_logs b where b.user_id = p.id and b.prayer_date = a.prayer_date) = 5
         ),
         coalesce(array_agg(l.prayer order by l.sent_at) filter (where l.prayer is not null), '{}'),
         coalesce(array_agg(l.sent_at order by l.sent_at) filter (where l.prayer is not null), '{}')
  from mine m
  join public.profiles p on p.id = m.fid
  left join public.prayer_logs l on l.user_id = p.id and l.prayer_date = today
  group by p.id, p.display_name, p.username, p.city;
$$;

-- ───────────────────────── friends: remove ─────────────────────────
create or replace function public.remove_friend(target uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.friendships
   where user_low = least(auth.uid(), target) and user_high = greatest(auth.uid(), target);
$$;

-- ───────────────────────── delete my account ─────────────────────────
-- Deletes the auth user; every table cascades from profiles. Required by the app stores.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

-- ───────────────────────── groups ─────────────────────────
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  invite_code text not null unique default public.generate_invite_code(),
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index group_members_user_idx on public.group_members (user_id);

create or replace function public.is_group_member(g uuid, u uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = u);
$$;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

create policy "members see their groups" on public.groups
  for select to authenticated using (public.is_group_member(id, auth.uid()));
create policy "creator renames group" on public.groups
  for update to authenticated using (created_by = auth.uid()) with check (created_by = auth.uid());
create policy "members see members" on public.group_members
  for select to authenticated using (public.is_group_member(group_id, auth.uid()));
create policy "leave a group" on public.group_members
  for delete to authenticated using (user_id = auth.uid());

-- Group members can see each other's profiles and snaps too.
create or replace function public.shares_group(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members x join public.group_members y on x.group_id = y.group_id
    where x.user_id = a and y.user_id = b
  );
$$;

create policy "see group members' profiles" on public.profiles
  for select to authenticated using (public.shares_group(auth.uid(), id));
create policy "see group members' snaps" on public.prayer_logs
  for select to authenticated using (public.shares_group(auth.uid(), user_id));

create or replace function public.create_group(group_name text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  created public.groups%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.groups (name, created_by) values (trim(group_name), auth.uid()) returning * into created;
  insert into public.group_members (group_id, user_id) values (created.id, auth.uid());
  return created;
end;
$$;

create or replace function public.join_group(code text)
returns public.groups
language plpgsql
security definer
set search_path = public
as $$
declare
  g public.groups%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select * into g from public.groups where invite_code = upper(trim(code));
  if not found then
    raise exception 'No group has that code';
  end if;
  if (select count(*) from public.group_members where group_id = g.id) >= 50 then
    raise exception 'This group is full';
  end if;
  insert into public.group_members (group_id, user_id) values (g.id, auth.uid()) on conflict do nothing;
  return g;
end;
$$;

-- Consecutive days every member either sent all five or was paused (and at least one prayed all five).
create or replace function public.group_streak(g uuid)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date := current_date - 1;
  n int := 0;
  member record;
  all_ok boolean;
  any_full boolean;
  full_today boolean := true;
  steps int := 0;
begin
  if not public.is_group_member(g, auth.uid()) then
    return 0;
  end if;
  for member in select user_id from public.group_members where group_id = g loop
    if (select count(*) from public.prayer_logs where user_id = member.user_id and prayer_date = current_date) < 5
       and not public.is_paused(member.user_id, current_date) then
      full_today := false;
    end if;
  end loop;
  if full_today then
    n := 1;
  end if;
  loop
    steps := steps + 1;
    exit when steps > 2000;
    all_ok := true;
    any_full := false;
    for member in select user_id, joined_at from public.group_members where group_id = g loop
      continue when member.joined_at::date > d;
      if (select count(*) from public.prayer_logs where user_id = member.user_id and prayer_date = d) = 5 then
        any_full := true;
      elsif not public.is_paused(member.user_id, d) then
        all_ok := false;
      end if;
    end loop;
    exit when not all_ok or not any_full;
    n := n + 1;
    d := d - 1;
  end loop;
  return n;
end;
$$;

create or replace function public.my_groups(today date)
returns table (group_id uuid, name text, invite_code text, members integer, done_today integer, streak integer, is_owner boolean)
language sql
stable
security definer
set search_path = public
as $$
  select g.id, g.name, g.invite_code,
         (select count(*)::int from public.group_members m where m.group_id = g.id),
         (select count(*)::int from public.group_members m
           where m.group_id = g.id
             and (select count(*) from public.prayer_logs l where l.user_id = m.user_id and l.prayer_date = today) = 5),
         public.group_streak(g.id),
         g.created_by = auth.uid()
  from public.groups g
  join public.group_members me on me.group_id = g.id and me.user_id = auth.uid()
  order by g.created_at;
$$;

create or replace function public.group_today(g uuid, today date)
returns table (user_id uuid, display_name text, username text, paused boolean, sent_today text[])
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.username, public.is_paused(p.id, today),
         coalesce((select array_agg(l.prayer order by l.sent_at) from public.prayer_logs l where l.user_id = p.id and l.prayer_date = today), '{}')
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  where m.group_id = g and public.is_group_member(g, auth.uid())
  order by m.joined_at;
$$;

-- Group chat
create table public.group_messages (
  id bigint generated always as identity primary key,
  group_id uuid not null references public.groups (id) on delete cascade,
  sender uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);

create index group_messages_group_idx on public.group_messages (group_id, created_at desc);

alter table public.group_messages enable row level security;

create policy "members read group chat" on public.group_messages
  for select to authenticated using (public.is_group_member(group_id, auth.uid()));
create policy "members write group chat" on public.group_messages
  for insert to authenticated with check (sender = auth.uid() and public.is_group_member(group_id, auth.uid()));
create policy "delete my group message" on public.group_messages
  for delete to authenticated using (sender = auth.uid());

create or replace function public.on_group_message_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
  group_name text;
  member record;
begin
  select coalesce(nullif(display_name, ''), username, 'Someone') into from_name from public.profiles where id = new.sender;
  select name into group_name from public.groups where id = new.group_id;
  for member in
    select m.user_id from public.group_members m join public.profiles p on p.id = m.user_id
     where m.group_id = new.group_id and m.user_id <> new.sender and p.notify_messages
  loop
    perform public.push_to_user(
      member.user_id,
      group_name,
      from_name || ': ' || left(new.body, 120),
      jsonb_build_object('type', 'group_message', 'url', 'saff://group/' || new.group_id, 'channel', 'messages')
    );
  end loop;
  return new;
end;
$$;

create trigger group_message_push after insert on public.group_messages
for each row execute function public.on_group_message_created();

-- ───────────────────────── group Quran khatam ─────────────────────────
create table public.khatams (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 1 and 60),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  invite_code text not null unique default public.generate_invite_code(),
  created_at timestamptz not null default now()
);

create table public.khatam_members (
  khatam_id uuid not null references public.khatams (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (khatam_id, user_id)
);

create table public.khatam_parts (
  khatam_id uuid not null references public.khatams (id) on delete cascade,
  juz int not null check (juz between 1 and 30),
  claimed_by uuid references public.profiles (id) on delete set null,
  done boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (khatam_id, juz)
);

create or replace function public.is_khatam_member(k uuid, u uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.khatam_members where khatam_id = k and user_id = u);
$$;

alter table public.khatams enable row level security;
alter table public.khatam_members enable row level security;
alter table public.khatam_parts enable row level security;

create policy "members see khatam" on public.khatams
  for select to authenticated using (public.is_khatam_member(id, auth.uid()));
create policy "members see khatam members" on public.khatam_members
  for select to authenticated using (public.is_khatam_member(khatam_id, auth.uid()));
create policy "leave khatam" on public.khatam_members
  for delete to authenticated using (user_id = auth.uid());
create policy "members see parts" on public.khatam_parts
  for select to authenticated using (public.is_khatam_member(khatam_id, auth.uid()));

create or replace function public.create_khatam(khatam_title text)
returns public.khatams
language plpgsql
security definer
set search_path = public
as $$
declare
  created public.khatams%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.khatams (title, created_by) values (trim(khatam_title), auth.uid()) returning * into created;
  insert into public.khatam_members (khatam_id, user_id) values (created.id, auth.uid());
  insert into public.khatam_parts (khatam_id, juz) select created.id, generate_series(1, 30);
  return created;
end;
$$;

create or replace function public.join_khatam(code text)
returns public.khatams
language plpgsql
security definer
set search_path = public
as $$
declare
  k public.khatams%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  select * into k from public.khatams where invite_code = upper(trim(code));
  if not found then
    raise exception 'No khatam has that code';
  end if;
  insert into public.khatam_members (khatam_id, user_id) values (k.id, auth.uid()) on conflict do nothing;
  return k;
end;
$$;

-- Claim an unclaimed juz, release my claim, or mark my juz done/undone.
create or replace function public.set_juz(k uuid, part int, action text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_khatam_member(k, auth.uid()) then
    raise exception 'not a member';
  end if;
  if action = 'claim' then
    update public.khatam_parts set claimed_by = auth.uid(), updated_at = now()
     where khatam_id = k and juz = part and claimed_by is null;
    if not found then
      raise exception 'Someone already took this juz';
    end if;
  elsif action = 'release' then
    update public.khatam_parts set claimed_by = null, done = false, updated_at = now()
     where khatam_id = k and juz = part and claimed_by = auth.uid();
  elsif action = 'done' then
    update public.khatam_parts set done = true, updated_at = now()
     where khatam_id = k and juz = part and claimed_by = auth.uid();
  elsif action = 'undone' then
    update public.khatam_parts set done = false, updated_at = now()
     where khatam_id = k and juz = part and claimed_by = auth.uid();
  else
    raise exception 'unknown action';
  end if;
end;
$$;

create or replace function public.my_khatams()
returns table (khatam_id uuid, title text, invite_code text, done integer, claimed integer, members integer)
language sql
stable
security definer
set search_path = public
as $$
  select k.id, k.title, k.invite_code,
         (select count(*)::int from public.khatam_parts p where p.khatam_id = k.id and p.done),
         (select count(*)::int from public.khatam_parts p where p.khatam_id = k.id and p.claimed_by is not null),
         (select count(*)::int from public.khatam_members m where m.khatam_id = k.id)
  from public.khatams k
  join public.khatam_members me on me.khatam_id = k.id and me.user_id = auth.uid()
  order by k.created_at desc;
$$;

create or replace function public.khatam_parts_view(k uuid)
returns table (juz int, claimed_by uuid, claimed_name text, done boolean)
language sql
stable
security definer
set search_path = public
as $$
  select p.juz, p.claimed_by, coalesce(nullif(pr.display_name, ''), pr.username), p.done
  from public.khatam_parts p
  left join public.profiles pr on pr.id = p.claimed_by
  where p.khatam_id = k and public.is_khatam_member(k, auth.uid())
  order by p.juz;
$$;

-- ───────────────────────── grants & realtime ─────────────────────────
revoke execute on function public.my_history(date) from public, anon;
revoke execute on function public.my_saff(date) from public, anon;
revoke execute on function public.remove_friend(uuid) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
revoke execute on function public.create_group(text) from public, anon;
revoke execute on function public.join_group(text) from public, anon;
revoke execute on function public.group_streak(uuid) from public, anon;
revoke execute on function public.my_groups(date) from public, anon;
revoke execute on function public.group_today(uuid, date) from public, anon;
revoke execute on function public.create_khatam(text) from public, anon;
revoke execute on function public.join_khatam(text) from public, anon;
revoke execute on function public.set_juz(uuid, int, text) from public, anon;
revoke execute on function public.my_khatams() from public, anon;
revoke execute on function public.khatam_parts_view(uuid) from public, anon;
grant execute on function public.my_history(date) to authenticated;
grant execute on function public.my_saff(date) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.delete_my_account() to authenticated;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.group_streak(uuid) to authenticated;
grant execute on function public.my_groups(date) to authenticated;
grant execute on function public.group_today(uuid, date) to authenticated;
grant execute on function public.create_khatam(text) to authenticated;
grant execute on function public.join_khatam(text) to authenticated;
grant execute on function public.set_juz(uuid, int, text) to authenticated;
grant execute on function public.my_khatams() to authenticated;
grant execute on function public.khatam_parts_view(uuid) to authenticated;

alter publication supabase_realtime add table public.group_messages;
alter publication supabase_realtime add table public.khatam_parts;
