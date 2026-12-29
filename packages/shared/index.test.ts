import assert from "node:assert/strict";
import { test } from "node:test";
import { cropBox, entryDate, histogram, isReservedUsername, isValidRating, italics, parseAnimal, parseComment, parseMeeting, parseProfile, parseReport, parseSignUp, parseTags, roundToHalf, safePath, shorten, slugify, timeAgo } from "./index.ts";

const now = new Date("2026-12-28T12:00:00Z");

test("ratings go from half a star to five, in halves", () => {
  for (const ok of [0.5, 3.5, 5]) assert.ok(isValidRating(ok));
  for (const bad of [0, 5.5, 3.3, -1, NaN, Infinity]) assert.ok(!isValidRating(bad));
});

test("histogram and rounding", () => {
  assert.deepEqual(histogram([0.5, 5, 5, 3]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 2]);
  assert.equal(roundToHalf(4.29), 4.5);
});

test("slugs survive accents and symbols", () => {
  assert.equal(slugify("  Señor Whiskers! "), "senor-whiskers");
  assert.equal(slugify("猫"), "animal");
  assert.ok(slugify("㎯".repeat(40)).length <= 40, "stays short even when letters expand");
});

test("a pet needs a name, and nothing too long", () => {
  assert.deepEqual(parseAnimal({ name: " Miso " }), { ok: true, value: { name: "Miso", looks: "", about: "" } });
  const bad = parseAnimal({ name: " ", looks: "x".repeat(81), about: "x".repeat(401) });
  assert.ok(!bad.ok && bad.errors.name && bad.errors.looks && bad.errors.about);
});

test("meetings need a valid rating, and are dated today on the person's own clock", () => {
  assert.ok(parseMeeting({ rating: "4.5" }).ok);
  assert.ok(!parseMeeting({ rating: "0" }).ok);
  for (const near of ["2026-12-27", "2026-12-28", "2026-12-29"]) assert.equal(entryDate(near, now), near);
  for (const far of ["2026-12-26", "2027-01-05", "yesterday", "", undefined]) assert.equal(entryDate(far, now), "2026-12-28");
});

test("reviews are 3000 characters at most, and long ones are shortened", () => {
  assert.ok(parseMeeting({ rating: "4", review: "a".repeat(3000) }).ok);
  assert.ok(!parseMeeting({ rating: "4", review: "a".repeat(3001) }).ok);
  const lines = parseMeeting({ rating: "4", review: "a".repeat(1499) + "\r\n\r\n" + "b".repeat(1499) });
  assert.ok(lines.ok && lines.value.review === "a".repeat(1499) + "\n\n" + "b".repeat(1499));
  for (const whole of ["", "Good cat.", "a".repeat(500), "a".repeat(500) + " \n"]) assert.equal(shorten(whole), null);
  assert.equal(shorten("a".repeat(501)), "a".repeat(500));
  // Whole words only: "word " is 5 characters, so 500 ends exactly after the 100th.
  assert.equal(shorten("word ".repeat(120)), "word ".repeat(100).trimEnd());
  assert.equal(shorten("extraordinary ".repeat(50)), "extraordinary ".repeat(35).trimEnd());
  assert.equal(shorten("abcd ".repeat(99) + "abcde fgh"), "abcd ".repeat(99) + "abcde");
  // An emoji is never cut in half.
  assert.equal(shorten("🐈".repeat(600)), "🐈".repeat(500));
});

test("comments need words, up to 1000 characters", () => {
  assert.deepEqual(parseComment({ comment: "  Same.\r\nEvery time. " }), { ok: true, value: { comment: "Same.\nEvery time." } });
  for (const comment of [undefined, "", " \n ", "a".repeat(1001)]) assert.ok(!parseComment({ comment }).ok);
  assert.ok(parseComment({ comment: "a".repeat(1000) }).ok);
});

test("text within asterisks is in italics", () => {
  const show = (review: string) => italics(review).map((p) => (p.italic ? `<${p.text}>` : p.text)).join("");
  assert.equal(show("He is *so* rude, *and he knows it*."), "He is <so> rude, <and he knows it>.");
  assert.equal(show("*All of it*"), "<All of it>");
  assert.equal(show("(*really*) \"*really*\"\n*twice* *over*"), "(<really>) \"<really>\"\n<twice> <over>");
  assert.equal(show("**loud** ***louder***"), "<loud> <louder>");
  assert.equal(show("猫*很*好"), "猫<很>好");
  for (const plain of ["", "No stars", "2 * 3 * 4", "2*3*4", "One * alone", "*not closed", "* a list\n* of things", "****", "*over\ntwo lines*"]) assert.equal(show(plain), plain);
  // Slow patterns could freeze the page.
  const start = performance.now();
  for (const text of ["*a ".repeat(1000), "*".repeat(3000), "*" + "a ".repeat(1500)]) italics(text);
  assert.ok(performance.now() - start < 200);
});

