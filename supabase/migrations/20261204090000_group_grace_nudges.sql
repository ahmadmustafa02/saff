-- Group streaks get the same grace as friend streaks: each member may miss one prayer
-- (pray 4 of 5) once every 7 days without breaking the group's streak. Excused days still
-- pause a member, members who joined later don't count before they joined, and today only
-- adds 1 once everyone is done (it never breaks the streak while it's still going).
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
  grace jsonb := '{}'::jsonb;   -- member id → the latest day they used grace (walking back)
  tentative jsonb;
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
    tentative := grace;
    for member in select user_id, joined_at from public.group_members where group_id = g loop
      continue when member.joined_at::date > d;
      select count(*) into cnt from public.prayer_logs where user_id = member.user_id and prayer_date = d;
      if cnt >= 5 then
        any_full := true;
      elsif public.is_paused(member.user_id, d) then
        null;
      elsif cnt = 4 and (tentative ->> member.user_id::text is null or (tentative ->> member.user_id::text)::date - d >= 7) then
        any_full := true;
        tentative := tentative || jsonb_build_object(member.user_id::text, d);
      else
        all_ok := false;
      end if;
    end loop;
    if d = today then
      -- Today in progress: count it only when complete, never break on it.
      if all_ok and any_full then
        n := n + 1;
        grace := tentative;
      end if;
    else
      exit when not all_ok or not any_full;
      n := n + 1;
      grace := tentative;
    end if;
    d := d - 1;
  end loop;
  return n;
end;
$$;

-- Anyone in the same group can nudge you (not only friends), so a group can "nudge the rest".
create or replace function public.share_group(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members x
    join public.group_members y on y.group_id = x.group_id
    where x.user_id = a and y.user_id = b
  );
$$;
revoke execute on function public.share_group(uuid, uuid) from public, anon;
grant execute on function public.share_group(uuid, uuid) to authenticated;

drop policy if exists "nudge my friends" on public.nudges;
create policy "nudge my friends and groupmates" on public.nudges
  for insert to authenticated
  with check (from_user = auth.uid() and (public.are_friends(auth.uid(), to_user) or public.share_group(auth.uid(), to_user)));
