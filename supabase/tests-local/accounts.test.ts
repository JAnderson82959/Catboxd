// Signs up real accounts on the Supabase running on this computer and checks
// what each may do through the same doors a browser or phone would use.
// Needs "npm run db:start". Removes everything it makes.
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { after, before, test } from "node:test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const status = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }));
const url: string = status.API_URL;
assert.ok(["127.0.0.1", "localhost"].includes(new URL(url).hostname), "only ever runs against this computer");
// "pkce" is what the website uses, and it changes the links in emails.
const connect = (key: string) => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, flowType: "pkce" } });
const admin = connect(status.SECRET_KEY);
const visitor = connect(status.PUBLISHABLE_KEY);
/** Today in UTC, or some days either side. */
const day = (n = 0) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const run = Date.now().toString(36);
const JPEG = Buffer.from("ffd8ffe000104a46494600010100000100010000ffd9", "hex");

/** The token in the newest link of this type emailed to exactly this address. */
async function emailed(to: string, type: string): Promise<string> {
  const mail = status.MAILPIT_URL ?? status.INBUCKET_URL;
  for (let tries = 0; tries < 20; tries++) {
    const { messages } = await (await fetch(`${mail}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    for (const m of messages) {
      if (m.To[0].Address !== to) continue;
      const { HTML } = await (await fetch(`${mail}/api/v1/message/${m.ID}`)).json();
      const [, found, token] = /localhost:3000\/confirm\?type=(\w+)&(?:amp;)?token_hash=([\w-]+)/.exec(HTML) ?? [];
      if (found === type) return token;
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no ${type} email to ${to}`);
}
// Off on this computer, so signing up needs no email. The hosted site turns it
// on, so these tests work either way: see enable_confirmations in config.jsonc.
const { mailer_autoconfirm: autoconfirm } = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: status.PUBLISHABLE_KEY } })).json();

const people: { id: string; client: SupabaseClient; email: string; password: string }[] = [];
const animals: string[] = [];
async function join(name: string) {
  const client = connect(status.PUBLISHABLE_KEY);
  const username = `${name}_${run}`;
  const [email, password] = [`${username}@catboxd.test`, `pw-${crypto.randomUUID()}`];
  const { data, error } = await client.auth.signUp({ email, password, options: { data: { username } } });
  assert.ifError(error);
  if (!autoconfirm) {
    assert.equal(data.session, null);
    assert.ifError((await client.auth.verifyOtp({ type: "email", token_hash: await emailed(email, "email") })).error);
    // A session from an emailed link may skip the current password, so start a normal one.
    assert.ifError((await client.auth.signInWithPassword({ email, password })).error);
  }
  people.push({ id: data.user!.id, client, email, password });
  return people.at(-1)!;
}
async function add(who: { id: string; client: SupabaseClient }, name: string) {
  const row = { slug: `${name}-${run}`, name, owner_id: who.id };
  const { data, error } = await who.client.from("animals").insert(row).select("id").single();
  assert.ifError(error);
  animals.push(data!.id);
  return data!.id as string;
}
let ann: (typeof people)[0], ben: (typeof people)[0], cat: (typeof people)[0];
let pet: string;

before(async () => {
  [ann, ben, cat] = [await join("ann"), await join("ben"), await join("cat")];
  pet = await add(ann, "tpet");
});
after(async () => {
  for (const id of animals) await admin.from("animals").delete().eq("id", id);
  for (const p of people) {
    const { data } = await admin.storage.from("photos").list(p.id);
    if (data?.length) await admin.storage.from("photos").remove(data.map((f) => `${p.id}/${f.name}`));
    await admin.auth.admin.deleteUser(p.id);
  }
});

