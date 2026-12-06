-- Ending a pause on the day it started left a one-day pause behind (still paused today).
-- Now: started today → the pause is removed; started earlier → it ends yesterday.
create or replace function public.end_pause(today date)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.pauses
   where user_id = auth.uid() and start_date >= today and end_date >= today;
  update public.pauses
     set end_date = today - 1
   where user_id = auth.uid() and start_date < today and end_date >= today;
end;
$$;

-- A pause started and "ended" today still covers today: remove it. (Normal pauses end days later.)
delete from public.pauses where start_date = current_date and end_date = current_date;

revoke execute on function public.end_pause(date) from public, anon;
grant execute on function public.end_pause(date) to authenticated;
