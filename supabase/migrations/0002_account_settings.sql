-- Lets people change their username and delete their account.

grant update (username) on public.profiles to authenticated;

-- Deleting the login removes the profile, pets, diary, follows and likes with
-- it. Locals stay, because other people's reviews are on them, but lose any
-- photo this person took. The app empties their photo folder first.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  update public.animals set photo_path = null where photo_path::text like auth.uid()::text || '/%';
  delete from auth.users where id = auth.uid();
end;
$$;
revoke execute on function public.delete_account() from public, anon, authenticated;
grant execute on function public.delete_account() to authenticated;