test("signing up makes a profile, and usernames are unique", async () => {
  const { data } = await visitor.from("profiles").select("username").eq("id", ann.id).single();
  assert.equal(data!.username, `ann_${run}`);
  const again = await connect(status.PUBLISHABLE_KEY).auth.signUp({ email: `x${run}@catboxd.test`, password: "long enough pw", options: { data: { username: `ann_${run}` } } });
  assert.ok(again.error);
});

test("visitors can look but not touch", async () => {
  assert.equal((await visitor.from("animal_cards").select("id").eq("id", pet)).data!.length, 1);
  assert.ok((await visitor.from("meetings").insert({ user_id: ann.id, animal_id: pet, met_on: day(), rating: 1 })).error);
  assert.ok((await visitor.from("reports").select("*")).error);
});

test("nobody can write as someone else or change their things", async () => {
  assert.ok((await ben.client.from("meetings").insert({ user_id: ann.id, animal_id: pet, met_on: day(), rating: 1 })).error);
  await ben.client.from("animals").update({ name: "Hacked" }).eq("id", pet);
  await ben.client.from("animals").delete().eq("id", pet);
  await ben.client.from("profiles").update({ bio: "Hacked" }).eq("id", ann.id);
  assert.equal((await visitor.from("animals").select("name").eq("id", pet).single()).data!.name, "tpet");
  assert.equal((await visitor.from("profiles").select("bio").eq("id", ann.id).single()).data!.bio, "");
  assert.ok((await ben.client.from("animals").update({ owner_id: ben.id }).eq("id", pet)).error);
});

test("only each person's latest rating counts, owners included", async () => {
  const log = (p: typeof ann, met_on: string, rating: number) => p.client.from("meetings").insert({ user_id: p.id, animal_id: pet, met_on, rating });
  for (const r of [await log(ben, day(), 1), await log(ben, day(1), 5), await log(ben, day(-1), 2), await log(ann, day(), 4)]) assert.ifError(r.error);
  const { data } = await visitor.from("animal_cards").select("ratings, average").eq("id", pet).single();
  assert.deepEqual(data, { ratings: 2, average: 4.5 });
});

test("photos go in your own folder, and only as photos", async () => {
  const put = (p: typeof ann, path: string, type = "image/jpeg") => p.client.storage.from("photos").upload(path, JPEG, { contentType: type });
  const path = `${ben.id}/${crypto.randomUUID()}.jpg`;
  assert.ifError((await put(ben, path)).error);
  assert.equal((await fetch(visitor.storage.from("photos").getPublicUrl(path).data.publicUrl)).status, 200);
  assert.ok((await put(ben, `${ann.id}/${crypto.randomUUID()}.jpg`)).error);
  assert.ok((await put(ben, `${ben.id}/page.html`, "text/html")).error);
  assert.ok((await visitor.storage.from("photos").upload(`${ben.id}/v.jpg`, JPEG, { contentType: "image/jpeg" })).error);
  await ann.client.storage.from("photos").remove([path]);
  assert.equal((await admin.storage.from("photos").list(ben.id)).data!.length, 1);
  assert.ifError((await ben.client.storage.from("photos").remove([path])).error);
  assert.equal((await admin.storage.from("photos").list(ben.id)).data!.length, 0);
});

test("nobody can add too much, even all at once", async () => {
  const hal = await join("hal");
  const log = () => hal.client.from("meetings").insert({ user_id: hal.id, animal_id: pet, met_on: day(), rating: 1 });
  const results = await Promise.all(Array.from({ length: 12 }, log));
  assert.equal(results.filter((r) => !r.error).length, 5);
  assert.deepEqual([...new Set(results.flatMap((r) => r.error?.code ?? []))], ["PT429"]);
  assert.equal((await hal.client.rpc("can_upload_photo")).data, true);
  assert.ifError((await admin.auth.admin.deleteUser(hal.id)).error);
});

