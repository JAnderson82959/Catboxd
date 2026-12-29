-- A gallery holds 6 photos instead of 12. Otherwise the same as in 0012.
create or replace function public.place_in_gallery() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- One at a time per pet, so photos sent together are all counted.
  perform pg_advisory_xact_lock(hashtextextended('gallery' || new.animal_id::text, 0));
  if (select count(*) from public.gallery_photos where animal_id = new.animal_id) >= 6 then
    raise exception 'A pet can have up to 6 photos.' using errcode = 'PT429';
  end if;
  new.position := coalesce((select max(position) from public.gallery_photos where animal_id = new.animal_id), 0) + 1;
  return new;
end;
$$;
