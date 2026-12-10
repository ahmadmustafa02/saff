-- Dua requests, safer and tidier:
-- 1. Abusive words are refused on the server too (the app already refuses them).
-- 2. Friends can report a request (it goes to the reports table with the request attached).
-- 3. Answered requests show "Answered, alhamdulillah" for 24 hours, then disappear for everyone.

alter table public.reports add column if not exists dua_id bigint references public.dua_requests (id) on delete set null;

create or replace function public.dua_request_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if lower(new.body) ~ '\m(fuck\w*|motherfucker|shit|bitch|bastard|asshole|dick|cunt|slut|whore|nigg\w*|faggot|porn\w*|pussy|cock|sex\w*|nude\w*|bhenchod|behenchod|bhanchod|madarchod|maderchod|chutiy\w*|chutia|harami|haramzad\w*|kanjar|kanjri|gandu|randi|lun|lund|phudi|kutta|kutti|khotey)\M' then
    raise exception 'dua_words' using errcode = 'P0001', hint = 'Please keep it kind.';
  end if;
  if (select count(*) from public.dua_requests where user_id = new.user_id and expires_at > now() and answered_at is null) >= 3 then
    raise exception 'dua_limit' using errcode = 'P0001', hint = 'You can have 3 open requests at a time.';
  end if;
  new.created_at := now();
  new.expires_at := now() + interval '3 days';
  new.answered_at := null;
  new.body := btrim(new.body);
  return new;
end;
$$;

revoke execute on function public.dua_request_limit() from public, anon, authenticated;

-- Open requests (3 days), or answered in the last 24 hours.
create or replace function public.my_duas()
returns table (
  id bigint,
  user_id uuid,
  display_name text,
  body text,
  created_at timestamptz,
  answered_at timestamptz,
  dua_count integer,
  made_by_me boolean,
  made_by text[]
)
language sql
stable
security definer
set search_path = public
as $$
  select r.id,
         r.user_id,
         coalesce(nullif(p.display_name, ''), p.username, 'Friend'),
         r.body,
         r.created_at,
         r.answered_at,
         (select count(*)::int from public.dua_made m where m.request_id = r.id),
         exists (select 1 from public.dua_made m where m.request_id = r.id and m.user_id = auth.uid()),
         case when r.user_id = auth.uid() then
           array(select coalesce(nullif(mp.display_name, ''), mp.username, 'Friend')
                   from public.dua_made m join public.profiles mp on mp.id = m.user_id
                  where m.request_id = r.id order by m.created_at)
         else array[]::text[] end
    from public.dua_requests r
    join public.profiles p on p.id = r.user_id
   where auth.uid() is not null
     and (r.user_id = auth.uid() or public.are_friends(auth.uid(), r.user_id))
     and case when r.answered_at is null then r.expires_at > now()
              else r.answered_at > now() - interval '24 hours' end
   order by (r.user_id = auth.uid()) desc, r.created_at desc;
$$;

revoke execute on function public.my_duas() from public, anon;
grant execute on function public.my_duas() to authenticated;
