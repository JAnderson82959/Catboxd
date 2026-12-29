-- Who follows whom is only for the two people in it. Everyone can see how many
-- followers someone has.
drop policy "follows are public" on public.follows;
create policy "see your own follows" on public.follows for select to authenticated
  using (follower_id = (select auth.uid()) or followed_id = (select auth.uid()));
revoke select on public.follows from anon;

create function public.follower_count(person uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.follows where followed_id = person;
$$;
revoke execute on function public.follower_count(uuid) from public, anon, authenticated;
grant execute on function public.follower_count(uuid) to anon, authenticated;
