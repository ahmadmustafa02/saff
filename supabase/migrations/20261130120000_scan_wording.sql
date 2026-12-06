-- Friends' push now says scan instead of snap.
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
      'Your turn. Scan your mat before the time ends.',
      jsonb_build_object('type', 'friend_prayed', 'url', 'saff://snap', 'channel', 'saff')
    );
  end loop;
  return new;
end;
$$;
