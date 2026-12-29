-- A picture of the person, from their own folder. Without one, the website
-- shows their initials.
alter table public.profiles
  add column photo_path public.photo_path,
  add constraint profiles_own_photo check (photo_path::text like id::text || '/%');
grant update (photo_path) on public.profiles to authenticated;
