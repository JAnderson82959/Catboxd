-- The whole of each person's latest entry per pet, so the home page can list
-- those without repeats. The first three columns are as they were.
create or replace view public.latest_ratings with (security_invoker = true) as
select distinct on (animal_id, user_id) animal_id, user_id, rating, id, met_on, review, photo_path, created_at
from public.meetings
order by animal_id, user_id, met_on desc, created_at desc;