test("blocking hides people from each other", async () => {
  assert.ifError((await ann.client.from("blocks").insert({ blocker_id: ann.id, blocked_id: cat.id })).error);
  assert.equal((await cat.client.from("animal_cards").select("id").eq("id", pet)).data!.length, 0);
  assert.equal((await cat.client.from("profiles").select("id").eq("id", ann.id)).data!.length, 0);
  assert.ok((await cat.client.from("follows").insert({ follower_id: cat.id, followed_id: ann.id })).error);
  assert.equal((await cat.client.from("blocks").select("*")).data!.length, 0);
  assert.deepEqual((await ann.client.rpc("my_blocks")).data!.map((p: { id: string }) => p.id), [cat.id]);
  assert.ok((await visitor.rpc("my_blocks")).error);
  for (const who of [visitor, ann.client]) assert.ok((await who.from("report_queue").select("*")).error);
  assert.ifError((await ann.client.from("blocks").delete().eq("blocked_id", cat.id)).error);
  assert.equal((await cat.client.from("animal_cards").select("id").eq("id", pet)).data!.length, 1);
});

test("the owner is told about new ratings, and nobody else is", async () => {
  const theirs = await add(cat, "tbell");
  assert.ifError((await ben.client.from("meetings").insert({ user_id: ben.id, animal_id: theirs, met_on: day(), rating: 3 })).error);
  const list = (p: typeof ann) => p.client.from("notifications").select("is_new, created_at, person:profiles!meetings_user_id_fkey!inner(id), animal:animals!inner(id)").eq("animal_id", theirs);
  const [found] = (await list(cat)).data! as unknown as { is_new: boolean; created_at: string; person: { id: string }; animal: { id: string } }[];
  assert.deepEqual([found.is_new, found.person.id, found.animal.id], [true, ben.id, theirs]);
  assert.equal((await list(ben)).data!.length, 0);
  assert.ok((await visitor.from("notifications").select("id")).error);
  assert.ok((await visitor.from("notification_settings").select("user_id")).error);
  assert.ok((await cat.client.from("notification_settings").select("token")).error);
  assert.ok((await cat.client.from("pet_emails").select("id")).error);
  for (const who of [visitor, cat.client]) assert.ok((await who.rpc("send_pet_emails")).error);
  // The exact time from the database, so the newest one shown counts as seen.
  assert.ifError((await cat.client.rpc("mark_notifications_seen", { until: found.created_at })).error);
  assert.equal((await list(cat)).data![0].is_new, false);
  assert.ifError((await cat.client.rpc("set_pet_emails", { enabled: true })).error);
  assert.equal((await visitor.rpc("turn_off_pet_emails", { link: crypto.randomUUID() })).data, false);
  assert.ok((await cat.client.from("notification_settings").select("email_since").single()).data!.email_since);
});

test("a profile picture shows next to someone's name, and is only theirs to change", async () => {
  const photo_path = `${ben.id}/${crypto.randomUUID()}.jpg`;
  const set = (p: typeof ann, path: string) => p.client.from("profiles").update({ photo_path: path }).eq("id", ben.id).select("id");
  assert.equal((await set(ben, photo_path)).data!.length, 1);
  assert.equal((await set(ann, `${ann.id}/${crypto.randomUUID()}.jpg`)).data!.length, 0);
  assert.ok((await set(ben, `${ann.id}/${crypto.randomUUID()}.jpg`)).error);
  assert.equal((await visitor.from("profiles").select("photo_path").eq("id", ben.id).single()).data!.photo_path, photo_path);
  assert.ifError((await ben.client.from("profiles").update({ photo_path: null }).eq("id", ben.id)).error);
});