test("tags are split at commas and tidied", () => {
  assert.deepEqual(parseTags(" #Lap cat, lap   cat,,Très Doux , ##loud,"), ["lap cat", "très doux", "loud"]);
  assert.deepEqual([undefined, "", " , #, "].map(parseTags), [[], [], []]);
  const tagged = (tags: string) => parseMeeting({ rating: "4", tags });
  const ten = Array.from({ length: 10 }, (_, n) => `t${n}`).join();
  assert.ok(tagged(ten).ok && tagged("a".repeat(30)).ok);
  assert.ok(!tagged(ten + ",more").ok && !tagged("a".repeat(31)).ok);
});

test("sign-up needs a tidy username, an email and a decent password", () => {
  const good = parseSignUp({ username: " Jo_R ", email: "jo@example.com", password: "long enough" });
  assert.ok(good.ok && good.value.username === "jo_r");
  const bad = parseSignUp({ username: "a b", email: "jo", password: "short" });
  assert.ok(!bad.ok && bad.errors.username && bad.errors.email && bad.errors.password);
  assert.ok(!parseSignUp({ username: "jo_r", email: "jo@example.com", password: "é".repeat(40) }).ok);
});

test("nobody can take a name that looks official", () => {
  for (const bad of ["admin", "_support_", "catboxd", "catboxd_help"]) {
    assert.ok(isReservedUsername(bad));
    assert.ok(!parseSignUp({ username: bad, email: "jo@example.com", password: "long enough" }).ok);
    assert.ok(!parseProfile({ name: "Jo", username: bad }).ok);
  }
  for (const ok of ["jo_r", "adminton", "helper", "cat_box"]) assert.ok(!isReservedUsername(ok));
});

test("logging in never sends anyone to another site", () => {
  assert.equal(safePath("/animals/miso?rating=4"), "/animals/miso?rating=4");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "/\t/evil.example", "", null]) assert.equal(safePath(bad), "/");
});

test("a profile needs a name and a tidy username, and the bio is short", () => {
  const good = parseProfile({ name: " Jo ", username: "Jo_R", bio: "Cats.\n\nAlso dogs." });
  assert.deepEqual(good, { ok: true, value: { name: "Jo", username: "jo_r", bio: "Cats. Also dogs." } });
  const bad = parseProfile({ name: " ", username: "a-b", bio: "x".repeat(161) });
  assert.ok(!bad.ok && bad.errors.name && bad.errors.username && bad.errors.bio);
});

test("a report needs a reason, and details when the reason is something else", () => {
  assert.ok(parseReport({ reason: "Spam" }).ok);
  assert.ok(parseReport({ reason: "Something else", details: "It is a horse" }).ok);
  for (const bad of [{}, { reason: "Made up" }, { reason: "Something else", details: " " }, { reason: "Spam", details: "x".repeat(901) }]) assert.ok(!parseReport(bad).ok);
});

test("a photo always fills its frame, whatever its shape or position", () => {
  const middle = { x: 0.5, y: 0.5, zoom: 1 };
  assert.deepEqual(cropBox(2, 1, middle), { left: 0.25, top: 0, width: 0.5, height: 1 });
  assert.deepEqual(cropBox(0.5, 1, middle), { left: 0, top: 0.25, width: 1, height: 0.5 });
  assert.deepEqual(cropBox(1, 1, { x: 0, y: 1, zoom: 2 }), { left: 0, top: 0.5, width: 0.5, height: 0.5 });
  for (const photo of [0.3, 2 / 3, 1.5, 4]) for (const x of [-1, 0.2, 2]) for (const zoom of [1, 2.7]) {
    const box = cropBox(photo, 2 / 3, { x, y: x, zoom });
    assert.ok(box.left >= 0 && box.top >= 0 && box.left + box.width <= 1 + 1e-9 && box.top + box.height <= 1 + 1e-9);
    assert.ok(Math.abs((box.width * photo) / box.height - 2 / 3) < 1e-9, "keeps the frame's shape");
  }
});

test("times say how long ago, whatever day it is where you are", () => {
  const ago = (minutes: number) => timeAgo(new Date(now.getTime() - minutes * 60_000).toISOString(), now);
  assert.deepEqual([-1, 0.5, 1, 59, 60, 1439, 1440, 10079, 10080].map(ago), ["Just now", "Just now", "1m ago", "59m ago", "1h ago", "23h ago", "1d ago", "6d ago", null]);
  // 8pm on the 28th in California is already the 29th in UTC. It is still not yesterday.
  assert.equal(timeAgo("2026-12-29T04:11:47.815296+00:00", new Date("2026-12-29T04:13:00Z")), "1m ago");
});
