-- A diary entry is dated the day it is written, and that never changes. The
-- database only knows the date in UTC, so a day either side is let through:
-- somewhere in the world, it is that day now.
revoke update (met_on) on public.meetings from authenticated;

drop policy "log your own meetings" on public.meetings;
create policy "log your own meetings" on public.meetings for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and met_on between current_date - 1 and current_date + 1
    and exists (select 1 from public.animals a where a.id = animal_id)
  );

drop policy "edit your own meetings" on public.meetings;
create policy "edit your own meetings" on public.meetings for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