test("a gallery takes the owner's photos and picked ones, and never too many at once", async () => {
  const theirs = await add(ann, "tgallery");
  const photo = (p: typeof ann) => `${p.id}/${crypto.randomUUID()}.jpg`;
  const upload = (p: typeof ann, photo_path: string) => p.client.from("gallery_photos").insert({ animal_id: theirs, photo_path });
  const { data: entry, error } = await ben.client.from("meetings").insert({ user_id: ben.id, animal_id: theirs, met_on: day(), rating: 3, photo_path: photo(ben) }).select("id").single();
  assert.ifError(error);
  assert.ifError((await ann.client.from("gallery_photos").insert({ animal_id: theirs, meeting_id: entry!.id })).error);
  assert.ok((await upload(ben, photo(ben))).error);
  const results = await Promise.all(Array.from({ length: 12 }, () => upload(ann, photo(ann))));
  assert.equal(results.filter((r) => !r.error).length, 5);
  assert.deepEqual([...new Set(results.flatMap((r) => r.error?.code ?? []))], ["PT429"]);
  const { data } = await visitor.from("gallery_photos").select("photo_path, meeting:meetings(id, person:profiles!meetings_user_id_fkey!inner(id))").eq("animal_id", theirs).order("position");
  assert.equal(data!.length, 6);
  assert.deepEqual(data![0], { photo_path: null, meeting: { id: entry!.id, person: { id: ben.id } } });
  assert.ifError((await ben.client.from("meetings").update({ gallery_ok: false }).eq("id", entry!.id)).error);
  assert.equal((await visitor.from("gallery_photos").select("id").eq("animal_id", theirs)).data!.length, 5);
});

test("followers and tags can be read the way the website reads them", async () => {
  assert.ifError((await ben.client.from("follows").insert({ follower_id: ben.id, followed_id: cat.id })).error);
  const news = await cat.client.from("new_followers").select("is_new, person:profiles!follows_follower_id_fkey!inner(id)");
  assert.ifError(news.error);
  assert.deepEqual(news.data, [{ is_new: true, person: { id: ben.id } }]);
  assert.equal((await ann.client.from("follows").select("follower_id").eq("followed_id", cat.id)).data!.length, 0);
  assert.ok((await visitor.from("follows").select("follower_id")).error);
  assert.equal((await visitor.rpc("follower_count", { person: cat.id })).data, 1);
  assert.equal((await visitor.rpc("following_count", { person: cat.id })).data, 0);
  const tag = `it's {"odd"} \\ ${run}`;
  assert.ifError((await ben.client.from("meetings").insert({ user_id: ben.id, animal_id: pet, met_on: day(), rating: 3, tags: [tag] })).error);
  const found = await visitor.from("meetings").select("animal_id").contains("tags", `{${JSON.stringify(tag)}}`);
  assert.deepEqual(found.data, [{ animal_id: pet }]);
});

test("comments can be read the way the website reads them", async () => {
  const written = await ann.client.from("meetings").insert({ user_id: ann.id, animal_id: pet, met_on: day(), rating: 4, review: "Good" }).select("id").single();
  assert.ifError(written.error);
  const id = written.data!.id;
  assert.ifError((await cat.client.from("comments").insert({ meeting_id: id, user_id: cat.id, body: "Agreed" })).error);
  const counted = await visitor.from("meetings").select("comments(count), person:profiles!meetings_user_id_fkey!inner(id), animal:animals!inner(id)").eq("id", id);
  assert.ifError(counted.error);
  assert.deepEqual(counted.data![0].comments, [{ count: 1 }]);
  const list = await visitor.from("comments").select("body, person:profiles!comments_user_id_fkey!inner(id)").eq("meeting_id", id);
  assert.deepEqual(list.data, [{ body: "Agreed", person: { id: cat.id } }]);
  const news = await ann.client.from("new_comments").select("on_yours, person:profiles!comments_user_id_fkey!inner(id), review:meetings!comments_meeting_id_fkey!inner(writer:profiles!meetings_user_id_fkey!inner(id), animal:animals!inner(id))");
  assert.ifError(news.error);
  assert.deepEqual(news.data, [{ on_yours: true, person: { id: cat.id }, review: { writer: { id: ann.id }, animal: { id: pet } } }]);
});

