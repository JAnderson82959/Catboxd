// Runs the real migrations in an in-memory Postgres and checks who can do what.
// Supabase's auth and storage schemas are stood in for by the few parts we use.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { isReservedUsername } from "../../packages/shared/index.ts";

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

const migrations = new URL("../migrations/", import.meta.url);
const SUPABASE = `
    create role anon; create role authenticated;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as
      $$ select jsonb_build_object('amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', extract(epoch from now())::bigint - coalesce(nullif(current_setting('test.login_age', true), ''), '0')::int))) $$;
    create table storage.buckets (id text, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text, created_at timestamptz default now());
    alter table storage.objects enable row level security;
    create function storage.foldername(name text) returns text[] language sql immutable as
      $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    grant usage on schema public, auth, storage to anon, authenticated;
    grant insert, select, delete on storage.objects to authenticated;`;

before(async () => {
  await db.exec(SUPABASE);
  for (const file of (await readdir(migrations)).sort()) await db.exec(await readFile(new URL(file, migrations), "utf8"));
  for (const [id, username] of [[JO, "Jo_R"], [PRIYA, "priya"], [HANA, "hana"]]) {
    await db.query("insert into auth.users values ($1, $2)", [id, JSON.stringify({ username })]);
  }
  const add = "insert into animals (slug, name, owner_id) values ($1, $2, $3) returning id";
  miso = (await as<{ id: string }>(HANA, add, ["miso", "Miso", HANA]))[0].id;
  admiral = (await as<{ id: string }>(JO, add, ["admiral", "Admiral Fluff", JO]))[0].id;
});

const log = "insert into meetings (user_id, animal_id, met_on, rating) values ($1, $2, $3, $4)";
/** Today in UTC, or some days either side. */
const day = (n = 0) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);

test("signing up creates a profile", async () => {
  const rows = await as<{ username: string }>(null, "select username from profiles order by username");
  assert.deepEqual(rows.map((r) => r.username), ["hana", "jo_r", "priya"]);
});

test("you cannot add someone else's pet or act as someone else", async () => {
  const add = "insert into animals (slug, name, owner_id) values ('x', 'X', $1)";
  await denied(as(JO, add, [HANA]));
  await assert.rejects(as(JO, add, [null]), /row-level security|not-null/);
  await denied(as(null, add, [JO]));
  await denied(as(JO, log, [PRIYA, miso, day(), 4]));
});

test("you can rate your own pet, but not with a bad rating or another day's date", async () => {
  await as(HANA, log, [HANA, miso, day(), 3]);
  for (const n of [-2, 2]) await denied(as(JO, log, [JO, miso, day(n), 5]));
  await denied(as(HANA, "update meetings set met_on = $1", [day(-1)]));
  await assert.rejects(as(JO, log, [JO, miso, day(), 3.3]), /check constraint/);
});

