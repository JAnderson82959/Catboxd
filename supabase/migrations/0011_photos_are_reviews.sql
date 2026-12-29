-- An entry with a photo is a review, with or without text. Anything that tells
-- reviews from ratings uses this column, so there is one answer everywhere.
alter table public.meetings
  add column is_review boolean not null generated always as (review <> '' or photo_path is not null) stored;

-- Both as they were, with the new column at the end.
create or replace view public.latest_ratings with (security_invoker = true) as
select distinct on (animal_id, user_id) animal_id, user_id, rating, id, met_on, review, photo_path, created_at, is_review
from public.meetings
order by animal_id, user_id, met_on desc, created_at desc;

create or replace view public.notifications with (security_invoker = true) as
select m.id, m.user_id, m.animal_id, m.met_on, m.rating, m.review, m.created_at, m.created_at > s.seen_at as is_new, m.is_review
from public.notification_settings s
join public.animals a on a.owner_id = s.user_id
join public.meetings m on m.animal_id = a.id and m.user_id <> s.user_id
where s.user_id = (select auth.uid());

-- The same as in 0010, except for how it tells a review from a rating.
-- Sends at most one email an hour to each person, 8 at a time because Resend
-- takes 10 requests a second, and 50 a day in total. Resend allows 100 a day,
-- and sign-ups and password resets need the rest. Whatever is left waits.
-- Uses the same key as send_report_email, and does nothing without it.
create or replace function public.send_pet_emails(endpoint text default 'https://api.resend.com/emails') returns void
language plpgsql security definer set search_path = '' as $$
declare
  key text := (select decrypted_secret from vault.decrypted_secrets where name = 'report_email_key');
  -- Leaves a minute for entries that are still being saved.
  cutoff timestamptz := now() - interval '1 minute';
  link text;
  person record;
begin
  if key is null then return; end if;
  delete from public.pet_emails where sent_at < now() - interval '2 days';

  -- Sending finishes after this function does, so failures are found on a
  -- later run. Those entries go in the person's next email, an hour later.
  -- 422 means Resend will never take it, so that is not tried again.
  with failed as (
    update public.pet_emails e set request = null
    from net._http_response a
    where a.id = e.request and (a.status_code is null or a.status_code not between 200 and 299) and a.status_code is distinct from 422
    returning e.user_id, e.since
  )
  update public.notification_settings s set email_since = least(s.email_since, f.since)
  from failed f where f.user_id = s.user_id and s.email_since is not null;

  for person in
    with waiting as (
      select s.user_id, m.created_at, a.slug,
        writer.username || case when m.is_review then ' reviewed ' else ' rated ' end
          -- A line break is not allowed in a subject.
          || regexp_replace(a.name, '[[:cntrl:]]+', ' ', 'g') as title,
        trim_scale(m.rating) || case when m.rating = 1 then ' star' else ' stars' end as stars,
        row_number() over (partition by s.user_id order by m.created_at desc) as n
      from public.notification_settings s
      join public.animals a on a.owner_id = s.user_id
      join public.meetings m on m.animal_id = a.id and m.user_id <> s.user_id
        and m.created_at > greatest(s.seen_at, s.email_since) and m.created_at <= cutoff
      join public.profiles writer on writer.id = m.user_id
      where s.email_since is not null
        and not exists (
          select 1 from public.blocks b
          where (b.blocker_id = s.user_id and b.blocked_id = m.user_id) or (b.blocker_id = m.user_id and b.blocked_id = s.user_id)
        )
        and not exists (select 1 from public.pet_emails e where e.user_id = s.user_id and e.sent_at > now() - interval '1 hour')
    ), grouped as (
      select w.user_id, count(*) as total, min(w.created_at) as oldest, min(w.title) as title,
        string_agg(w.title || ', ' || w.stars || E'\nhttps://catboxd.fyi/animals/' || w.slug, E'\n\n' order by w.n) filter (where w.n <= 20) as list
      from waiting w group by w.user_id
    )
    select g.*, s.token, s.email_since, u.email
    from grouped g
    join public.notification_settings s on s.user_id = g.user_id
    join auth.users u on u.id = g.user_id and u.email_confirmed_at is not null
    order by g.oldest
    limit least(8, greatest(0, 50 - (select count(*) from public.pet_emails where sent_at > now() - interval '1 day')))
  loop
    link := 'https://catboxd.fyi/emails-off?token=' || person.token;
    -- Leaves out what the review says, so nobody can use this to email abuse.
    insert into public.pet_emails (user_id, since, request) values (person.user_id, person.email_since, net.http_post(
      url := endpoint,
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || key),
      body := jsonb_build_object(
        'from', 'Catboxd <hello@mail.catboxd.fyi>',
        'to', jsonb_build_array(person.email),
        'subject', case when person.total = 1 then person.title else person.total || ' new ratings and reviews of your pets' end,
        'text', person.list || case when person.total > 20 then E'\n\nand ' || person.total - 20 || ' more' else '' end
          || E'\n\nTurn off these emails: ' || link,
        'headers', jsonb_build_object('List-Unsubscribe', '<' || link || '>')
      ),
      timeout_milliseconds := 10000
    ));
    update public.notification_settings set email_since = cutoff where user_id = person.user_id;
  end loop;
end;
$$;
