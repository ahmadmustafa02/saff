-- Streaks use the phone's prayer day (Fajr to Fajr, local time) instead of the server's UTC date,
-- and today counts as soon as both people are safe for the day (all five, or four with the weekly grace).
-- Nudges: again after 5 minutes, and people can turn nudge notifications off.
-- "Ali prayed Asr" also reaches friends who already prayed it.

-- ───────────────────────── pair streak ─────────────────────────
drop function if exists public.my_saff(date);
drop function if exists public.pair_streak(uuid, uuid);

create function public.pair_streak(a uuid, b uuid, today date)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date := today;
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
  -- Today never breaks the streak while it's in progress; it counts once both are safe.
  sa := public.day_ok(a, d, null);
  sb := public.day_ok(b, d, null);
  if sa in ('full', 'grace') and sb in ('full', 'grace') then
    n := 1;
    if sa = 'grace' then ga := d; end if;
    if sb = 'grace' then gb := d; end if;
  end if;
  d := d - 1;
  loop
    steps := steps + 1;
    exit when steps > 4000;
    sa := public.day_ok(a, d, ga);
    sb := public.day_ok(b, d, gb);
    exit when sa = 'no' or sb = 'no';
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
         public.pair_streak(auth.uid(), p.id, today),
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

-- ───────────────────────── group streak ─────────────────────────
drop function if exists public.my_groups(date);
drop function if exists public.group_streak(uuid);

create function public.group_streak(g uuid, today date)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date := today - 1;
  n int := 0;
  member record;
  all_ok boolean;
  any_full boolean;
  full_today boolean := true;
  any_full_today boolean := false;
  steps int := 0;
begin
  if not public.is_group_member(g, auth.uid()) then
    return 0;
  end if;
  for member in select user_id from public.group_members where group_id = g loop
    if (select count(*) from public.prayer_logs where user_id = member.user_id and prayer_date = today) >= 5 then
      any_full_today := true;
    elsif not public.is_paused(member.user_id, today) then
      full_today := false;
    end if;
  end loop;
  if full_today and any_full_today then
    n := 1;
  end if;
  loop
    steps := steps + 1;
    exit when steps > 2000;
    all_ok := true;
    any_full := false;
    for member in select user_id, joined_at from public.group_members where group_id = g loop
      continue when member.joined_at::date > d;
      if (select count(*) from public.prayer_logs where user_id = member.user_id and prayer_date = d) >= 5 then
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

create function public.my_groups(today date)
returns table (group_id uuid, name text, invite_code text, members integer, done_today integer, streak integer, is_admin boolean)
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
         public.group_streak(g.id, today),
         me.role = 'admin'
  from public.groups g
  join public.group_members me on me.group_id = g.id and me.user_id = auth.uid()
  order by g.created_at desc;
$$;

-- ───────────────────────── nudges: every 5 minutes ─────────────────────────
alter table public.nudges drop constraint if exists nudges_from_user_to_user_prayer_date_prayer_key;
create index if not exists nudges_pair_recent_idx on public.nudges (from_user, to_user, created_at desc);

create or replace function public.nudge_cooldown()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.nudges
     where from_user = new.from_user and to_user = new.to_user
       and created_at > now() - interval '5 minutes'
  ) then
    raise exception 'nudge_cooldown' using errcode = 'P0001', hint = 'You can nudge again in a few minutes.';
  end if;
  return new;
end;
$$;

drop trigger if exists nudge_cooldown on public.nudges;
create trigger nudge_cooldown before insert on public.nudges
for each row execute function public.nudge_cooldown();

-- ───────────────────────── nudge notifications toggle ─────────────────────────
alter table public.profiles add column if not exists notify_nudges boolean not null default true;

create or replace function public.on_nudge_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  from_name text;
begin
  if not coalesce((select notify_nudges from public.profiles where id = new.to_user), true) then
    return new;
  end if;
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

-- ───────────────────────── "Ali prayed Asr" for every friend ─────────────────────────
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
    select p.id,
           exists (
             select 1 from public.prayer_logs l
              where l.user_id = p.id and l.prayer_date = new.prayer_date and l.prayer = new.prayer
           ) as already
      from public.friendships f
      join public.profiles p on p.id = case when f.user_low = new.user_id then f.user_high else f.user_low end
     where new.user_id in (f.user_low, f.user_high)
       and p.notify_friend_prayers
       and not public.is_paused(p.id, new.prayer_date)
  loop
    perform public.push_to_user(
      friend.id,
      from_name || ' prayed ' || public.prayer_label(new.prayer),
      case when friend.already
        then 'You both prayed ' || public.prayer_label(new.prayer) || '. Your saff is complete.'
        else 'Your turn. Scan your mat before the time ends.' end,
      jsonb_build_object('type', 'friend_prayed', 'url', case when friend.already then 'saff://' else 'saff://snap' end, 'channel', 'saff')
    );
  end loop;
  return new;
end;
$$;

revoke execute on function public.pair_streak(uuid, uuid, date) from public, anon;
revoke execute on function public.group_streak(uuid, date) from public, anon;
revoke execute on function public.my_saff(date) from public, anon;
revoke execute on function public.my_groups(date) from public, anon;
revoke execute on function public.nudge_cooldown() from public, anon, authenticated;
grant execute on function public.pair_streak(uuid, uuid, date) to authenticated;
grant execute on function public.group_streak(uuid, date) to authenticated;
grant execute on function public.my_saff(date) to authenticated;
grant execute on function public.my_groups(date) to authenticated;
