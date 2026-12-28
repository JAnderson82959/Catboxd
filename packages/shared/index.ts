// Rules used by the website now and the Android app later.
// Keep this file free of browser, Node and React code.

export type Species = "cat" | "dog";

export const TRAITS = [
  "Lap cat",
  "Headbutts",
  "Slow blinks",
  "Aloof",
  "Loud",
  "Food thief",
  "Zoomies",
  "Good listener",
] as const;
export type Trait = (typeof TRAITS)[number];

export const MAX_RATING = 5;
export const LIMITS = { name: 40, looks: 80, area: 60, about: 400, review: 2000 } as const;

export interface Rated {
  userId: string;
  metOn: string; // YYYY-MM-DD
  createdAt: number;
  rating: number;
}

export function isValidRating(value: number): boolean {
  return Number.isFinite(value) && value >= 0.5 && value <= MAX_RATING && Number.isInteger(value * 2);
}

/** People can meet an animal many times. Only their latest rating counts. */
export function latestPerPerson<T extends Rated>(meetings: readonly T[]): T[] {
  const latest = new Map<string, T>();
  for (const m of meetings) {
    const seen = latest.get(m.userId);
    if (!seen || m.metOn > seen.metOn || (m.metOn === seen.metOn && m.createdAt > seen.createdAt)) {
      latest.set(m.userId, m);
    }
  }
  return [...latest.values()];
}

export function averageRating(ratings: readonly number[]): number | null {
  if (ratings.length === 0) return null;
  return ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
}

/** Ten buckets: half a paw up to five paws. */
export function histogram(ratings: readonly number[]): number[] {
  const buckets = new Array<number>(10).fill(0);
  for (const r of ratings) if (isValidRating(r)) buckets[r * 2 - 1] += 1;
  return buckets;
}

export function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

const VERDICTS = [
  "Tap a paw to rate",
  "We did not get along",
  "Polite distance",
  "A decent animal",
  "Excellent company",
  "Perfect. No notes.",
];
export function verdict(rating: number): string {
  return VERDICTS[rating === 0 ? 0 : Math.max(1, Math.floor(rating))];
}

export function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "animal";
}

export type Errors<K extends string> = Partial<Record<K, string>>;
export type Result<T, K extends string> = { ok: true; value: T } | { ok: false; errors: Errors<K> };

export interface AnimalInput {
  home: "pet" | "local";
  species: Species;
  name: string;
  looks: string;
  area: string;
  about: string;
}
type Raw = Record<string, string | undefined>;
const clean = (v: string | undefined) => (v ?? "").trim();
const tooLong = (max: number) => `Keep this to ${max} characters or fewer.`;

export function parseAnimal(raw: Raw): Result<AnimalInput, keyof AnimalInput> {
  const errors: Errors<keyof AnimalInput> = {};
  const { home, species } = raw;
  const name = clean(raw.name);
  const looks = clean(raw.looks);
  const about = clean(raw.about);
  // A pet's area would hint at the owner's address, so it is never kept.
  const area = home === "local" ? clean(raw.area) : "";
  if (home !== "pet" && home !== "local") errors.home = "Choose who they live with.";
  if (species !== "cat" && species !== "dog") errors.species = "Choose cat or dog.";
  if (!name) errors.name = "Enter a name.";
  else if (name.length > LIMITS.name) errors.name = tooLong(LIMITS.name);
  if (looks.length > LIMITS.looks) errors.looks = tooLong(LIMITS.looks);
  if (area.length > LIMITS.area) errors.area = tooLong(LIMITS.area);
  else if (/\d/.test(area)) errors.area = "Name a neighbourhood, not an address.";
  if (about.length > LIMITS.about) errors.about = tooLong(LIMITS.about);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { home, species, name, looks, area, about } as AnimalInput };
}

export interface MeetingInput {
  rating: number;
  metOn: string;
  review: string;
  traits: Trait[];
}
export function parseMeeting(
  raw: Raw,
  rawTraits: readonly string[],
  now: Date = new Date(),
): Result<MeetingInput, keyof MeetingInput> {
  const errors: Errors<keyof MeetingInput> = {};
  const rating = Number(raw.rating);
  const metOn = clean(raw.metOn);
  const review = clean(raw.review);
  const traits = TRAITS.filter((t) => rawTraits.includes(t));
  if (!isValidRating(rating)) errors.rating = "Choose a rating from half a paw to five paws.";
  // The server may be a day behind the person's clock, so allow one day ahead.
  const latest = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  const parsed = new Date(`${metOn}T00:00:00Z`);
  const real =
    /^\d{4}-\d{2}-\d{2}$/.test(metOn) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === metOn;
  if (!real) errors.metOn = "Enter the date you met.";
  else if (metOn > latest) errors.metOn = "That date is in the future.";
  if (review.length > LIMITS.review) errors.review = tooLong(LIMITS.review);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { rating, metOn, review, traits } };
}
