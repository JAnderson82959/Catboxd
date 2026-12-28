-- Catboxd: first version of the database.
-- Every table has row level security, because the website and the Android app
-- both talk to Supabase directly with the signed-in person's own permissions.

-- A photo is <uploader's id>/<random id>.jpg in the photos bucket, or one of the
-- drawings that come with the sample data. Links to other sites are refused.
create domain public.photo_path as text
  check (value ~ '^([0-9a-f-]{36}/[0-9a-f-]{36}\.jpg|samples/[a-z]+\.svg)$');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  bio text not null default '' check (char_length(bio) <= 160),
  created_at timestamptz not null default now()
);

-- owner_id is null for a "local": an animal with no known owner.
create table public.animals (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 1 and 40),
  species text not null check (species in ('cat', 'dog')),
  looks text not null default '' check (char_length(looks) <= 80),
  about text not null default '' check (char_length(about) <= 400),
  -- Rough neighbourhood, locals only. A pet's area would point at its owner.
  area text not null default '' check (char_length(area) <= 60 and area !~ '[0-9]'),
  owner_id uuid references public.profiles (id) on delete cascade,
  added_by uuid references public.profiles (id) on delete set null,
  photo_path public.photo_path,
  created_at timestamptz not null default now(),
  check (owner_id is null or area = '')
);
create index on public.animals (owner_id);
create index on public.animals (added_by);

-- One row per meeting, so meeting an animal again adds to the diary.
create table public.meetings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  animal_id uuid not null references public.animals (id) on delete cascade,
  met_on date not null,
  rating numeric(2, 1) not null check (rating between 0.5 and 5 and rating * 2 = trunc(rating * 2)),
  review text not null default '' check (char_length(review) <= 2000),
  photo_path public.photo_path,
  created_at timestamptz not null default now()
);
create index on public.meetings (animal_id, met_on desc);
create index on public.meetings (user_id, met_on desc);

create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  followed_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index on public.follows (followed_id);

-- Three numbered places, so nobody can have more than three favorites.
create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  position smallint not null check (position between 1 and 3),
  animal_id uuid not null references public.animals (id) on delete cascade,
  primary key (user_id, position),
  unique (user_id, animal_id)
);
create index on public.favorites (animal_id);

create table public.likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, meeting_id)
);
create index on public.likes (meeting_id);

create table public.claims (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  claimant_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  unique (animal_id, claimant_id)
);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index on public.blocks (blocked_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  profile_id uuid references public.profiles (id) on delete cascade,
  animal_id uuid references public.animals (id) on delete cascade,
  meeting_id uuid references public.meetings (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 1000),
  created_at timestamptz not null default now(),
  check (num_nonnulls(profile_id, animal_id, meeting_id) = 1)
);

-- True when either person has blocked the other. Runs as the table owner
-- because people cannot see who has blocked them.
create function public.is_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = (select auth.uid()) and blocked_id = other)
       or (blocker_id = other and blocked_id = (select auth.uid()))
  );
$$;

