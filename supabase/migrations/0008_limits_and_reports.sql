-- Limits on how much one person can add, so nobody can flood the site. They
-- are here and not only on the website, because anyone can call the database
-- directly. "A day" is the last 24 hours. The website shows these messages.
create function public.check_limits() returns trigger
language plpgsql security definer set search_path = '' as $$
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
  elsif (select count(*) from public.reports where reporter_id = me and created_at > since) >= 20 then
    raise exception '%', today using errcode = 'PT429';
  end if;
  return new;
end;
$$;
revoke execute on function public.check_limits() from public, anon, authenticated;
create trigger limit_animals before insert on public.animals for each row execute function public.check_limits();
create trigger limit_meetings before insert on public.meetings for each row execute function public.check_limits();
create trigger limit_reports before insert on public.reports for each row execute function public.check_limits();

create function public.can_upload_photo() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 60 from storage.objects
  where bucket_id = 'photos' and name like (select auth.uid())::text || '/%' and created_at > now() - interval '1 day';
$$;
revoke execute on function public.can_upload_photo() from public, anon, authenticated;
grant execute on function public.can_upload_photo() to authenticated;
drop policy "upload to your own folder" on storage.objects;
create policy "upload to your own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (select auth.uid())::text and (select public.can_upload_photo()));

-- A pet's name is 40 characters at most, and a repeated name gets a short ending.
alter table public.animals add check (char_length(slug) <= 60);

-- Names that could pass for the people who run the site. Keep this the same as
-- isReservedUsername in packages/shared.
alter table public.profiles add constraint username_not_reserved check (
  replace(username, '_', '') not in ('admin', 'administrator', 'contact', 'help', 'mod', 'moderator', 'official', 'privacy', 'root', 'security', 'staff', 'support', 'system', 'team', 'terms')
  and replace(username, '_', '') not like 'catboxd%'
);

-- A report keeps a copy of what it is about, so deleting a review, a pet or an
-- account does not take the report with it. Reports are deleted after 90 days.
alter table public.reports
  add column kind text check (kind in ('person', 'pet', 'review')),
  add column about text,
  add column pet text,
  add column review text,
  drop constraint reports_check,
  drop constraint reports_profile_id_fkey,
  drop constraint reports_animal_id_fkey,
  drop constraint reports_meeting_id_fkey,
  add foreign key (profile_id) references public.profiles (id) on delete set null,
  add foreign key (animal_id) references public.animals (id) on delete set null,
  add foreign key (meeting_id) references public.meetings (id) on delete set null;
update public.reports r set kind = q.kind, about = q.about, pet = q.pet, review = q.review
from public.report_queue q where q.report_id = r.id;

create function public.copy_reported() returns trigger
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
    select p.username, a.name, m.review into new.about, new.pet, new.review
    from public.meetings m join public.profiles p on p.id = m.user_id join public.animals a on a.id = m.animal_id
    where m.id = new.meeting_id;
  end if;
  return new;
end;
$$;
revoke execute on function public.copy_reported() from public, anon, authenticated;
create trigger on_report_created before insert on public.reports for each row execute function public.copy_reported();

drop view public.report_queue;
-- What it says is what was there when it was reported, even if it has changed.
create view public.report_queue as
select r.created_at, r.reason, reporter.username as reported_by, r.kind, r.about, r.pet, r.review,
  num_nonnulls(r.profile_id, r.animal_id, r.meeting_id) = 0 as deleted,
  r.id as report_id, r.profile_id, r.animal_id, r.meeting_id
from public.reports r
left join public.profiles reporter on reporter.id = r.reporter_id
order by r.created_at desc;
revoke all on public.report_queue from public, anon, authenticated;

create or replace function public.send_report_email(endpoint text default 'https://api.resend.com/emails') returns void
language plpgsql security definer set search_path = '' as $$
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
      when r.kind = 'person' then 'Person: ' || r.about || ' (deleted)'
      when r.kind = 'pet' then 'Pet: ' || r.pet || ', owned by ' || r.about || ' (deleted)'
      else 'Review by ' || r.about || ' of ' || r.pet || ' (deleted)' end as line
    from public.reports r
    left join public.profiles person on person.id = r.profile_id
    left join public.animals pet on pet.id = r.animal_id
    left join public.meetings m on m.id = r.meeting_id
    left join public.profiles writer on writer.id = m.user_id
    left join public.animals met on met.id = m.animal_id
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
$$;

create function public.delete_old_reports() returns void
language sql security definer set search_path = '' as $$
  delete from public.reports where created_at < now() - interval '90 days';
$$;
revoke execute on function public.delete_old_reports() from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('delete old reports', '30 3 * * *', 'select public.delete_old_reports()');
  end if;
end;
$$;

-- An open session is not enough to delete an account. It takes one that began
-- with the password in the last five minutes.
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if not exists (
    select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) m
    where m ->> 'method' = 'password' and (m ->> 'timestamp')::numeric > extract(epoch from now()) - 300
  ) then
    raise exception 'Log in again first' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
