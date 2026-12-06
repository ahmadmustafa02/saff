-- Built avatars: a small JSON recipe (face, topi or hijab, beard, glasses, colours) drawn on the phone.
-- Anyone who can already see a profile (me, friends, group members, pending requests) sees the avatar.
alter table public.profiles
  add column avatar jsonb check (avatar is null or (jsonb_typeof(avatar) = 'object' and pg_column_size(avatar) <= 1024));