-- A profile is made for each new account.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    lower(new.raw_user_meta_data ->> 'username'),
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), new.raw_user_meta_data ->> 'username')
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Whoever added a local decides claims on it. Approving hands over the page
-- and removes the area, since the animal now has a home.
create function public.decide_claim(claim uuid, approve boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.claims;
begin
  select cl.* into c
  from public.claims cl join public.animals a on a.id = cl.animal_id
  where cl.id = claim and cl.status = 'pending'
    and a.owner_id is null and a.added_by = (select auth.uid())
  for update;
  if c.id is null then
    raise exception 'You cannot decide this claim' using errcode = '42501';
  end if;
  if approve then
    update public.animals set owner_id = c.claimant_id, area = '' where id = c.animal_id;
    update public.claims set status = 'declined' where animal_id = c.animal_id and id <> c.id and status = 'pending';
  end if;
  update public.claims set status = case when approve then 'approved' else 'declined' end where id = c.id;
end;
$$;

-- Each person's latest rating per animal is the one that counts.
create view public.latest_ratings with (security_invoker = true) as
select distinct on (animal_id, user_id) animal_id, user_id, rating
from public.meetings
order by animal_id, user_id, met_on desc, created_at desc;

-- How many people gave each rating, for the chart on an animal's page.
create view public.rating_counts with (security_invoker = true) as
select animal_id, rating, count(*)::int as people
from public.latest_ratings
group by animal_id, rating;

create view public.animal_cards with (security_invoker = true) as
select a.id, a.slug, a.name, a.species, a.looks, a.about, a.area, a.owner_id, a.added_by, a.photo_path,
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

-- Permissions. Start from nothing, then allow exactly what the apps need.
revoke all on all tables in schema public from anon, authenticated;
revoke execute on function public.decide_claim(uuid, boolean), public.handle_new_user() from public, anon, authenticated;
grant execute on function public.decide_claim(uuid, boolean) to authenticated;

grant select on public.profiles, public.animals, public.meetings, public.follows, public.likes, public.favorites,
  public.latest_ratings, public.rating_counts, public.animal_cards
  to anon, authenticated;
grant select on public.claims, public.blocks to authenticated;
grant update (display_name, bio) on public.profiles to authenticated;
grant insert (slug, name, species, looks, about, area, owner_id, added_by, photo_path) on public.animals to authenticated;
-- owner_id is left out on purpose: ownership only changes through decide_claim.
grant update (name, looks, about, area, photo_path) on public.animals to authenticated;
grant delete on public.animals, public.meetings, public.follows, public.likes, public.favorites, public.blocks to authenticated;
grant insert (user_id, animal_id, met_on, rating, review, photo_path) on public.meetings to authenticated;
grant update (met_on, rating, review, photo_path) on public.meetings to authenticated;
grant insert (follower_id, followed_id) on public.follows to authenticated;
grant insert (user_id, position, animal_id) on public.favorites to authenticated;
grant insert (user_id, meeting_id) on public.likes to authenticated;
grant insert (animal_id, claimant_id) on public.claims to authenticated;
grant insert (blocker_id, blocked_id) on public.blocks to authenticated;
grant insert (reporter_id, profile_id, animal_id, meeting_id, reason) on public.reports to authenticated;

alter table public.profiles enable row level security;
alter table public.animals enable row level security;
alter table public.meetings enable row level security;
alter table public.follows enable row level security;
alter table public.favorites enable row level security;
alter table public.likes enable row level security;
alter table public.claims enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;

create policy "profiles are public" on public.profiles for select using (not public.is_blocked(id));
create policy "edit your own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "animals are public" on public.animals for select
  using (owner_id is null or not public.is_blocked(owner_id));
create policy "add your own pet or a local" on public.animals for insert to authenticated
  with check (added_by = (select auth.uid()) and (owner_id is null or owner_id = (select auth.uid())));
create policy "owners edit pets, adders edit locals" on public.animals for update to authenticated
  using (coalesce(owner_id, added_by) = (select auth.uid()))
  with check (coalesce(owner_id, added_by) = (select auth.uid()));
-- Locals carry other people's reviews, so only an owner can remove a page.
create policy "owners delete pets" on public.animals for delete to authenticated
  using (owner_id = (select auth.uid()));

create policy "meetings are public" on public.meetings for select using (not public.is_blocked(user_id));
create policy "log your own meetings" on public.meetings for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and met_on <= current_date + 1
    and exists (select 1 from public.animals a
                where a.id = animal_id)
  );
create policy "edit your own meetings" on public.meetings for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and met_on <= current_date + 1);
create policy "delete your own meetings" on public.meetings for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "follows are public" on public.follows for select using (true);
create policy "follow people" on public.follows for insert to authenticated
  with check (follower_id = (select auth.uid()) and not public.is_blocked(followed_id));
create policy "unfollow people" on public.follows for delete to authenticated
  using (follower_id = (select auth.uid()));

create policy "favorites are public" on public.favorites for select using (not public.is_blocked(user_id));
create policy "choose your favorites" on public.favorites for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.animals a where a.id = animal_id));
create policy "remove your favorites" on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "likes are public" on public.likes for select using (true);
create policy "like reviews you can see" on public.likes for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.meetings m where m.id = meeting_id));
create policy "unlike reviews" on public.likes for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "see claims you made or decide" on public.claims for select to authenticated
  using (
    claimant_id = (select auth.uid())
    or exists (select 1 from public.animals a where a.id = animal_id and a.added_by = (select auth.uid()))
  );
create policy "claim a local" on public.claims for insert to authenticated
  with check (
    claimant_id = (select auth.uid())
    and exists (select 1 from public.animals a where a.id = animal_id and a.owner_id is null)
  );

create policy "see your own blocks" on public.blocks for select to authenticated
  using (blocker_id = (select auth.uid()));
create policy "block people" on public.blocks for insert to authenticated
  with check (blocker_id = (select auth.uid()));
create policy "unblock people" on public.blocks for delete to authenticated
  using (blocker_id = (select auth.uid()));

-- Reports can be sent but not read back. Moderators use the dashboard.
create policy "send reports" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));

-- Photos live at <user id>/<file name>, so people can only write to their own folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg', 'image/webp']);
create policy "upload to your own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "see your own folder" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete from your own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
