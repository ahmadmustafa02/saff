-- Offline scans: the mat check runs on the phone, so a scan can happen with no internet.
-- The app keeps it and sends it later with the time of the scan. The server accepts that
-- time only if it is in the past and recent (12 hours); a time in the future becomes now().
-- The window check on the table still applies to the scan time.
create or replace function public.prayer_logs_stamp()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.sent_at is null or new.sent_at > now() then
    new.sent_at := now();
  elsif new.sent_at < now() - interval '12 hours' then
    raise exception 'scan is too old to send' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists prayer_logs_stamp on public.prayer_logs;
create trigger prayer_logs_stamp before insert on public.prayer_logs
  for each row execute function public.prayer_logs_stamp();
