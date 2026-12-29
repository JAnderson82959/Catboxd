-- Emails a summary of new reports to whoever runs the site. It runs once an
-- hour, so a flood of reports can never use up the day's emails, which
-- sign-ups and password resets share.
--
-- It needs two secrets in the dashboard's Vault, and does nothing without them:
--   report_email_key  a Resend API key that can only send
--   report_email_to   the address to send to
alter table public.reports
  add column emailed_at timestamptz,
  add column email_request bigint;

create function public.send_report_email(endpoint text default 'https://api.resend.com/emails') returns void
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
      when q.kind = 'person' then 'Person: https://catboxd.fyi/u/' || q.about
      when q.kind = 'pet' then 'Pet: https://catboxd.fyi/animals/' || pet.slug
      else 'Review by ' || q.about || ': https://catboxd.fyi/animals/' || met.slug end as line
    from public.reports r
    join public.report_queue q on q.report_id = r.id
    left join public.animals pet on pet.id = r.animal_id
    left join public.meetings m on m.id = r.meeting_id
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
revoke execute on function public.send_report_email(text) from public, anon, authenticated;

-- The tests' in-memory database has neither extension.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_net;
    create extension if not exists pg_cron;
    perform cron.schedule('email new reports', '0 * * * *', 'select public.send_report_email()');
  end if;
end;
$$;
