-- People can comment on reviews. Whoever wrote a comment can delete it, and so
-- can whoever wrote the review.
create table public.comments (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.meetings (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) <= 1000 and body ~ '\S'),
  created_at timestamptz not null default now()
);
create index comments_meeting_id_idx on public.comments (meeting_id, created_at);
create index comments_user_id_idx on public.comments (user_id, created_at);

alter table public.comments enable row level security;
revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (meeting_id, user_id, body), delete on public.comments to authenticated;

-- Looking up the review applies its own rules, so a hidden review hides its comments.
create policy "comments are public" on public.comments for select
  using (not public.is_blocked(user_id) and exists (select 1 from public.meetings m where m.id = comments.meeting_id));
create policy "comment on reviews you can see" on public.comments for insert to authenticated
  with check (user_id = (select auth.uid())
    and exists (select 1 from public.meetings m where m.id = comments.meeting_id and m.is_review));
create policy "delete your comments, and ones on your reviews" on public.comments for delete to authenticated
  using (user_id = (select auth.uid())
    or exists (select 1 from public.meetings m where m.id = comments.meeting_id and m.user_id = (select auth.uid())));

-- 100 comments a day. Otherwise the same as in 0008.
create or replace function public.check_limits()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  me uuid := auth.uid();
  since timestamptz := now() - interval '1 day';
  today constant text := 'You’ve reached the limit for today.';
begin
  -- The dashboard and the sample data are not limited.
  if me is null then return new; end if;
  -- One at a time per person, so requests sent together are all counted.
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || me::text, 0));
  if tg_table_name = 'animals' then
    if (select count(*) from public.animals where owner_id = me) >= 50 then
      raise exception 'You can add up to 50 pets.' using errcode = 'PT429';
    end if;
  elsif tg_table_name = 'meetings' then
    if (select count(*) from public.meetings where user_id = me and created_at > since) >= 50
      or (select count(*) from public.meetings where user_id = me and animal_id = new.animal_id and created_at > since) >= 5 then
      raise exception '%', today using errcode = 'PT429';
    end if;
  elsif tg_table_name = 'comments' then
    if (select count(*) from public.comments where user_id = me and created_at > since) >= 100 then
      raise exception '%', today using errcode = 'PT429';
    end if;
  elsif (select count(*) from public.reports where reporter_id = me and created_at > since) >= 20 then
    raise exception '%', today using errcode = 'PT429';
  end if;
  return new;
end;
$function$;

create trigger limit_comments before insert on public.comments
  for each row execute function public.check_limits();

-- A block also removes the two people's comments on each other's reviews.
create or replace function public.handle_new_block()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  delete from public.comments c using public.meetings m
  where m.id = c.meeting_id
    and ((c.user_id = new.blocker_id and m.user_id = new.blocked_id)
      or (c.user_id = new.blocked_id and m.user_id = new.blocker_id));
  return new;
end;
$function$;

-- Other people's comments on the viewer's reviews, and later ones on reviews
-- the viewer has commented on.
create view public.new_comments with (security_invoker = true) as
  select c.id, c.user_id, c.meeting_id, c.created_at, c.created_at > s.seen_at as is_new, m.user_id = s.user_id as on_yours
  from public.notification_settings s
  join public.comments c on c.user_id <> s.user_id
  join public.meetings m on m.id = c.meeting_id and m.is_review
  where s.user_id = (select auth.uid())
    and c.meeting_id in (
      select id from public.meetings where user_id = (select auth.uid())
      union all select meeting_id from public.comments where user_id = (select auth.uid()))
    and (m.user_id = s.user_id or exists (
      select 1 from public.comments mine
      where mine.meeting_id = c.meeting_id and mine.user_id = s.user_id and mine.created_at < c.created_at));
revoke all on public.new_comments from anon, authenticated;
grant select on public.new_comments to authenticated;

-- Comments can be reported, and the report keeps a copy of what it said.
alter table public.reports
  add column comment_id uuid references public.comments (id) on delete set null,
  add column comment text,
  add constraint reports_reporter_id_comment_id_key unique (reporter_id, comment_id),
  drop constraint reports_kind_check,
  add constraint reports_kind_check check (kind in ('person', 'pet', 'review', 'comment'));
create index reports_comment_id_idx on public.reports (comment_id);
grant insert (comment_id) on public.reports to authenticated;

