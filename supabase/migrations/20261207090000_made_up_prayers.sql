-- Making up a missed prayer (qada).
-- A missed prayer can be made up after its time has ended by scanning the mat. It's saved as a
-- normal prayer log with made_up = true, so it completes the day and keeps streaks (every streak
-- counts a day's logs). Friends see it as "made up", never as on time.

alter table public.prayer_logs add column if not exists made_up boolean not null default false;

-- The old check required every scan to be inside the prayer's window. Made-up prayers come after it.
do $$
declare
  c record;
begin
  for c in
    select conname from pg_constraint
     where conrelid = 'public.prayer_logs'::regclass
       and contype = 'c'
       and pg_get_constraintdef(oid) ilike '%sent_at%'
  loop
    execute format('alter table public.prayer_logs drop constraint %I', c.conname);
  end loop;
end;
$$;

alter table public.prayer_logs add constraint prayer_logs_sent_in_window check (
  (not made_up and sent_at >= window_start - interval '2 minutes' and sent_at <= window_end + interval '2 minutes')
  or (made_up and sent_at >= window_end - interval '2 minutes')
);

-- Time stamps. On time: the phone's scan time is trusted if recent (offline scans).
-- Made up: always the server's time, only once the prayer's time is over, and only for the
-- current or previous prayer day (the app shows today's prayers; Fajr to Fajr).
create or replace function public.prayer_logs_stamp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.made_up then
    new.sent_at := now();
    if new.window_end > now() + interval '2 minutes' then
      raise exception 'this prayer is still open: scan it on time' using errcode = '23514';
    end if;
    if new.prayer_date < current_date - 1 then
      raise exception 'that day is too far back to make up here' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.sent_at is null or new.sent_at > now() then
    new.sent_at := now();
  elsif new.sent_at < now() - interval '12 hours' then
    raise exception 'scan is too old to send' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Your saff: also say which of today's prayers were made up.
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
  sent_times timestamptz[],
  made_up_today text[]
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
         coalesce(array_agg(l.sent_at order by l.sent_at) filter (where l.prayer is not null), '{}'),
         coalesce(array_agg(l.prayer order by l.sent_at) filter (where l.prayer is not null and l.made_up), '{}')
  from mine m
  join public.profiles p on p.id = m.fid
  left join public.prayer_logs l on l.user_id = p.id and l.prayer_date = today
  group by p.id, p.display_name, p.username, p.city, m.since;
$$;

revoke execute on function public.my_saff(date) from public, anon;
grant execute on function public.my_saff(date) to authenticated;

-- Friends get "Ali prayed Asr" for on-time prayers only. A make-up is quiet: no push.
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
  if new.made_up then
    return new;
  end if;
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
