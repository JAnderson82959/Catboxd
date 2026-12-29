-- Tags people type themselves, on their own entries. The website also makes
-- them lower case, so that the same tag always matches. See parseTags.
create function public.valid_tags(tags text[]) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(tags) <= 10 and coalesce(array_ndims(tags), 1) = 1
    and cardinality(tags) = (select count(distinct t) from unnest(tags) t)
    and not exists (
      select 1 from unnest(tags) t
      where t <> btrim(t) or char_length(t) not between 1 and 30 or t ~ '[,[:cntrl:]]'
    );
$$;
alter table public.meetings add column tags text[] not null default '{}' check (public.valid_tags(tags));
create index on public.meetings using gin (tags);
grant insert (tags), update (tags) on public.meetings to authenticated;

-- Tags make an entry a review too, or nobody would see them.
alter table public.meetings alter column is_review
  set expression as (review <> '' or photo_path is not null or cardinality(tags) > 0);

-- As it was, with the new column at the end.
create or replace view public.latest_ratings with (security_invoker = true) as
select distinct on (animal_id, user_id) animal_id, user_id, rating, id, met_on, review, photo_path, created_at, is_review, tags
from public.meetings
order by animal_id, user_id, met_on desc, created_at desc;

-- As before, but the copy kept of a reported review includes its tags.
create or replace function public.copy_reported() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if num_nonnulls(new.profile_id, new.animal_id, new.meeting_id) <> 1 then
    raise exception 'A report is about one thing' using errcode = '23514';
  end if;
  if new.profile_id is not null then
    new.kind := 'person';
    select p.username into new.about from public.profiles p where p.id = new.profile_id;
  elsif new.animal_id is not null then
    new.kind := 'pet';
    select p.username, a.name into new.about, new.pet
    from public.animals a join public.profiles p on p.id = a.owner_id where a.id = new.animal_id;
  else
    new.kind := 'review';
    select p.username, a.name, m.review || case when cardinality(m.tags) > 0 then E'\nTags: ' || array_to_string(m.tags, ', ') else '' end
    into new.about, new.pet, new.review
    from public.meetings m join public.profiles p on p.id = m.user_id join public.animals a on a.id = m.animal_id
    where m.id = new.meeting_id;
  end if;
  return new;
end;
$$;

-- People who follow you, for the list under the bell. Opening it marks these
-- seen along with everything else there.
create view public.new_followers with (security_invoker = true) as
select f.follower_id, f.created_at, f.created_at > s.seen_at as is_new
from public.notification_settings s join public.follows f on f.followed_id = s.user_id
where s.user_id = (select auth.uid());
revoke all on public.new_followers from public, anon, authenticated;
grant select on public.new_followers to authenticated;
