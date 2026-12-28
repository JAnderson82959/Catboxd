# Catboxd

Rate every cat you meet. Dogs too.

- `apps/web`: the website (Next.js, React, TypeScript)
- `packages/shared`: rating and form rules, shared with the future Android app
- `supabase`: the database structure and tests for who can do what

## Run it

```
npm install
npm run dev
```

Then open http://localhost:3000. The site runs on sample data held in memory, signed in
as a sample member called Jo Rivers. Changes are lost when the server restarts.

## Check it

```
npm test
npm run typecheck
npm run lint
npm run build
```

`npm test` runs the real migration in an in-memory Postgres, so it needs no setup.

## How it fits together

- Pages read through `apps/web/lib/data.ts` and write through `apps/web/lib/actions.ts`.
  Connecting Supabase means replacing what is inside those two files.
- An animal with no `owner_id` is a **local**. Never call them strays.
- Each meeting is its own diary entry. Only a person's latest rating counts in an average.
- Photos are redrawn in the browser before upload, which removes their location.
