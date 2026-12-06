-- Excused mode, private for real: the server keeps only "paused from X to Y".
-- Whether it's a period or after childbirth stays on the phone, which also checks the madhab
-- limits and the 15 days of purity. The server only caps a pause at 60 days (the longest nifas).

alter table public.pauses drop column if exists kind;

drop function if exists public.start_pause(text, text, date);

create or replace function public.start_pause(days integer, today date)
returns public.pauses
language plpgsql
security definer
set search_path = public
as $$
#variable_conflict use_variable
declare
  me uuid := auth.uid();
  last_pause public.pauses%rowtype;
  created public.pauses%rowtype;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if (select gender from public.profiles where id = me) is distinct from 'sister' then
    raise exception 'Excused mode is only for sisters';
  end if;
  if today not between current_date - 1 and current_date + 1 then
    raise exception 'Invalid date';
  end if;
  if days is null or days < 1 or days > 60 then
    raise exception 'Invalid length';
  end if;
  select * into last_pause from public.pauses where user_id = me order by start_date desc limit 1;
  if found and last_pause.end_date >= today then
    raise exception 'You are already paused';
  end if;
  insert into public.pauses (user_id, start_date, end_date)
  values (me, today, today + (days - 1))
  returning * into created;
  return created;
end;
$$;

revoke execute on function public.start_pause(integer, date) from public, anon;
grant execute on function public.start_pause(integer, date) to authenticated;
