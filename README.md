# Catboxd

Catboxd is a social media app for rating, reviewing and posting pictures of your friends' cats.

- `apps/web`: the website (Next.js, React, TypeScript)
- `packages/shared`: rating and form rules, shared with the future Android app
- `supabase`: the database structure and tests for who can do what

## Run it

You need Node and Docker Desktop, with Docker running.

```
npm install
npm run db:start
npm run dev
```

Then open http://localhost:3000. Everything runs on this computer: `db:start` runs a
local Supabase with accounts, database and photo storage. Its dashboard is at
http://localhost:54323, and any email it sends lands at http://localhost:54324.

Sign up, or log in as one of the sample people. Their details are at the top of
`supabase/seed.sql`.

- `npm run db:stop` stops Supabase and keeps the data.
- `npx supabase migration up` applies new migrations and keeps the data.
- `npm run db:reset` **deletes all local data** and loads the samples again.
- `npm run db:types` updates the TypeScript types after the database structure changes.

## Check it

```
npm test
npm run typecheck
npm run lint
npm run build
```

`npm test` runs the real migrations in an in-memory Postgres, so it needs no setup.
`npm run test:local` checks the same rules with real accounts, and needs `db:start`.

## How it fits together

- Pages read through `apps/web/lib/data.ts` and write through `apps/web/lib/actions.ts`.
  Both act as the signed-in person, so the database's own access rules always apply.
- Account changes are in `settings-actions.ts` and `auth-actions.ts`. Links in emails open
  `/confirm`, and their wording is in `supabase/templates`.
- Every animal is somebody's pet, and only its owner can add it.
- Each meeting is its own diary entry. Only a person's latest rating counts in an average.
- Reports from people are in the `report_queue` view, which only the Supabase dashboard can
  open. Delete the reported row there if it breaks the rules.
- New reports are emailed once an hour, if there are any. This needs two secrets in the dashboard's
  Vault: `report_email_key` (a Resend key that can only send) and `report_email_to` (your address).
- Notifications are read from other people's diary entries for your pets, so there is nothing to
  keep in step. Emails about them are optional and sent by `send_pet_emails` in the database, using
  the same `report_email_key`. Its limits are explained there.
- A pet's gallery holds the owner's uploads and links to photos on people's entries. The rules for it
  are in `0012_gallery.sql` and `0015_smaller_gallery.sql`.
- Photos are redrawn in the browser before upload, which removes their location.
