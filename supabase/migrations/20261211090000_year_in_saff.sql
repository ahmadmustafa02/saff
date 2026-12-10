-- Year in Saff: your own year (or Ramadan) in prayers, for the shareable story.
-- Only your numbers, never anyone else's, and nobody is ranked.

create or replace function public.my_year(from_day date, to_day date)
returns json
language sql
stable
security definer
set search_path = public
as $$
  with me as (select auth.uid() as id),
  logs as (
    select l.prayer_date, l.prayer, l.made_up
      from public.prayer_logs l
     where l.user_id = (select id from me)
       and l.prayer_date between from_day and to_day
  ),
  days as (
    select d::date as day,
           (select count(*) from logs l where l.prayer_date = d::date and not l.made_up)::int as on_time,
           (select count(*) from logs l where l.prayer_date = d::date)::int as prayed
      from generate_series(from_day, to_day, interval '1 day') d
  ),
  -- Runs of days with all five prayed (on time or made up), for the longest streak.
  runs as (
    select day, day - (row_number() over (order by day))::int as grp
      from days where prayed = 5
  ),
  months as (
    select date_trunc('month', prayer_date)::date as month, count(*)::int as n
      from logs where not made_up group by 1
  )
  select json_build_object(
    'on_time', (select count(*) from logs where not made_up),
    'made_up', (select count(*) from logs where made_up),
    'fajr', (select count(*) from logs where not made_up and prayer = 'fajr'),
    'dhuhr', (select count(*) from logs where not made_up and prayer = 'dhuhr'),
    'asr', (select count(*) from logs where not made_up and prayer = 'asr'),
    'maghrib', (select count(*) from logs where not made_up and prayer = 'maghrib'),
    'isha', (select count(*) from logs where not made_up and prayer = 'isha'),
    'full_days', (select count(*) from days where prayed = 5),
    'longest_streak', coalesce((select max(c) from (select count(*) as c from runs group by grp) r), 0),
    'days', (select coalesce(json_agg(on_time order by day), '[]'::json) from days),
    'months', (select coalesce(json_agg(json_build_object('month', month, 'n', n) order by month), '[]'::json) from months),
    'duas_made', (select count(*) from public.dua_made m
                   where m.user_id = (select id from me) and m.created_at::date between from_day and to_day),
    'duas_received', (select count(*) from public.dua_made m join public.dua_requests r on r.id = m.request_id
                       where r.user_id = (select id from me) and m.created_at::date between from_day and to_day),
    'nudges_sent', (select count(*) from public.nudges n
                     where n.from_user = (select id from me) and n.prayer_date between from_day and to_day),
    'friends', (select count(*) from public.friendships f where (select id from me) in (f.user_low, f.user_high))
  )
  where auth.uid() is not null
    and to_day >= from_day
    and to_day - from_day <= 400;
$$;

revoke execute on function public.my_year(date, date) from public, anon;
grant execute on function public.my_year(date, date) to authenticated;
