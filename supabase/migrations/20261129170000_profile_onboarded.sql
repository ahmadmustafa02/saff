-- Remember on the account that setup is finished, so signing in again (or on a new phone) skips it.
alter table public.profiles add column onboarded boolean not null default false;
update public.profiles set onboarded = true where username is not null and display_name <> '';
