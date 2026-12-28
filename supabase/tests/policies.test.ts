// Runs the real migration in an in-memory Postgres and checks who can do what.
// Supabase's auth and storage schemas are stood in for by the few parts we use.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const db = new PGlite();
const JO = "00000000-0000-0000-0000-000000000001";
const PRIYA = "00000000-0000-0000-0000-000000000002";
const HANA = "00000000-0000-0000-0000-000000000003";
let miso = "";
let admiral = "";

async function as<T = Record<string, unknown>>(user: string | null, sql: string, params: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.uid', $1, true)", [user ?? ""]);
    await tx.exec(`set local role ${user ? "authenticated" : "anon"}`);
    return (await tx.query<T>(sql, params)).rows;
  });
}
const denied = (p: Promise<unknown>) => assert.rejects(p, /row-level security|permission denied|cannot decide/);

before(async () => {
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create table storage.buckets (id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated;
    grant insert, select, delete on storage.objects to authenticated;`);
  await db.exec(await readFile(new URL("../migrations/0001_init.sql", import.meta.url), "utf8"));
  for (const [id, username] of [[JO, "Jo_R"], [PRIYA, "priya"], [HANA, "hana"]]) {
    await db.query("insert into auth.users values ($1, $2)", [id, JSON.stringify({ username })]);
  }
  const add = "insert into animals (slug, name, species, area, owner_id, added_by) values ($1, $2, 'cat', $3, $4, $5) returning id";
  miso = (await as<{ id: string }>(HANA, add, ["miso", "Miso", "", HANA, HANA]))[0].id;
  admiral = (await as<{ id: string }>(JO, add, ["admiral", "Admiral Fluff", "The harbour", null, JO]))[0].id;
});

const log = "insert into meetings (user_id, animal_id, met_on, rating) values ($1, $2, $3, $4)";

test("signing up creates a profile", async () => {
  const rows = await as<{ username: string }>(null, "select username from profiles order by username");
  assert.deepEqual(rows.map((r) => r.username), ["hana", "jo_r", "priya"]);
});

test("you cannot add someone else's pet or act as someone else", async () => {
  const add = "insert into animals (slug, name, species, owner_id, added_by) values ('x', 'X', 'cat', $1, $2)";
  await denied(as(JO, add, [HANA, JO]));
  await denied(as(JO, add, [null, HANA]));
  await denied(as(null, add, [null, null]));
  await denied(as(JO, log, [PRIYA, miso, "2026-01-01", 4]));
});

test("you can rate your own pet, but not with a bad rating or in the future", async () => {
  await as(HANA, log, [HANA, miso, "2026-01-01", 3]);
  await denied(as(JO, log, [JO, miso, "2999-01-01", 5]));
  await assert.rejects(as(JO, log, [JO, miso, "2026-01-01", 3.3]), /check constraint/);
});

test("averages use each person's latest rating", async () => {
  await as(JO, log, [JO, miso, "2026-01-01", 1]);
  await as(JO, log, [JO, miso, "2026-02-01", 5]);
  await as(PRIYA, log, [PRIYA, miso, "2026-01-05", 4]);
  const [s] = await as<{ ratings: number; average: string }>(null, "select * from animal_stats where animal_id = $1", [miso]);
  // Hana 3, Jo 5 (not 1), Priya 4.
  assert.equal(s.ratings, 3);
  assert.equal(Number(s.average), 4);
});

test("favorites stop at three, and are only yours to change", async () => {
  const add = "insert into favorites (user_id, position, animal_id) values ($1, $2, $3)";
  await as(JO, add, [JO, 1, miso]);
  await assert.rejects(as(JO, add, [JO, 2, miso]), /unique constraint/);
  await assert.rejects(as(JO, add, [JO, 4, admiral]), /check constraint/);
  await denied(as(JO, add, [PRIYA, 1, miso]));
  await as(PRIYA, "delete from favorites");
  assert.equal((await as(null, "select * from favorites")).length, 1);
});

test("only owners and adders edit, and nobody edits ownership directly", async () => {
  await as(PRIYA, "update animals set name = 'Hacked'");
  const names = await as<{ name: string }>(null, "select name from animals order by name");
  assert.deepEqual(names.map((n) => n.name), ["Admiral Fluff", "Miso"]);
  await denied(as(JO, "update animals set owner_id = $1 where id = $2", [JO, admiral]));
});

test("only the adder decides a claim, and approval removes the area", async () => {
  await as(PRIYA, "insert into claims (animal_id, claimant_id) values ($1, $2)", [admiral, PRIYA]);
  await denied(as(PRIYA, "insert into claims (animal_id, claimant_id) values ($1, $2)", [miso, PRIYA]));
  assert.equal((await as(HANA, "select * from claims")).length, 0);
  const [claim] = await as<{ id: string }>(JO, "select id from claims");
  await denied(as(PRIYA, "select decide_claim($1, true)", [claim.id]));
  await as(JO, "select decide_claim($1, true)", [claim.id]);
  const [a] = await as<{ owner_id: string; area: string }>(null, "select owner_id, area from animals where id = $1", [admiral]);
  assert.deepEqual(a, { owner_id: PRIYA, area: "" });
});

test("blocking hides both people from each other", async () => {
  await as(HANA, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [HANA, JO]);
  assert.equal((await as(JO, "select * from animals where id = $1", [miso])).length, 0);
  assert.equal((await as(HANA, "select * from meetings where user_id = $1", [JO])).length, 0);
  assert.equal((await as(JO, "select * from blocks")).length, 0);
  await denied(as(JO, "insert into follows (follower_id, followed_id) values ($1, $2)", [JO, HANA]));
});

test("reports cannot be read back, and photos go in your own folder", async () => {
  await as(JO, "insert into reports (reporter_id, profile_id, reason) values ($1, $2, 'Rude')", [JO, PRIYA]);
  await denied(as(JO, "select * from reports"));
  await as(JO, "insert into storage.objects values ('photos', $1)", [`${JO}/a.jpg`]);
  await denied(as(JO, "insert into storage.objects values ('photos', $1)", [`${PRIYA}/a.jpg`]));
});
