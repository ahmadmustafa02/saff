-- One missed prayer per day no longer breaks a streak (was: once per 7 days).
-- A day keeps the streak with 4 or 5 prayers, or while paused. last_grace is kept for the signature.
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
  if n = 4 then
    return 'grace';
  end if;
  return 'no';
end;
$$;

create or replace function public.group_streak(g uuid, today date)
returns integer
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  d date := today;
  n int := 0;
  member record;
  cnt int;
  all_ok boolean;
  any_full boolean;
  steps int := 0;
begin
  if not public.is_group_member(g, auth.uid()) then
    return 0;
  end if;
  loop
    steps := steps + 1;
    exit when steps > 2000;
    all_ok := true;
    any_full := false;
    for member in select user_id, joined_at from public.group_members where group_id = g loop
      continue when member.joined_at::date > d;
      select count(*) into cnt from public.prayer_logs where user_id = member.user_id and prayer_date = d;
      if cnt >= 4 then
        any_full := true;
      elsif public.is_paused(member.user_id, d) then
        null;
      else
        all_ok := false;
      end if;
    end loop;
    if d = today then
      -- Today in progress: count it once everyone is safe (4+), never break on it.
      if all_ok and any_full then
        n := n + 1;
      end if;
    else
      exit when not all_ok or not any_full;
      n := n + 1;
    end if;
    d := d - 1;
  end loop;
  return n;
end;
$$;
