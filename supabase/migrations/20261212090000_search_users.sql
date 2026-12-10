-- Search people by the start of their username, for the Add friends search box.
-- Returns up to 15 matches with how they relate to you, so the app can show Add / Sent / Friends.
create or replace function public.search_users(q text)
returns table (id uuid, username text, display_name text, status text)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  term text := lower(trim(both '@' from trim(coalesce(q, ''))));
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if length(term) < 2 then
    return;
  end if;
  -- Treat % and _ as plain characters, not wildcards.
  term := replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_');
  return query
    select p.id, p.username, p.display_name,
      case
        when public.are_friends(me, p.id) then 'friends'
        when exists (select 1 from public.friend_requests r where r.from_user = me and r.to_user = p.id) then 'requested'
        when exists (select 1 from public.friend_requests r where r.from_user = p.id and r.to_user = me) then 'incoming'
        else 'none'
      end
    from public.profiles p
    where p.username like term || '%'
      and p.id <> me
      and not public.is_blocked(me, p.id)
    order by (p.username = term) desc, length(p.username), p.username
    limit 15;
end;
$$;

revoke execute on function public.search_users(text) from public, anon;
grant execute on function public.search_users(text) to authenticated;
