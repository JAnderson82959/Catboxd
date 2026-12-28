-- Sample people and animals for local development only. Never run this on the
-- hosted project. Loaded by "npm run db:reset".
--
-- Log in as any of them with <username>@catboxd.test and this password:
--   sample-cat-password

with people (n, username, display_name) as (values
  (1, 'jo_rivers', 'Jo Rivers'),
  (2, 'priya', 'Priya'),
  (3, 'marcus', 'Marcus'),
  (4, 'noor', 'Noor'),
  (5, 'theo', 'Theo'),
  (6, 'hana', 'Hana'),
  (7, 'ellis', 'Ellis'),
  (8, 'ruth', 'Ruth'),
  (9, 'sam', 'Sam'),
  (10, 'victor', 'Victor')
), users as (
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid,
    'authenticated', 'authenticated', username || '@catboxd.test',
    extensions.crypt('sample-cat-password', extensions.gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}',
    jsonb_build_object('username', username, 'display_name', display_name), now(), now(), '', '', '', ''
  from people
  returning id, email
)
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true), now(), now(), now()
from users;

update public.profiles p set bio = v.bio
from (values
  ('jo_rivers', 'Will cross the road for a cat.'),
  ('priya', 'Late for everything. There was a cat.'),
  ('marcus', 'Mostly dogs. Making exceptions.'),
  ('noor', 'Keeps treats in every coat.'),
  ('theo', 'Has lost several socks.'),
  ('hana', 'Lives with Miso, by his permission.')
) v (username, bio)
where p.username = v.username;

insert into public.animals (slug, name, owner_id, looks, about, photo_path)
select v.slug, v.name, o.id, v.looks, v.about, 'samples/' || v.photo || '.svg'
from (values
  ('miso', 'Miso', 'hana', 'Orange tabby', 'Professional napper. Will accept chin scratches, chicken, and nothing in between.', 'miso'),
  ('admiral-fluff', 'Admiral Fluff', 'marcus', 'White, long-haired, green eyes', 'Inspects the boats every morning. Has never been seen to pay for fish.', 'admiral'),
  ('biscuit', 'Biscuit', 'ellis', 'Small and golden', 'Believes every plate is a shared plate.', 'biscuit'),
  ('dumpling', 'Dumpling', 'jo_rivers', 'Grey tabby', 'Round. Warm. Not to be rushed.', 'dumpling'),
  ('pickle', 'Pickle', 'jo_rivers', 'Siamese, blue eyes', 'Lives behind the curtain. Nobody has seen all of him.', 'pickle'),
  ('waffles', 'Waffles', 'ruth', 'White with brown patches', 'Brings gifts. The gifts are socks.', 'waffles'),
  ('olive', 'Olive', 'sam', 'Calico', 'Watches from low places.', 'olive'),
  ('professor-beans', 'Professor Beans', 'victor', 'Tuxedo', 'Tenured. Office hours are 3am to 5am.', 'beans')
) v (slug, name, owner, looks, about, photo)
join public.profiles o on o.username = v.owner;

insert into public.meetings (user_id, animal_id, met_on, rating, review, created_at)
select p.id, a.id, current_date - v.days, v.rating, v.review, now() - make_interval(days => v.days, mins => v.n)
from (values
  (1, 'priya', 'miso', 0, 5, 'Fell asleep on my coat within a minute. I missed my train and regret nothing.'),
  (2, 'marcus', 'professor-beans', 0, 3.5, 'Allowed exactly two pets, then filed a complaint. Distinguished. Would be judged again.'),
  (3, 'noor', 'biscuit', 1, 4.5, 'Leaned on me until I sat down. Then sat on me.'),
  (4, 'priya', 'olive', 1, 4, ''),
  (5, 'theo', 'waffles', 2, 5, 'Brought me a sock. It was not my sock. A flawless opening act.'),
  (6, 'jo_rivers', 'miso', 1, 5, 'Met again, at Hana’s. He remembered my sandwich, not me.'),
  (7, 'jo_rivers', 'pickle', 7, 3.5, 'Hid, then did not.'),
  (8, 'theo', 'miso', 9, 4, 'Stole a prawn directly from my fork. One star off for the eye contact.'),
  (9, 'priya', 'pickle', 14, 4.5, ''),
  (10, 'jo_rivers', 'biscuit', 15, 4.5, ''),
  (11, 'noor', 'miso', 22, 4.5, 'Third meeting. He pretended not to know me, then sat on my foot for an hour.'),
  (12, 'jo_rivers', 'admiral-fluff', 26, 4, 'Let me walk beside him for one whole pier. I was not invited to speak.'),
  (13, 'jo_rivers', 'waffles', 34, 5, ''),
  (14, 'priya', 'miso', 36, 4.5, ''),
  (15, 'marcus', 'admiral-fluff', 5, 3, 'Took my chip, dropped it, looked at me as if I had done that.'),
  (16, 'noor', 'dumpling', 3, 4.5, 'Like holding a warm loaf that disapproves of you.'),
  (17, 'theo', 'dumpling', 4, 4, ''),
  (18, 'jo_rivers', 'professor-beans', 49, 3, ''),
  (19, 'priya', 'admiral-fluff', 50, 5, 'Sat on my foot and faced the sea. We are both captains now.'),
  (20, 'priya', 'waffles', 55, 4, ''),
  (21, 'jo_rivers', 'olive', 57, 4.5, ''),
  (22, 'noor', 'admiral-fluff', 6, 4, ''),
  (23, 'jo_rivers', 'dumpling', 12, 5, 'Mine, so I am biased. Still five stars.')
) v (n, who, animal, days, rating, review)
join public.profiles p on p.username = v.who
join public.animals a on a.slug = v.animal;

insert into public.follows (follower_id, followed_id)
select a.id, b.id from public.profiles a, public.profiles b
where (a.username = 'jo_rivers' and b.username in ('priya', 'marcus', 'noor', 'theo'))
   or (b.username = 'jo_rivers' and a.username in ('priya', 'hana'));

insert into public.likes (user_id, meeting_id)
select l.id, m.id
from (values
  ('noor', 'priya', 'miso'), ('theo', 'priya', 'miso'), ('hana', 'priya', 'miso'),
  ('priya', 'marcus', 'professor-beans'), ('jo_rivers', 'theo', 'waffles'), ('priya', 'theo', 'waffles')
) v (liker, writer, animal)
join public.profiles l on l.username = v.liker
join public.profiles w on w.username = v.writer
join public.animals a on a.slug = v.animal
join public.meetings m on m.user_id = w.id and m.animal_id = a.id and m.review <> '';

insert into public.favorites (user_id, position, animal_id)
select p.id, v.position, a.id
from (values
  ('jo_rivers', 1, 'miso'), ('jo_rivers', 2, 'waffles'), ('jo_rivers', 3, 'admiral-fluff'),
  ('priya', 1, 'admiral-fluff'), ('priya', 2, 'miso'), ('priya', 3, 'pickle'),
  ('noor', 1, 'miso'), ('noor', 2, 'dumpling'), ('theo', 1, 'waffles')
) v (who, position, animal)
join public.profiles p on p.username = v.who
join public.animals a on a.slug = v.animal;
