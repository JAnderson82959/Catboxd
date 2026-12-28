-- Blocking someone ends any follows between the two people, and takes each
-- other's pets out of their favorites, where they would sit unseen.
create function public.handle_new_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
  where (follower_id = new.blocker_id and followed_id = new.blocked_id)
     or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  delete from public.favorites f using public.animals a
  where a.id = f.animal_id
    and ((f.user_id = new.blocker_id and a.owner_id = new.blocked_id)
      or (f.user_id = new.blocked_id and a.owner_id = new.blocker_id));
  return new;
end;
$$;
revoke execute on function public.handle_new_block() from public, anon, authenticated;
create trigger on_block_created after insert on public.blocks
  for each row execute function public.handle_new_block();

-- Blocked people's profiles are hidden from you, so this is how you find them
-- again to unblock them. It only ever lists the people you blocked yourself.
create function public.my_blocks() returns table (id uuid, username text, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name
  from public.blocks b join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by p.username;
$$;
revoke execute on function public.my_blocks() from public, anon, authenticated;
grant execute on function public.my_blocks() to authenticated;

-- One report of each thing per person.
alter table public.reports
  add unique (reporter_id, profile_id),
  add unique (reporter_id, animal_id),
  add unique (reporter_id, meeting_id);

-- Reports in a readable form, for the dashboard only.
create view public.report_queue as
select r.created_at, r.reason, reporter.username as reported_by,
  case when r.profile_id is not null then 'person' when r.animal_id is not null then 'pet' else 'review' end as kind,
  coalesce(person.username, owner.username, writer.username) as about,
  coalesce(animal.name, met.name) as pet,
  meeting.review,
  r.id as report_id, r.profile_id, r.animal_id, r.meeting_id
from public.reports r
left join public.profiles reporter on reporter.id = r.reporter_id
left join public.profiles person on person.id = r.profile_id
left join public.animals animal on animal.id = r.animal_id
left join public.profiles owner on owner.id = animal.owner_id
left join public.meetings meeting on meeting.id = r.meeting_id
left join public.profiles writer on writer.id = meeting.user_id
left join public.animals met on met.id = meeting.animal_id
order by r.created_at desc;
revoke all on public.report_queue from public, anon, authenticated;
