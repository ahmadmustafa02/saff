-- Khatam was dropped from v1 (decided 2026-11-29). Remove its tables and functions.
alter publication supabase_realtime drop table public.khatam_parts;
drop function if exists public.khatam_parts_view(uuid);
drop function if exists public.my_khatams();
drop function if exists public.set_juz(uuid, int, text);
drop function if exists public.join_khatam(text);
drop function if exists public.create_khatam(text);
drop table if exists public.khatam_parts;
drop table if exists public.khatam_members;
drop table if exists public.khatams;
drop function if exists public.is_khatam_member(uuid, uuid);
