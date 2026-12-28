// Rules used by the website now and the Android app later.
// Keep this file free of browser, Node and React code.

export const MAX_RATING = 5;
export const MAX_FAVORITES = 3;
export const LIMITS = { name: 40, looks: 80, about: 400, review: 2000, displayName: 40, username: 24, bio: 160, password: 72 } as const;

export function isValidRating(value: number): boolean {
  return Number.isFinite(value) && value >= 0.5 && value <= MAX_RATING && Number.isInteger(value * 2);
}

/** Ten buckets: half a star up to five stars. */
export function histogram(ratings: readonly number[]): number[] {
  const buckets = new Array<number>(10).fill(0);
  for (const r of ratings) if (isValidRating(r)) buckets[r * 2 - 1] += 1;
  return buckets;
}

export function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2;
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
  name: string;
  looks: string;
  about: string;
}
type Raw = Record<string, string | undefined>;
const clean = (v: string | undefined) => (v ?? "").trim();
const tooLong = (max: number) => `Keep this to ${max} characters or fewer.`;

export function parseAnimal(raw: Raw): Result<AnimalInput, keyof AnimalInput> {
  const errors: Errors<keyof AnimalInput> = {};
  const name = clean(raw.name);
  const looks = clean(raw.looks);
  const about = clean(raw.about);
  if (!name) errors.name = "Enter a name.";
  else if (name.length > LIMITS.name) errors.name = tooLong(LIMITS.name);
  if (looks.length > LIMITS.looks) errors.looks = tooLong(LIMITS.looks);
  if (about.length > LIMITS.about) errors.about = tooLong(LIMITS.about);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, looks, about } };
}

const USERNAME = /^[a-z0-9_]{3,24}$/;
const BAD_USERNAME = "Use 3 to 24 letters, numbers or underscores.";
export const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** What is wrong with a new password, or null if it will do. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters.";
  // Supabase ignores anything past 72 bytes, so refuse it instead.
  if (new TextEncoder().encode(password).length > LIMITS.password) return "Use a shorter password.";
  return null;
}

export interface SignUpInput {
  username: string;
  email: string;
  password: string;
}
export function parseSignUp(raw: Raw): Result<SignUpInput, keyof SignUpInput> {
  const errors: Errors<keyof SignUpInput> = {};
  const username = clean(raw.username).toLowerCase();
  const email = clean(raw.email);
  const password = raw.password ?? "";
  const problem = passwordProblem(password);
  if (!USERNAME.test(username)) errors.username = BAD_USERNAME;
  if (!isEmail(email)) errors.email = "Enter your email address.";
  if (problem) errors.password = problem;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { username, email, password } };
}

export interface ProfileInput {
  name: string;
  username: string;
  bio: string;
}
export function parseProfile(raw: Raw): Result<ProfileInput, keyof ProfileInput> {
  const errors: Errors<keyof ProfileInput> = {};
  const name = clean(raw.name);
  const username = clean(raw.username).toLowerCase();
  // A bio is shown as one paragraph.
  const bio = clean(raw.bio).replace(/\s+/g, " ");
  if (!name) errors.name = "Enter a name.";
  else if (name.length > LIMITS.displayName) errors.name = tooLong(LIMITS.displayName);
  if (!USERNAME.test(username)) errors.username = BAD_USERNAME;
  if (bio.length > LIMITS.bio) errors.bio = tooLong(LIMITS.bio);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, username, bio } };
}

/** Where to go after logging in. Anything that could leave the site becomes "/". */
export function safePath(path: unknown): string {
  return typeof path === "string" && /^\/(?![/\\])[^\\\s]*$/.test(path) ? path : "/";
}

export interface MeetingInput {
  rating: number;
  metOn: string;
  review: string;
}
export function parseMeeting(
  raw: Raw,
  now: Date = new Date(),
): Result<MeetingInput, keyof MeetingInput> {
  const errors: Errors<keyof MeetingInput> = {};
  const rating = Number(raw.rating);
  const metOn = clean(raw.metOn);
  const review = clean(raw.review);
  if (!isValidRating(rating)) errors.rating = "Choose a rating from half a star to five stars.";
  // The server may be a day behind the person's clock, so allow one day ahead.
  const latest = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
  const parsed = new Date(`${metOn}T00:00:00Z`);
  const real =
    /^\d{4}-\d{2}-\d{2}$/.test(metOn) &&
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === metOn;
  if (!real) errors.metOn = "Enter a date.";
  else if (metOn > latest) errors.metOn = "That date is in the future.";
  if (review.length > LIMITS.review) errors.review = tooLong(LIMITS.review);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { rating, metOn, review } };
}
