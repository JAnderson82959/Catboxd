-- Every animal is now somebody's pet. Animals with no known owner, the claims
-- on them, their areas, and cat or dog are all gone.

drop function public.decide_claim(uuid, boolean);
drop table public.claims;

-- Animals without an owner go to whoever added them, which keeps their reviews.
update public.animals set owner_id = added_by, area = '' where owner_id is null and added_by is not null;
delete from public.animals where owner_id is null;

drop view public.animal_cards;
drop policy "animals are public" on public.animals;
drop policy "add your own pet or a local" on public.animals;
drop policy "owners edit pets, adders edit locals" on public.animals;

alter table public.animals
  drop column species,
  drop column area,
  drop column added_by,
  alter column owner_id set not null;

create policy "animals are public" on public.animals for select using (not public.is_blocked(owner_id));
create policy "add your own pets" on public.animals for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "owners edit pets" on public.animals for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

create view public.animal_cards with (security_invoker = true) as
select a.id, a.slug, a.name, a.looks, a.about, a.owner_id, a.photo_path,
  coalesce(s.ratings, 0) as ratings, s.average, coalesce(w.people, 0) as people_this_week
from public.animals a
left join (
  select animal_id, count(*)::int as ratings, round(avg(rating), 2) as average
  from public.latest_ratings group by animal_id
) s on s.animal_id = a.id
left join (
  select animal_id, count(distinct user_id)::int as people
  from public.meetings where met_on > current_date - 7 group by animal_id
) w on w.animal_id = a.id;
revoke all on public.animal_cards from anon, authenticated;
grant select on public.animal_cards to anon, authenticated;

-- Pets go with their owner, so there is nothing left to tidy up here.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
