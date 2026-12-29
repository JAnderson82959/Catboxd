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
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb, email text, email_confirmed_at timestamptz default now());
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
  assert.deepEqual((await db.query("select follower_id, followed_id from follows")).rows, [{ follower_id: HANA, followed_id: PRIYA }]);
  assert.equal((await db.query("select * from favorites where user_id = $1", [JO])).rows.length, 0);
  assert.deepEqual((await as<{ username: string }>(HANA, "select * from my_blocks()")).map((p) => p.username), ["jo_r"]);
  assert.equal((await as(JO, "select * from my_blocks()")).length, 0);
  await denied(as(null, "select * from my_blocks()"));
  await denied(as(JO, "insert into follows (follower_id, followed_id) values ($1, $2)", [JO, HANA]));
});

test("a profile picture is your own, from your own folder", async () => {
  const set = "update profiles set photo_path = $2 where id = $1 returning photo_path";
  const mine = `${JO}/${HANA}.jpg`;
  assert.deepEqual(await as(JO, set, [JO, mine]), [{ photo_path: mine }]);
  assert.deepEqual(await as(null, "select photo_path from profiles where id = $1", [JO]), [{ photo_path: mine }]);
  assert.deepEqual(await as(PRIYA, set, [JO, null]), []);
  for (const path of [`${PRIYA}/${HANA}.jpg`, "samples/miso.svg", "https://example.com/a.jpg"]) {
    await assert.rejects(as(JO, set, [JO, path]), /check constraint/);
  }
  assert.deepEqual(await as(JO, set, [JO, null]), [{ photo_path: null }]);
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

/** Starts the notification tests from nothing, with emails on for Hana. Returns ways to add an entry and to send. */
async function notifying() {
  await db.exec(`delete from meetings; delete from pet_emails; delete from net.sent; delete from net._http_response;
    update notification_settings set seen_at = now() - interval '1 day', email_since = null;
    update auth.users set email = raw_user_meta_data ->> 'username' || '@example.com';`);
  await as(HANA, "select set_pet_emails(true)");
  await db.exec("update notification_settings set email_since = now() - interval '1 day' where email_since is not null");
  return {
    rate: (who: string, minutesAgo: number, review = "", pet = miso) => db.query(
      "insert into meetings (user_id, animal_id, met_on, rating, review, created_at) values ($1, $2, current_date, 4.5, $3, now() - $4 * interval '1 minute')", [who, pet, review, minutesAgo]),
    send: async () => {
      await db.exec("delete from net.sent; select send_pet_emails()");
      return (await db.query<{ id: number; body: { to: string[]; subject: string; text: string; headers: Record<string, string> } }>("select id, body from net.sent order by id")).rows;
    },
    /** Moves everything that has happened an hour into the past. */
    hourLater: () => db.exec(`update pet_emails set sent_at = sent_at - interval '1 hour', since = since - interval '1 hour';
      update meetings set created_at = created_at - interval '1 hour';
      update notification_settings set seen_at = seen_at - interval '1 hour', email_since = email_since - interval '1 hour';`),
  };
}

test("notifications are other people's entries for your pets, and only you see them", async () => {
  const { rate } = await notifying();
  // Jo and Hana have blocked each other. Hana's own entry is not news to her.
  for (const [who, ago] of [[PRIYA, 5], [PRIYA, 3], [HANA, 4], [JO, 4]] as const) await rate(who, ago);
  await rate(PRIYA, 2, "", admiral);
  const list = () => as<{ user_id: string; animal_id: string; is_new: boolean; at: string }>(HANA, "select user_id, animal_id, is_new, created_at::text as at from notifications order by created_at");
  const [older, newer, ...rest] = await list();
  assert.equal(rest.length, 0);
  assert.deepEqual([older, newer].map((n) => [n.user_id, n.animal_id, n.is_new]), [[PRIYA, miso, true], [PRIYA, miso, true]]);
  assert.deepEqual((await as<{ animal_id: string }>(JO, "select animal_id from notifications")).map((n) => n.animal_id), [admiral]);
  assert.equal((await as(PRIYA, "select * from notifications")).length, 0);
  await denied(as(null, "select * from notifications"));

  await as(HANA, "select mark_notifications_seen($1)", [older.at]);
  assert.deepEqual((await list()).map((n) => n.is_new), [false, true]);
  await as(HANA, "select mark_notifications_seen('2999-01-01')");
  assert.deepEqual((await list()).map((n) => n.is_new), [false, false]);
  await rate(PRIYA, -1);
  assert.equal((await list()).at(-1)!.is_new, true, "nobody can mark the future as seen");
  assert.equal((await as<{ is_new: boolean }>(JO, "select is_new from notifications"))[0].is_new, true, "only your own are marked");
});

test("a photo without text is a review, and stars alone are not", async () => {
  const { rate, send } = await notifying();
  await rate(PRIYA, 5);
  const kinds = async () => {
    const [{ rows: [entry] }, [latest], [told]] = [
      await db.query<{ is_review: boolean }>("select is_review from meetings"),
      await as<{ is_review: boolean }>(null, "select is_review from latest_ratings"),
      await as<{ is_review: boolean }>(HANA, "select is_review from notifications"),
    ];
    return [entry.is_review, latest.is_review, told.is_review];
  };
  assert.deepEqual(await kinds(), [false, false, false]);
  await as(PRIYA, "update meetings set photo_path = $1", [`${PRIYA}/${JO}.jpg`]);
  assert.deepEqual(await kinds(), [true, true, true]);
  assert.equal((await send())[0].body.subject, "priya_2 reviewed Miso");
  await as(PRIYA, "update meetings set photo_path = null");
  assert.deepEqual(await kinds(), [false, false, false]);
  await as(PRIYA, "update meetings set review = 'Good cat'");
  assert.deepEqual(await kinds(), [true, true, true]);
  await assert.rejects(as(PRIYA, "update meetings set is_review = true"), /can only be updated to DEFAULT/);
});

test("tags are short, tidy and on your own entries, and make an entry a review", async () => {
  const { rate } = await notifying();
  await rate(PRIYA, 5);
  const set = (who: string, tags: (string | null)[]) => as(who, "update meetings set tags = $1", [tags]);
  await set(HANA, ["hacked"]);
  await set(PRIYA, ["lap cat", "très doux"]);
  assert.deepEqual(await as(null, "select tags, is_review from latest_ratings"), [{ tags: ["lap cat", "très doux"], is_review: true }]);
  for (const bad of [[""], [" a"], ["a,b"], ["a\nb"], ["a", "a"], ["a".repeat(31)], [null], Array.from({ length: 11 }, (_, n) => `t${n}`)]) {
    await assert.rejects(set(PRIYA, bad), /check constraint/, JSON.stringify(bad));
  }
  // What is reported keeps them, even if they are changed afterwards.
  await db.exec("delete from reports");
  await as(HANA, "insert into reports (reporter_id, meeting_id, reason) select $1, id, 'Rude tag' from meetings", [HANA]);
  await set(PRIYA, []);
  assert.deepEqual((await db.query("select review from report_queue")).rows, [{ review: "\nTags: lap cat, très doux" }]);
  assert.equal((await as<{ is_review: boolean }>(null, "select is_review from latest_ratings"))[0].is_review, false);
});

test("you are told who follows you, until they stop", async () => {
  await notifying();
  await db.exec("delete from follows");
  await as(PRIYA, "insert into follows (follower_id, followed_id) values ($1, $2)", [PRIYA, HANA]);
  const list = (who: string) => as<{ follower_id: string; is_new: boolean }>(who, "select follower_id, is_new from new_followers");
  assert.deepEqual(await list(HANA), [{ follower_id: PRIYA, is_new: true }]);
  assert.equal((await list(PRIYA)).length, 0);
  await denied(as(null, "select * from new_followers"));
  // The two people in it see a follow. Everyone sees the number.
  const seen = async (who: string) => (await as(who, "select * from follows")).length;
  assert.deepEqual([await seen(HANA), await seen(PRIYA), await seen(JO)], [1, 1, 0]);
  await denied(as(null, "select * from follows"));
  for (const who of [JO, null]) assert.deepEqual(await as(who, "select follower_count($1) as n, following_count($2) as m, following_count($1) as none", [HANA, PRIYA]), [{ n: 1, m: 1, none: 0 }]);
  await as(HANA, "select mark_notifications_seen(now())");
  assert.deepEqual(await list(HANA), [{ follower_id: PRIYA, is_new: false }]);
  await as(PRIYA, "delete from follows");
  assert.equal((await list(HANA)).length, 0);
});

test("people comment on reviews they can see, and the writer of either can delete", async () => {
  const { rate } = await notifying();
  await rate(HANA, 9, "Good cat");
  await rate(PRIYA, 8, "", admiral);
  const review = async (who: string) => (await db.query<{ id: string }>("select id from meetings where user_id = $1", [who])).rows[0].id;
  const [hanas, stars] = [await review(HANA), await review(PRIYA)];
  const add = "insert into comments (meeting_id, user_id, body) values ($1, $2, $3) returning id";
  const say = async (who: string, body: string, on = hanas) => (await as<{ id: string }>(who, add, [on, who, body]))[0].id;
  const count = async (who: string | null) => (await as(who, "select id from comments")).length;
  const news = (who: string) => as<{ user_id: string; on_yours: boolean; is_new: boolean }>(who, "select user_id, on_yours, is_new from new_comments");

  const first = await say(PRIYA, "Agreed");
  // Not as someone else, on only stars, while blocked, logged out or saying nothing.
  await denied(as(PRIYA, add, [hanas, JO, "Hm"]));
  await denied(say(HANA, "Hm", stars));
  await denied(say(JO, "Hm"));
  await denied(as(null, add, [hanas, PRIYA, "Hm"]));
  for (const body of ["", " \n ", "a".repeat(1001)]) await assert.rejects(say(PRIYA, body), /comments_body_check/);
  await denied(as(PRIYA, "update comments set body = 'Changed'"));
  assert.deepEqual([await count(null), await count(PRIYA), await count(JO)], [1, 1, 0]);

  assert.deepEqual(await news(HANA), [{ user_id: PRIYA, on_yours: true, is_new: true }]);
  assert.equal((await news(PRIYA)).length, 0);
  await denied(as(null, "select * from new_comments"));
  // An answer is news to people who commented before it.
  await say(HANA, "Thank you");
  assert.deepEqual(await news(PRIYA), [{ user_id: HANA, on_yours: false, is_new: true }]);
  assert.equal((await news(HANA)).length, 1);

  // A report keeps what it said.
  await db.exec("delete from reports; delete from net.sent");
  await as(HANA, "insert into reports (reporter_id, comment_id, reason) values ($1, $2, 'Rude')", [HANA, first]);
  await db.exec("select send_report_email()");
  const { rows: [{ body }] } = await db.query<{ body: { text: string } }>("select body from net.sent");
  assert.ok(body.text.includes(`- Comment by priya_2: https://catboxd.fyi/animals/miso/reviews/${hanas}\n`));
  // Priya cannot delete Hana's comment. Hana can delete Priya's, because the review is hers.
  await as(PRIYA, "delete from comments where user_id = $1", [HANA]);
  assert.equal(await count(null), 2);
  await as(HANA, "delete from comments where id = $1", [first]);
  assert.equal(await count(null), 1);
  assert.deepEqual((await db.query("select kind, about, pet, comment, deleted from report_queue")).rows, [{ kind: "comment", about: "priya_2", pet: "Miso", comment: "Agreed", deleted: true }]);

  // A block removes what the two said to each other.
  await say(PRIYA, "Still here");
  await as(PRIYA, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [PRIYA, HANA]);
  assert.deepEqual((await as<{ body: string }>(null, "select body from comments")).map((c) => c.body), ["Thank you"]);
  assert.deepEqual([await count(PRIYA), (await news(PRIYA)).length], [0, 0]);
  await as(PRIYA, "delete from blocks where blocked_id = $1", [HANA]);
  // They go with the review.
  await as(HANA, "delete from meetings where id = $1", [hanas]);
  assert.equal((await db.query("select id from comments")).rows.length, 0);
});

test("notification settings are private", async () => {
  await notifying();
  assert.deepEqual((await as<{ user_id: string }>(JO, "select user_id, seen_at, email_since from notification_settings")).map((r) => r.user_id), [JO]);
  await denied(as(HANA, "select token from notification_settings"));
  await denied(as(HANA, "update notification_settings set seen_at = now()"));
  await denied(as(HANA, "select * from pet_emails"));
  for (const who of [HANA, null]) await denied(as(who, "select send_pet_emails()"));
  for (const call of ["set_pet_emails(true)", "mark_notifications_seen(now())"]) await denied(as(null, `select ${call}`));
});

test("pet emails are grouped, at most hourly, and only for people who want them", async () => {
  const { rate, send, hourLater } = await notifying();
  await rate(PRIYA, 5, "Secret review");
  await rate(PRIYA, 5, "", admiral);
  await rate(JO, 5);
  await rate(PRIYA, 0);
  const [first, ...others] = await send();
  assert.equal(others.length, 0, "Jo has not turned them on");
  assert.deepEqual([first.body.to, first.body.subject], [["hana@example.com"], "priya_2 reviewed Miso"]);
  assert.match(first.body.text, /^priya_2 reviewed Miso, 4\.5 stars\nhttps:\/\/catboxd\.fyi\/animals\/miso\n\nTurn off these emails: /);
  assert.doesNotMatch(first.body.text, /Secret|jo_r/);

  // The one that was still being saved waits for the next email, an hour on.
  await rate(PRIYA, 0);
  assert.equal((await send()).length, 0);
  await hourLater();
  const [second] = await send();
  assert.equal(second.body.subject, "2 new ratings and reviews of your pets");
  assert.equal(second.body.text.match(/priya_2 rated Miso, 4\.5 stars/g)!.length, 2);
  await hourLater();
  assert.equal((await send()).length, 0, "nothing is sent twice");

  // Seen on the site already, or not confirmed.
  await db.exec("update notification_settings set email_since = now() - interval '1 day' where email_since is not null");
  await db.exec(`update auth.users set email_confirmed_at = null where id = '${HANA}'`);
  assert.equal((await send()).length, 0);
  await db.exec("update auth.users set email_confirmed_at = now()");
  await as(HANA, "select mark_notifications_seen(now())");
  assert.equal((await send()).length, 0);
});

test("a pet email that failed goes out again an hour later", async () => {
  const { rate, send, hourLater } = await notifying();
  await rate(PRIYA, 5);
  const [failed] = await send();
  await db.query("insert into net._http_response values ($1, 500)", [failed.id]);
  assert.equal((await send()).length, 0);
  await hourLater();
  const [again] = await send();
  assert.equal(again.body.subject, "priya_2 rated Miso");
  await db.query("insert into net._http_response values ($1, 422)", [again.id]);
  await send();
  await hourLater();
  assert.equal((await send()).length, 0, "one that can never be sent is dropped");
});

test("pet emails stop at 50 a day", async () => {
  const { rate, send } = await notifying();
  await rate(PRIYA, 5);
  await db.exec("insert into pet_emails (since, sent_at) select now(), now() - interval '2 hours' from generate_series(1, 50)");
  assert.equal((await send()).length, 0);
  await db.exec("update pet_emails set sent_at = now() - interval '25 hours' where id = (select min(id) from pet_emails)");
  assert.equal((await send()).length, 1);
});

test("the link in a pet email turns them off without logging in", async () => {
  const { rate, send } = await notifying();
  await rate(PRIYA, 5);
  const [{ body }] = await send();
  const [, token] = /Turn off these emails: https:\/\/catboxd\.fyi\/emails-off\?token=([0-9a-f-]{36})$/.exec(body.text)!;
  assert.equal(body.headers["List-Unsubscribe"], `<https://catboxd.fyi/emails-off?token=${token}>`);
  const off = async (link: string) => (await as<{ ok: boolean }>(null, "select turn_off_pet_emails($1) as ok", [link]))[0].ok;
  const on = async () => (await as<{ email_since: string | null }>(HANA, "select email_since from notification_settings"))[0].email_since !== null;
  assert.equal(await off(PRIYA), false);
  assert.equal(await on(), true);
  assert.equal(await off(token), true);
  assert.equal(await on(), false);
});

const file = (who: string, n: number) => `${who}/00000000-0000-0000-0000-0000000000${n + 10}.jpg`;
const upload = "insert into gallery_photos (animal_id, photo_path) values ($1, $2)";
const pick = "insert into gallery_photos (animal_id, meeting_id) values ($1, $2)";
/** Hana's empty gallery for Miso, and an entry of Priya's with a photo to pick. */
async function galleryOfMiso() {
  await db.exec("delete from gallery_photos; delete from meetings");
  const add = "insert into meetings (user_id, animal_id, met_on, rating, photo_path) values ($1, $2, current_date, 4, $3) returning id";
  const [{ id: entry }] = (await db.query<{ id: string }>(add, [PRIYA, miso, file(PRIYA, 0)])).rows;
  const inside = async (who: string | null = null) => (await as<{ it: string }>(who, "select coalesce(photo_path::text, meeting_id::text) as it from gallery_photos order by position")).map((r) => r.it);
  return { entry, add, inside };
}

test("only the owner fills a gallery, with their own photos or ones from that pet's entries", async () => {
  const { entry, add, inside } = await galleryOfMiso();
  await as(HANA, upload, [miso, file(HANA, 1)]);
  await as(HANA, pick, [miso, entry]);
  assert.deepEqual(await inside(), [file(HANA, 1), entry]);
  await assert.rejects(as(HANA, pick, [miso, entry]), /unique/);

  for (const who of [PRIYA, null]) await denied(as(who, upload, [miso, file(PRIYA, 2)]));
  await denied(as(HANA, upload, [miso, file(PRIYA, 0)]));
  await denied(as(HANA, upload, [miso, "samples/miso.svg"]));
  // Not from another pet, and not an entry with no photo.
  const other = (await db.query<{ id: string }>(add, [PRIYA, admiral, file(PRIYA, 3)])).rows[0].id;
  const plain = (await db.query<{ id: string }>(add, [PRIYA, miso, null])).rows[0].id;
  for (const id of [other, plain]) await denied(as(HANA, pick, [miso, id]));
  await assert.rejects(as(HANA, "insert into gallery_photos (animal_id, photo_path, meeting_id) values ($1, $2, $3)", [miso, file(HANA, 4), plain]), /check constraint|row-level/);

  await as(PRIYA, "delete from gallery_photos");
  assert.equal((await inside()).length, 2);
  await denied(as(HANA, "update gallery_photos set photo_path = $1", [file(PRIYA, 0)]));
});

test("a gallery holds 6 photos, in the order the owner chose", async () => {
  const { inside } = await galleryOfMiso();
  for (let n = 1; n <= 6; n++) await as(HANA, upload, [miso, file(HANA, n)]);
  await assert.rejects(as(HANA, upload, [miso, file(HANA, 13)]), /up to 6 photos/);
  const ids = (await as<{ id: string }>(HANA, "select id from gallery_photos order by position desc")).map((r) => r.id);
  await as(PRIYA, "select arrange_gallery($1)", [ids]);
  assert.equal((await inside())[0], file(HANA, 1), "nobody else can change the order");
  await denied(as(null, "select arrange_gallery($1)", [ids]));
  await as(HANA, "select arrange_gallery($1)", [ids]);
  assert.deepEqual(await inside(), Array.from({ length: 6 }, (_, n) => file(HANA, 6 - n)));
  // A gap in the middle leaves room for one more, at the end.
  await as(HANA, "delete from gallery_photos where id = $1", [ids[3]]);
  await as(HANA, upload, [miso, file(HANA, 14)]);
  assert.equal((await inside()).at(-1), file(HANA, 14));
});

test("whoever took a photo decides whether it is in a gallery", async () => {
  const { entry, inside } = await galleryOfMiso();
  const picked = async () => { await as(HANA, pick, [miso, entry]); assert.equal((await inside()).length, 1); };
  await picked();
  await as(PRIYA, "update meetings set rating = 2, review = 'Hm' where id = $1", [entry]);
  assert.equal((await inside()).length, 1);
  // The owner did not choose the new photo, so it has to be picked again.
  await as(PRIYA, "update meetings set photo_path = $1 where id = $2", [file(PRIYA, 5), entry]);
  assert.equal((await inside()).length, 0);
  await picked();
  await as(HANA, "update meetings set gallery_ok = false where id = $1", [entry]);
  assert.equal((await inside()).length, 1);
  await as(PRIYA, "update meetings set gallery_ok = false where id = $1", [entry]);
  assert.equal((await inside()).length, 0);
  await denied(as(HANA, pick, [miso, entry]));
  await as(PRIYA, "update meetings set gallery_ok = true where id = $1", [entry]);
  await picked();
  await as(PRIYA, "delete from meetings where id = $1", [entry]);
  assert.equal((await inside()).length, 0);
});

test("a block takes photos out of galleries, and hides them from the people in it", async () => {
  const { entry, inside } = await galleryOfMiso();
  await as(HANA, upload, [miso, file(HANA, 1)]);
  await as(HANA, pick, [miso, entry]);
  // Jo and Hana have blocked each other, so Jo sees nothing of Miso.
  assert.equal((await inside(JO)).length, 0);
  // Someone who blocks Priya sees the gallery without Priya's photo.
  const SAM = "00000000-0000-0000-0000-000000000004";
  await db.query("insert into auth.users values ($1, $2)", [SAM, JSON.stringify({ username: "sam_s" })]);
  await as(SAM, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [SAM, PRIYA]);
  assert.deepEqual(await inside(SAM), [file(HANA, 1)]);
  assert.equal((await inside()).length, 2);
  await as(PRIYA, "insert into blocks (blocker_id, blocked_id) values ($1, $2)", [PRIYA, HANA]);
  assert.deepEqual(await inside(), [file(HANA, 1)]);
  await db.query("delete from blocks where blocker_id = $1", [PRIYA]);
  await db.query("delete from auth.users where id = $1", [SAM]);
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
  const [{ id: talk }] = (await db.query<{ id: string }>("insert into meetings (user_id, animal_id, met_on, rating, review) select $1, id, current_date, 3, 'Hi' from animals where slug = 'many2' returning id", [PRIYA])).rows;
  const comments = "insert into comments (meeting_id, user_id, body) select $1, $2, 'x' from generate_series(1, $3::int)";
  await as(HANA, comments, [talk, HANA, 100]);
  await assert.rejects(as(HANA, comments, [talk, HANA, 1]), /limit for today/);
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
