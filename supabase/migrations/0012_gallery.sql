-- A gallery on each pet's page. The owner fills it with their own uploads, or
-- picks photos from people's entries for that pet.
alter table public.meetings
  -- Turned off by whoever took the photo, to keep it out of the gallery.
  add column gallery_ok boolean not null default true;
grant update (gallery_ok) on public.meetings to authenticated;

create table public.gallery_photos (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals (id) on delete cascade,
  position int not null default 0,
  -- The owner's upload, or the entry the photo is on. An entry's photo is
  -- looked up there, so there is never a second copy of someone else's.
  photo_path public.photo_path,
  meeting_id uuid unique references public.meetings (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(photo_path, meeting_id) = 1)
);
create index on public.gallery_photos (animal_id, position);
alter table public.gallery_photos enable row level security;
revoke all on public.gallery_photos from public, anon, authenticated;
grant select on public.gallery_photos to anon, authenticated;
grant insert (animal_id, photo_path, meeting_id), delete on public.gallery_photos to authenticated;

-- Pets and entries hidden by a block are hidden here too, by their own rules.
create policy "galleries are public" on public.gallery_photos for select
  using (
    exists (select 1 from public.animals a where a.id = animal_id)
    and (meeting_id is null or exists (select 1 from public.meetings m where m.id = meeting_id))
  );
create policy "owners add photos" on public.gallery_photos for insert to authenticated
  with check (
    exists (select 1 from public.animals a where a.id = animal_id and a.owner_id = (select auth.uid()))
    and (
      photo_path::text like (select auth.uid())::text || '/%'
      or exists (
        select 1 from public.meetings m
        where m.id = meeting_id and m.animal_id = gallery_photos.animal_id and m.photo_path is not null and m.gallery_ok
      )
    )
  );
create policy "owners remove photos" on public.gallery_photos for delete to authenticated
  using (exists (select 1 from public.animals a where a.id = animal_id and a.owner_id = (select auth.uid())));

-- New photos go last. The website shows this message.
create function public.place_in_gallery() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- One at a time per pet, so photos sent together are all counted.
  perform pg_advisory_xact_lock(hashtextextended('gallery' || new.animal_id::text, 0));
  if (select count(*) from public.gallery_photos where animal_id = new.animal_id) >= 12 then
    raise exception 'A pet can have up to 12 photos.' using errcode = 'PT429';
  end if;
  new.position := coalesce((select max(position) from public.gallery_photos where animal_id = new.animal_id), 0) + 1;
  return new;
end;
$$;
revoke execute on function public.place_in_gallery() from public, anon, authenticated;
create trigger on_gallery_photo_added before insert on public.gallery_photos
  for each row execute function public.place_in_gallery();

-- Puts the owner's photos in the order given.
create function public.arrange_gallery(photos uuid[]) returns void
language sql security definer set search_path = '' as $$
  update public.gallery_photos g set position = o.n
  from unnest(photos) with ordinality o (id, n), public.animals a
  where g.id = o.id and a.id = g.animal_id and a.owner_id = (select auth.uid());
$$;
revoke execute on function public.arrange_gallery(uuid[]) from public, anon, authenticated;
grant execute on function public.arrange_gallery(uuid[]) to authenticated;

-- The owner chose that photo, so a different one does not take its place.
create function public.leave_gallery() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.gallery_photos where meeting_id = new.id;
  return new;
end;
$$;
revoke execute on function public.leave_gallery() from public, anon, authenticated;
create trigger on_entry_photo_changed after update of photo_path, gallery_ok on public.meetings
  for each row when (old.photo_path is distinct from new.photo_path or not new.gallery_ok)
  execute function public.leave_gallery();

-- As before, and now also takes each other's photos out of their galleries.
create or replace function public.handle_new_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followed_id = new.blocked_id)
     or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  delete from public.favorites f using public.animals a
  where a.id = f.animal_id
    and ((f.user_id = new.blocker_id and a.owner_id = new.blocked_id)
      or (f.user_id = new.blocked_id and a.owner_id = new.blocker_id));
  delete from public.gallery_photos g using public.animals a, public.meetings m
  where a.id = g.animal_id and m.id = g.meeting_id
    and ((m.user_id = new.blocker_id and a.owner_id = new.blocked_id)
      or (m.user_id = new.blocked_id and a.owner_id = new.blocker_id));
  return new;
end;
$$;