create or replace function public.copy_reported()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if num_nonnulls(new.profile_id, new.animal_id, new.meeting_id, new.comment_id) <> 1 then
    raise exception 'A report is about one thing' using errcode = '23514';
  end if;
  if new.profile_id is not null then
    new.kind := 'person';
    select p.username into new.about from public.profiles p where p.id = new.profile_id;
  elsif new.animal_id is not null then
    new.kind := 'pet';
    select p.username, a.name into new.about, new.pet
    from public.animals a join public.profiles p on p.id = a.owner_id where a.id = new.animal_id;
  elsif new.comment_id is not null then
    new.kind := 'comment';
    select p.username, a.name, c.body into new.about, new.pet, new.comment
    from public.comments c join public.profiles p on p.id = c.user_id
    join public.meetings m on m.id = c.meeting_id join public.animals a on a.id = m.animal_id
    where c.id = new.comment_id;
  else
    new.kind := 'review';
    select p.username, a.name, m.review || case when cardinality(m.tags) > 0 then E'\nTags: ' || array_to_string(m.tags, ', ') else '' end
    into new.about, new.pet, new.review
    from public.meetings m join public.profiles p on p.id = m.user_id join public.animals a on a.id = m.animal_id
    where m.id = new.meeting_id;
  end if;
  return new;
end;
$function$;

create or replace view public.report_queue as
  select r.created_at, r.reason, reporter.username as reported_by, r.kind, r.about, r.pet, r.review,
    num_nonnulls(r.profile_id, r.animal_id, r.meeting_id, r.comment_id) = 0 as deleted,
    r.id as report_id, r.profile_id, r.animal_id, r.meeting_id, r.comment, r.comment_id
  from public.reports r
  left join public.profiles reporter on reporter.id = r.reporter_id
  order by r.created_at desc;

create or replace function public.send_report_email(endpoint text DEFAULT 'https://api.resend.com/emails'::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  key text := (select decrypted_secret from vault.decrypted_secrets where name = 'report_email_key');
  recipient text := (select decrypted_secret from vault.decrypted_secrets where name = 'report_email_to');
  waiting int;
  list text;
  request bigint;
begin
  if key is null or recipient is null then return; end if;

  -- Sending finishes after this function does, so failures are found an hour
  -- later, and those reports go in the next email.
  update public.reports r set emailed_at = null, email_request = null
  from net._http_response a
  where a.id = r.email_request and r.emailed_at > now() - interval '6 hours'
    and (a.status_code is null or a.status_code not between 200 and 299);

  select count(*) into waiting from public.reports where emailed_at is null;
  if waiting = 0 then return; end if;

  -- Leaves out what the reporter wrote and who they are. That stays in the dashboard.
  select string_agg(line, E'\n') into list from (
    select '- ' || case
      when person.id is not null then 'Person: https://catboxd.fyi/u/' || person.username
      when pet.id is not null then 'Pet: https://catboxd.fyi/animals/' || pet.slug
      when met.id is not null then 'Review by ' || writer.username || ': https://catboxd.fyi/animals/' || met.slug
      when c.id is not null then 'Comment by ' || commenter.username || ': https://catboxd.fyi/animals/' || talked.slug || '/reviews/' || c.meeting_id
      when r.kind = 'person' then 'Person: ' || r.about || ' (deleted)'
      when r.kind = 'pet' then 'Pet: ' || r.pet || ', owned by ' || r.about || ' (deleted)'
      when r.kind = 'comment' then 'Comment by ' || r.about || ' on a review of ' || r.pet || ' (deleted)'
      else 'Review by ' || r.about || ' of ' || r.pet || ' (deleted)' end as line
    from public.reports r
    left join public.profiles person on person.id = r.profile_id
    left join public.animals pet on pet.id = r.animal_id
    left join public.meetings m on m.id = r.meeting_id
    left join public.profiles writer on writer.id = m.user_id
    left join public.animals met on met.id = m.animal_id
    left join public.comments c on c.id = r.comment_id
    left join public.profiles commenter on commenter.id = c.user_id
    left join public.meetings cm on cm.id = c.meeting_id
    left join public.animals talked on talked.id = cm.animal_id
    where r.emailed_at is null
    order by r.created_at
    limit 20
  ) lines;

  request := net.http_post(
    url := endpoint,
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || key),
    body := jsonb_build_object(
      'from', 'Catboxd <hello@mail.catboxd.fyi>',
      'to', jsonb_build_array(recipient),
      'subject', case when waiting = 1 then 'New report on Catboxd' else waiting || ' new reports on Catboxd' end,
      'text', list || case when waiting > 20 then E'\n- and ' || waiting - 20 || ' more' else '' end
        || E'\n\nRead them in the report_queue view in the Supabase dashboard.'
    ),
    timeout_milliseconds := 10000
  );
  update public.reports set emailed_at = now(), email_request = request where emailed_at is null;
end;
$function$;
