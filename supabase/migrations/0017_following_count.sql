-- Everyone can see how many people someone follows, but not who. The list is
-- only for the two people in each follow. See 0014_private_follows.sql.
create function public.following_count(person uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.follows where follower_id = person;
$$;
revoke execute on function public.following_count(uuid) from public, anon, authenticated;
grant execute on function public.following_count(uuid) to anon, authenticated;