test("averages use each person's latest rating", async () => {
  await as(JO, log, [JO, miso, day(-1), 1]);
  await as(JO, log, [JO, miso, day(), 5]);
  await as(PRIYA, log, [PRIYA, miso, day(), 4]);
  const [s] = await as<{ ratings: number; average: string }>(null, "select * from animal_cards where id = $1", [miso]);
  // Hana 3, Jo 5 (not 1), Priya 4.
  assert.equal(s.ratings, 3);
  assert.equal(Number(s.average), 4);
  // The home page lists these, so Jo appears once, with the newest entry.
  const entries = await as<{ rating: string; met_on: string }>(null, "select rating, met_on::text from latest_ratings where animal_id = $1 and user_id = $2", [miso, JO]);
  assert.deepEqual(entries.map((e) => [Number(e.rating), e.met_on]), [[5, day()]]);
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

test("photos must be uploads or samples, not links", async () => {
  const add = "insert into animals (slug, name, owner_id, photo_path) values ($1, 'P', $2, $3)";
  await assert.rejects(as(JO, add, ["p1", JO, "https://example.com/a.jpg"]), /check constraint/);
  await assert.rejects(as(JO, add, ["p1", JO, "../secrets.jpg"]), /check constraint/);
  await as(JO, add, ["p1", JO, `${JO}/${PRIYA}.jpg`]);
  await as(JO, "update animals set name = 'Paused' where slug = 'p1'");
  await db.query("delete from animals where slug = 'p1'");
});

test("only owners edit, and nobody can hand a pet to someone else", async () => {
  await as(PRIYA, "update animals set name = 'Hacked'");
  const names = await as<{ name: string }>(null, "select name from animals order by name");
  assert.deepEqual(names.map((n) => n.name), ["Admiral Fluff", "Miso"]);
  await denied(as(JO, "update animals set owner_id = $1 where id = $2", [PRIYA, admiral]));
});

test("only you can edit or delete your entries, and a pet takes its entries with it", async () => {
  await as(HANA, "insert into animals (slug, name, owner_id) values ('brief', 'Brief', $1)", [HANA]);
  const [{ id }] = await as<{ id: string }>(null, "select id from animals where slug = 'brief'");
  await as(JO, log, [JO, id, day(), 4]);
  const entries = () => as<{ rating: string }>(null, "select rating from meetings where animal_id = $1", [id]);
  await as(HANA, "update meetings set rating = 5 where animal_id = $1", [id]);
  await as(HANA, "delete from meetings where animal_id = $1", [id]);
  assert.equal(Number((await entries())[0].rating), 4);
  await as(JO, "update meetings set rating = 2, review = 'Changed my mind' where animal_id = $1", [id]);
  assert.equal(Number((await entries())[0].rating), 2);
  await denied(as(JO, "update meetings set animal_id = $1", [miso]));
  await as(JO, "delete from animals where id = $1", [id]);
  assert.equal((await entries()).length, 1);
  await as(HANA, "delete from animals where id = $1", [id]);
  assert.equal((await entries()).length, 0);
});

test("blocking hides both people from each other", async () => {
  await as(JO, "insert into follows (follower_id, followed_id) values ($1, $2)", [JO, HANA]);
  await as(HANA, "insert into follows (follower_id, followed_id) values ($1, $2)", [HANA, JO]);
  await as(HANA, "insert into follows (follower_id, followed_id) values ($1, $2)", [HANA, PRIYA]);
  await as(HANA, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [HANA, JO]);
  assert.equal((await as(JO, "select * from animals where id = $1", [miso])).length, 0);
  assert.equal((await as(HANA, "select * from meetings where user_id = $1", [JO])).length, 0);
  assert.equal((await as(JO, "select * from blocks")).length, 0);
  // Follows between them end, and Miso leaves Jo's favorites. Nothing else does.
  assert.deepEqual(await as(null, "select follower_id, followed_id from follows"), [{ follower_id: HANA, followed_id: PRIYA }]);
  assert.equal((await db.query("select * from favorites where user_id = $1", [JO])).rows.length, 0);
  assert.deepEqual((await as<{ username: string }>(HANA, "select * from my_blocks()")).map((p) => p.username), ["jo_r"]);
  assert.equal((await as(JO, "select * from my_blocks()")).length, 0);
  await denied(as(null, "select * from my_blocks()"));
  await denied(as(JO, "insert into follows (follower_id, followed_id) values ($1, $2)", [JO, HANA]));
});

test("reports cannot be read back, and photos go in your own folder", async () => {
  await as(JO, "insert into reports (reporter_id, profile_id, reason) values ($1, $2, 'Rude')", [JO, PRIYA]);
  await denied(as(JO, "select * from reports"));
  await denied(as(JO, "select * from report_queue"));
  await denied(as(null, "select * from report_queue"));
  await denied(as(JO, "insert into reports (reporter_id, profile_id, reason) values ($1, $2, 'Framed')", [PRIYA, HANA]));
  await assert.rejects(as(JO, "insert into reports (reporter_id, profile_id, reason) values ($1, $2, 'Again')", [JO, PRIYA]), /unique/);
  const { rows } = await db.query("select kind, about, reported_by, reason from report_queue");
  assert.deepEqual(rows, [{ kind: "person", about: "priya", reported_by: "jo_r", reason: "Rude" }]);
  await as(JO, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [`${JO}/a.jpg`]);
  await denied(as(JO, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [`${PRIYA}/a.jpg`]));
});

test("usernames can change, but only your own and never to a taken one", async () => {
  await as(PRIYA, "update profiles set username = 'priya_2' where id = $1", [PRIYA]);
  await as(PRIYA, "update profiles set username = 'hacked' where id = $1", [HANA]);
  await assert.rejects(as(PRIYA, "update profiles set username = 'hana' where id = $1", [PRIYA]), /unique/);
  const rows = await as<{ username: string }>(null, "select username from profiles where id in ($1, $2) order by username", [PRIYA, HANA]);
  assert.deepEqual(rows.map((r) => r.username), ["hana", "priya_2"]);
});

test("animals with no owner go to whoever added them, with their reviews", async () => {
  const old = new PGlite();
  const files = (await readdir(migrations)).sort();
  await old.exec(SUPABASE);
  for (const file of files.slice(0, 2)) await old.exec(await readFile(new URL(file, migrations), "utf8"));
  await old.query("insert into auth.users values ($1, '{\"username\": \"jo_r\"}')", [JO]);
  await old.exec(`
    insert into animals (slug, name, species, area, added_by) values ('kept', 'K', 'cat', 'The harbour', '${JO}'), ('orphan', 'O', 'dog', '', null);
    insert into meetings (user_id, animal_id, met_on, rating) select '${JO}', id, '2026-01-01', 4 from animals;`);
  await old.exec(await readFile(new URL(files[2], migrations), "utf8"));
  assert.deepEqual((await old.query("select slug, owner_id, ratings from animal_cards")).rows, [{ slug: "kept", owner_id: JO, ratings: 1 }]);
});

test("reports made before copies were kept get one", async () => {
  const old = new PGlite();
  const files = (await readdir(migrations)).sort();
  const upTo = files.findIndex((f) => f.startsWith("0008"));
  await old.exec(SUPABASE);
  for (const file of files.slice(0, upTo)) await old.exec(await readFile(new URL(file, migrations), "utf8"));
  await old.query("insert into auth.users values ($1, $2)", [JO, "{\"username\": \"jo_r\"}"]);
  await old.exec(`
    insert into animals (slug, name, owner_id) values ('kit', 'Kit', '${JO}');
    insert into meetings (user_id, animal_id, met_on, rating, review) select '${JO}', id, current_date, 4, 'Hm' from animals;
    insert into reports (reporter_id, profile_id, reason) values ('${JO}', '${JO}', 'a');
    insert into reports (reporter_id, animal_id, reason) select '${JO}', id, 'b' from animals;
    insert into reports (reporter_id, meeting_id, reason) select '${JO}', id, 'c' from meetings;`);
  await old.exec(await readFile(new URL(files[upTo], migrations), "utf8"));
  await old.exec("delete from auth.users");
  assert.deepEqual((await old.query("select kind, about, pet, review, deleted from report_queue order by reason")).rows, [
    { kind: "person", about: "jo_r", pet: null, review: null, deleted: true },
    { kind: "pet", about: "jo_r", pet: "Kit", review: null, deleted: true },
    { kind: "review", about: "jo_r", pet: "Kit", review: "Hm", deleted: true },
  ]);
});

test("new reports are emailed once, without private details, and again if sending failed", async () => {
  // Stand-ins for Supabase's secrets and web requests. Each request is kept to look at.
  await db.exec(`
    create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);
    create schema net; create table net._http_response (id bigint, status_code int);
    create table net.sent (id bigint generated always as identity, url text, headers jsonb, body jsonb);
    create function net.http_post(url text, headers jsonb, body jsonb, timeout_milliseconds int) returns bigint language sql as
      $$ insert into net.sent (url, headers, body) values ($1, $2, $3) returning id $$;
    delete from reports;`);
  const run = () => db.exec("select send_report_email()");
  const sent = async () => (await db.query<{ id: number; url: string; body: { to: string[]; subject: string; text: string } }>("select * from net.sent order by id")).rows;
  await denied(as(JO, "select send_report_email()"));
  await denied(as(null, "select send_report_email()"));

  await as(JO, "insert into reports (reporter_id, animal_id, reason) values ($1, $2, 'Secret note')", [JO, miso]);
  await run();
  assert.equal((await sent()).length, 0, "nothing is sent before it is set up");
  await db.exec("insert into vault.decrypted_secrets values ('report_email_key', 'k'), ('report_email_to', 'me@example.com')");
  await run();
  await run();
  const [first, ...rest] = await sent();
  assert.equal(rest.length, 0);
  assert.equal(first.url, "https://api.resend.com/emails");
  assert.deepEqual([first.body.to, first.body.subject], [["me@example.com"], "New report on Catboxd"]);
  assert.match(first.body.text, /^- Pet: https:\/\/catboxd\.fyi\/animals\/miso\n/);
  assert.doesNotMatch(first.body.text, /Secret|jo_r/);

  // The first one failed, so it goes out again along with a newer report.
  await db.query("insert into net._http_response values ($1, 500)", [first.id]);
  await as(HANA, "insert into reports (reporter_id, profile_id, reason) values ($1, $2, 'Rude')", [HANA, PRIYA]);
  await run();
  const second = (await sent())[1];
  assert.equal(second.body.subject, "2 new reports on Catboxd");
  await db.query("insert into net._http_response values ($1, 200)", [second.id]);
  await run();
  assert.equal((await sent()).length, 2);
  await denied(as(JO, "insert into reports (reporter_id, profile_id, reason, emailed_at) values ($1, $2, 'Hidden', now())", [JO, HANA]));
});

test("a report outlives what it is about, for 90 days", async () => {
  await db.exec("delete from reports");
  const [{ id: pet }] = await as<{ id: string }>(PRIYA, "insert into animals (slug, name, owner_id) values ('rude', 'Rude Name', $1) returning id", [PRIYA]);
  const [{ id: review }] = await as<{ id: string }>(PRIYA, "insert into meetings (user_id, animal_id, met_on, rating, review) values ($1, $2, $3, 1, 'Nasty') returning id", [PRIYA, pet, day()]);
  await as(HANA, "insert into reports (reporter_id, animal_id, reason) values ($1, $2, 'A')", [HANA, pet]);
  await as(HANA, "insert into reports (reporter_id, meeting_id, reason) values ($1, $2, 'B')", [HANA, review]);
  await as(PRIYA, "update meetings set review = 'Lovely' where id = $1", [review]);
  await as(PRIYA, "delete from animals where id = $1", [pet]);
  assert.deepEqual((await db.query("select kind, about, pet, review, deleted from report_queue order by reason")).rows, [
    { kind: "pet", about: "priya_2", pet: "Rude Name", review: null, deleted: true },
    { kind: "review", about: "priya_2", pet: "Rude Name", review: "Nasty", deleted: true },
  ]);
  await db.exec("delete from net.sent; select send_report_email()");
  const { rows: [{ body }] } = await db.query<{ body: { text: string } }>("select body from net.sent");
  assert.match(body.text, /^- Pet: Rude Name, owned by priya_2 \(deleted\)\n- Review by priya_2 of Rude Name \(deleted\)\n/);
  await assert.rejects(as(HANA, "insert into reports (reporter_id, reason) values ($1, 'About nothing')", [HANA]), /one thing/);
  await denied(as(HANA, "insert into reports (reporter_id, profile_id, reason, about) values ($1, $2, 'Framed', 'jo_r')", [HANA, PRIYA]));
  await denied(as(HANA, "select delete_old_reports()"));
  await db.exec("update reports set created_at = now() - interval '91 days' where reason = 'A'; select delete_old_reports()");
  assert.deepEqual((await db.query("select reason from reports")).rows, [{ reason: "B" }]);
});

test("nobody can flood the site", async () => {
  const pets = "insert into animals (slug, name, owner_id) select $2 || n, 'Many', $1 from generate_series(1, $3::int) n";
  await assert.rejects(as(PRIYA, pets, [PRIYA, "many", 51]), /up to 50 pets/);
  await as(PRIYA, pets, [PRIYA, "many", 50]);
  await assert.rejects(as(PRIYA, pets, [PRIYA, "more", 1]), /up to 50 pets/);
  const many = "insert into meetings (user_id, animal_id, met_on, rating) select $1, id, $2, 3 from animals where name = 'Many' order by slug limit $3";
  await as(HANA, many, [HANA, day(), 40]);
  await assert.rejects(as(HANA, many, [HANA, day(), 20]), /limit for today/);
  await db.exec("update meetings set created_at = now() - interval '2 days'");
  const [{ id: one }] = await as<{ id: string }>(null, "select id from animals where slug = 'many1'");
  for (let n = 0; n < 5; n++) await as(HANA, log, [HANA, one, day(), 2]);
  await assert.rejects(as(HANA, log, [HANA, one, day(), 2]), /limit for today/);
  const report = "insert into reports (reporter_id, animal_id, reason) select $1, id, 'x' from animals where name = 'Many' limit $2";
  await assert.rejects(as(HANA, report, [HANA, 21]), /limit for today/);
  const photos = "insert into storage.objects (bucket_id, name) values ('photos', $1)";
  for (let n = 0; n < 60; n++) await as(HANA, photos, [`${HANA}/${n}.jpg`]);
  await denied(as(HANA, photos, [`${HANA}/60.jpg`]));
  await as(PRIYA, photos, [`${PRIYA}/0.jpg`]);
  await db.exec("delete from animals where name = 'Many'");
});

test("page addresses are short, and official names are kept back", async () => {
  await assert.rejects(as(JO, "insert into animals (slug, name, owner_id) values ($1, 'Long', $2)", ["a".repeat(61), JO]), /check constraint/);
  for (const name of ["admin", "administrator", "contact", "help", "mod", "moderator", "official", "privacy", "root", "security", "staff", "support", "system", "team", "terms", "_admin_", "catboxd_x", "helper", "teammate"]) {
    const change = as(JO, "update profiles set username = $1 where id = $2", [name, JO]);
    // The website and the database must agree.
    if (isReservedUsername(name)) await assert.rejects(change, /username_not_reserved/);
    else await change;
  }
});

// Last, because it removes someone the other tests use.
test("deleting an account removes that person and their pets", async () => {
  await denied(as(null, "select delete_account()"));
  await db.exec("set test.login_age = '301'");
  await denied(as(HANA, "select delete_account()").catch((e) => { throw new Error(e.message === "Log in again first" ? "permission denied" : e.message); }));
  await db.exec("set test.login_age = '0'");
  await as(HANA, "select delete_account()");
  const people = await as<{ id: string }>(null, "select id from profiles order by id");
  assert.deepEqual(people.map((p) => p.id), [JO, PRIYA]);
  assert.deepEqual(await as(null, "select slug from animals"), [{ slug: "admiral" }]);
});
