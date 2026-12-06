-- Groups that work like normal groups: the creator is admin, admins add friends and remove members,
-- leaving hands admin to the next member, and an empty group is deleted.

alter table public.group_members
  add column role text not null default 'member' check (role in ('admin', 'member'));

update public.group_members m set role = 'admin'
  from public.groups g
 where g.id = m.group_id and g.created_by = m.user_id;

-- Groups everyone already left.
delete from public.groups g where not exists (select 1 from public.group_members m where m.group_id = g.id);

-- Groups with members but no admin (the creator left): the longest-standing member becomes admin.
update public.group_members m set role = 'admin'
 where (m.group_id, m.user_id) in (
   select distinct on (x.group_id) x.group_id, x.user_id
     from public.group_members x
    where not exists (select 1 from public.group_members a where a.group_id = x.group_id and a.role = 'admin')
    order by x.group_id, x.joined_at
 );

create or replace function public.is_group_admin(g uuid, u uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = u and role = 'admin');
$$;

-- Membership changes only go through the functions below.
drop policy if exists "leave a group" on public.group_members;
drop policy if exists "creator renames group" on public.groups;

-- Live updates when I'm added to or removed from a group.
alter table public.group_members replica identity full;
alter publication supabase_realtime add table public.group_members;

-- Adds friends of the caller to a group (skips anyone who isn't a friend or is already in). Returns how many joined.
create or replace function public.add_members_internal(g uuid, member_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  target uuid;
  added integer := 0;
  room integer;
  from_name text;
  group_name text;
begin
  select 50 - count(*) into room from public.group_members where group_id = g;
  select coalesce(nullif(display_name, ''), username, 'A friend') into from_name from public.profiles where id = auth.uid();
  select name into group_name from public.groups where id = g;
  foreach target in array coalesce(member_ids, '{}') loop
    exit when room <= 0;
    continue when target = auth.uid() or not public.are_friends(auth.uid(), target);
    insert into public.group_members (group_id, user_id, role) values (g, target, 'member') on conflict do nothing;
    if found then
      added := added + 1;
      room := room - 1;
      perform public.push_to_user(
        target,
        group_name,
        from_name || ' added you to the group',
        jsonb_build_object('type', 'group_added', 'url', 'saff://group/' || g, 'channel', 'saff')
      );
    end if;
  end loop;
  return added;
end;
$$;

drop function if exists public.create_group(text);
create function public.create_group(group_name text, member_ids uuid[] default '{}')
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
  insert into public.group_members (group_id, user_id, role) values (created.id, auth.uid(), 'admin');
  perform public.add_members_internal(created.id, member_ids);
  return created;
end;
$$;

create or replace function public.add_group_members(g uuid, member_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_group_admin(g, auth.uid()) then
    raise exception 'Only admins can add people';
  end if;
  return public.add_members_internal(g, member_ids);
end;
$$;

create or replace function public.remove_group_member(g uuid, target uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_group_admin(g, auth.uid()) then
    raise exception 'Only admins can remove people';
  end if;
  if target = auth.uid() then
    raise exception 'Use leave instead';
  end if;
  delete from public.group_members where group_id = g and user_id = target;
end;
$$;

create or replace function public.set_group_admin(g uuid, target uuid, make_admin boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_group_admin(g, auth.uid()) then
    raise exception 'Only admins can do that';
  end if;
  if not make_admin and (select count(*) from public.group_members where group_id = g and role = 'admin') <= 1 then
    raise exception 'A group needs at least one admin';
  end if;
  update public.group_members set role = case when make_admin then 'admin' else 'member' end
   where group_id = g and user_id = target;
end;
$$;

create or replace function public.rename_group(g uuid, new_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_group_admin(g, auth.uid()) then
    raise exception 'Only admins can rename the group';
  end if;
  update public.groups set name = trim(new_name) where id = g;
end;
$$;

-- Leave. If I was the last admin, the longest-standing member takes over; the last one out deletes the group.
create or replace function public.leave_group(g uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.group_members where group_id = g and user_id = auth.uid();
  if not exists (select 1 from public.group_members where group_id = g) then
    delete from public.groups where id = g;
  elsif not exists (select 1 from public.group_members where group_id = g and role = 'admin') then
    update public.group_members set role = 'admin'
     where group_id = g and user_id = (select user_id from public.group_members where group_id = g order by joined_at limit 1);
  end if;
end;
$$;

drop function if exists public.my_groups(date);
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
         public.group_streak(g.id),
         me.role = 'admin'
  from public.groups g
  join public.group_members me on me.group_id = g.id and me.user_id = auth.uid()
  order by g.created_at desc;
$$;

drop function if exists public.group_today(uuid, date);
create function public.group_today(g uuid, today date)
returns table (user_id uuid, display_name text, username text, is_admin boolean, paused boolean, sent_today text[])
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.display_name, p.username, m.role = 'admin', public.is_paused(p.id, today),
         coalesce((select array_agg(l.prayer order by l.sent_at) from public.prayer_logs l where l.user_id = p.id and l.prayer_date = today), '{}')
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  where m.group_id = g and public.is_group_member(g, auth.uid())
  order by m.joined_at;
$$;

revoke execute on function public.add_members_internal(uuid, uuid[]) from public, anon, authenticated;
revoke execute on function public.is_group_admin(uuid, uuid) from public, anon;
revoke execute on function public.create_group(text, uuid[]) from public, anon;
revoke execute on function public.add_group_members(uuid, uuid[]) from public, anon;
revoke execute on function public.remove_group_member(uuid, uuid) from public, anon;
revoke execute on function public.set_group_admin(uuid, uuid, boolean) from public, anon;
revoke execute on function public.rename_group(uuid, text) from public, anon;
revoke execute on function public.leave_group(uuid) from public, anon;
revoke execute on function public.my_groups(date) from public, anon;
revoke execute on function public.group_today(uuid, date) from public, anon;
grant execute on function public.is_group_admin(uuid, uuid) to authenticated;
grant execute on function public.create_group(text, uuid[]) to authenticated;
grant execute on function public.add_group_members(uuid, uuid[]) to authenticated;
grant execute on function public.remove_group_member(uuid, uuid) to authenticated;
grant execute on function public.set_group_admin(uuid, uuid, boolean) to authenticated;
grant execute on function public.rename_group(uuid, text) to authenticated;
grant execute on function public.leave_group(uuid) to authenticated;
grant execute on function public.my_groups(date) to authenticated;
grant execute on function public.group_today(uuid, date) to authenticated;