test("changing a password needs the current one, unless a reset link was used", async () => {
  const dee = await join("dee");
  const next = `new-${crypto.randomUUID()}`;
  assert.ok((await dee.client.auth.updateUser({ password: next })).error);
  assert.match((await dee.client.auth.updateUser({ password: next, current_password: "not this one" })).error!.code!, /^current_password/);
  assert.ifError((await dee.client.auth.updateUser({ password: next, current_password: dee.password })).error);

  const phone = connect(status.PUBLISHABLE_KEY);
  assert.ifError((await phone.auth.resetPasswordForEmail(dee.email)).error);
  const token_hash = await emailed(dee.email, "recovery");
  assert.ifError((await phone.auth.verifyOtp({ type: "recovery", token_hash })).error);
  assert.ifError((await phone.auth.updateUser({ password: dee.password })).error);
  assert.ifError((await connect(status.PUBLISHABLE_KEY).auth.signInWithPassword({ email: dee.email, password: dee.password })).error);
  assert.ok((await phone.auth.verifyOtp({ type: "recovery", token_hash })).error, "a link works once");
  assert.ok((await dee.client.auth.refreshSession()).error, "other devices are logged out");
});

test("a new email needs a link opened from both addresses", async () => {
  const eve = await join("eve");
  const email = `new_${eve.email}`;
  assert.ifError((await eve.client.auth.updateUser({ email })).error);
  const current = async () => (await admin.auth.admin.getUserById(eve.id)).data.user!.email;
  const open = async (to: string) => assert.ifError((await eve.client.auth.verifyOtp({ type: "email_change", token_hash: await emailed(to, "email_change") })).error);
  assert.equal(await current(), eve.email);
  await open(email);
  // With confirmations off, Supabase accepts the new address's link alone.
  if (!autoconfirm) {
    assert.equal(await current(), eve.email);
    await open(eve.email);
  }
  assert.equal(await current(), email);
});

test("deleting an account removes the login and everything of theirs", async () => {
  const fay = await join("fay");
  const theirs = await add(fay, "tgone");
  assert.ok((await visitor.rpc("delete_account")).error);
  // A session from an emailed link did not begin with the password.
  const linked = connect(status.PUBLISHABLE_KEY);
  assert.ifError((await linked.auth.resetPasswordForEmail(fay.email)).error);
  assert.ifError((await linked.auth.verifyOtp({ type: "recovery", token_hash: await emailed(fay.email, "recovery") })).error);
  assert.ok((await linked.rpc("delete_account")).error);
  assert.ifError((await fay.client.rpc("delete_account")).error);
  assert.ok((await connect(status.PUBLISHABLE_KEY).auth.signInWithPassword({ email: fay.email, password: fay.password })).error);
  assert.equal((await visitor.from("profiles").select("id").eq("id", fay.id)).data!.length, 0);
  assert.equal((await visitor.from("animals").select("id").eq("id", theirs)).data!.length, 0);
});

test("an unconfirmed account cannot log in until a link is used, and can ask for a new one", async () => {
  const username = `gil_${run}`;
  const [email, password] = [`${username}@catboxd.test`, `pw-${crypto.randomUUID()}`];
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: false, user_metadata: { username } });
  assert.ifError(error);
  const client = connect(status.PUBLISHABLE_KEY);
  people.push({ id: data.user!.id, client, email, password });
  assert.equal((await client.auth.signInWithPassword({ email, password })).error?.code, "email_not_confirmed");
  // Only someone with the password learns that the account is waiting.
  assert.equal((await client.auth.signInWithPassword({ email, password: "wrong-password" })).error?.code, "invalid_credentials");
  assert.ifError((await client.auth.resend({ type: "signup", email })).error);
  assert.ifError((await client.auth.verifyOtp({ type: "email", token_hash: await emailed(email, "email") })).error);
  assert.ifError((await client.auth.signInWithPassword({ email, password })).error);
});
