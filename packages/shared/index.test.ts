import assert from "node:assert/strict";
import { test } from "node:test";
import { averageRating, histogram, isValidRating, latestPerPerson, parseAnimal, parseMeeting, roundToHalf, slugify } from "./index.ts";

const now = new Date("2026-12-28T12:00:00Z");

test("ratings go from half a paw to five, in halves", () => {
  for (const ok of [0.5, 3.5, 5]) assert.ok(isValidRating(ok));
  for (const bad of [0, 5.5, 3.3, -1, NaN, Infinity]) assert.ok(!isValidRating(bad));
});

test("only a person's latest rating counts towards the average", () => {
  const meetings = [
    { userId: "a", metOn: "2026-12-01", createdAt: 9, rating: 1 },
    { userId: "a", metOn: "2026-12-20", createdAt: 1, rating: 5 },
    { userId: "b", metOn: "2026-12-05", createdAt: 1, rating: 2 },
    { userId: "b", metOn: "2026-12-05", createdAt: 2, rating: 4 },
  ];
  const ratings = latestPerPerson(meetings).map((m) => m.rating);
  assert.deepEqual(ratings.sort(), [4, 5]);
  assert.equal(averageRating(ratings), 4.5);
  assert.equal(averageRating([]), null);
});

test("histogram and rounding", () => {
  assert.deepEqual(histogram([0.5, 5, 5, 3]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 2]);
  assert.equal(roundToHalf(4.29), 4.5);
});

test("slugs survive accents and symbols", () => {
  assert.equal(slugify("  Señor Whiskers! "), "senor-whiskers");
  assert.equal(slugify("猫"), "animal");
});

test("a pet's area is dropped and a local's area cannot be an address", () => {
  const base = { species: "cat", name: "Miso", area: "12 Elm Street" };
  const pet = parseAnimal({ ...base, home: "pet" });
  assert.ok(pet.ok && pet.value.area === "");
  const local = parseAnimal({ ...base, home: "local" });
  assert.ok(!local.ok && local.errors.area);
  assert.ok(!parseAnimal({ home: "pet", species: "ferret", name: " " }).ok);
});

test("meetings need a real, past date and known traits", () => {
  const good = parseMeeting({ rating: "4.5", metOn: "2026-12-28" }, ["Loud", "Evil"], now);
  assert.ok(good.ok);
  assert.deepEqual(good.value.traits, ["Loud"]);
  for (const metOn of ["2026-02-30", "2027-01-05", "", "yesterday"]) {
    assert.ok(!parseMeeting({ rating: "4", metOn }, [], now).ok, metOn);
  }
  assert.ok(!parseMeeting({ rating: "0", metOn: "2026-12-01" }, [], now).ok);
});
