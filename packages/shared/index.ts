// Rules used by the website now and the Android app later.
// Keep this file free of browser, Node and React code.

export const MAX_RATING = 5;
/** The database enforces this too. See 0015_smaller_gallery.sql. */
export const GALLERY_MAX = 6;
export const MAX_FAVORITES = 3;
export const LIMITS = { name: 40, looks: 80, about: 400, review: 3000, comment: 1000, displayName: 40, username: 24, bio: 160, report: 900, password: 72 } as const;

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
    .slice(0, LIMITS.name)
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
export const USERNAME_TAKEN = "That username is taken.";
const RESERVED = ["admin", "administrator", "contact", "help", "mod", "moderator", "official", "privacy", "root", "security", "staff", "support", "system", "team", "terms"];
/** Names that could pass for the people who run the site. The database has the same rule. */
export function isReservedUsername(username: string): boolean {
  const plain = username.replaceAll("_", "");
  return RESERVED.includes(plain) || plain.startsWith("catboxd");
}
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
  else if (isReservedUsername(username)) errors.username = USERNAME_TAKEN;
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
  else if (isReservedUsername(username)) errors.username = USERNAME_TAKEN;
  if (bio.length > LIMITS.bio) errors.bio = tooLong(LIMITS.bio);
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name, username, bio } };
}

export const REPORT_REASONS = ["Hateful or offensive", "Harassment", "Private information", "Spam", "Something else"] as const;
export interface ReportInput {
  reason: string;
  details: string;
}
export function parseReport(raw: Raw): Result<ReportInput, keyof ReportInput> {
  const errors: Errors<keyof ReportInput> = {};
  const reason = REPORT_REASONS.find((r) => r === raw.reason);
  const details = clean(raw.details);
  if (!reason) errors.reason = "Choose what is wrong.";
  else if (reason === "Something else" && !details) errors.details = "Tell us what is wrong.";
  if (details.length > LIMITS.report) errors.details = tooLong(LIMITS.report);
  if (!reason || Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { reason, details } };
}

export function parseComment(raw: Raw): Result<{ comment: string }, "comment"> {
  const comment = clean(raw.comment).replace(/\r\n/g, "\n");
  if (!comment) return { ok: false, errors: { comment: "Write something first." } };
  if (comment.length > LIMITS.comment) return { ok: false, errors: { comment: tooLong(LIMITS.comment) } };
  return { ok: true, value: { comment } };
}

/** Where to go after logging in. Anything that could leave the site becomes "/". */
export function safePath(path: unknown): string {
  return typeof path === "string" && /^\/(?![/\\])[^\\\s]*$/.test(path) ? path : "/";
}

/** The database enforces these too. See 0013_tags_and_followers.sql. */
export const MAX_TAGS = 10;
export const MAX_TAG = 30;
/** Splits what someone typed at the commas. "#Lap cat, lap  cat" is one tag, "lap cat". */
export function parseTags(raw: string | undefined): string[] {
  const tags = (raw ?? "").split(",").map((t) => t.replace(/[\s\p{Cc}]+/gu, " ").replace(/^[\s#]+/, "").trim().toLowerCase());
  return [...new Set(tags.filter(Boolean))];
}

export interface Part { text: string; italic: boolean }
/** Splits a review at *asterisks*, which make italics. Ones that aren't around words, like 2 * 3, stay as they are. */
export function italics(review: string): Part[] {
  const parts: Part[] = [];
  const add = (text: string, italic: boolean) => { if (text) parts.push({ text, italic }); };
  let end = 0;
  for (const m of review.matchAll(/(?<![\w*])(\*{1,3})(?![\s*])([^*\n]+)(?<!\s)\1(?![\w*])/g)) {
    add(review.slice(end, m.index), false);
    add(m[2]!, true);
    end = m.index + m[0].length;
  }
  add(review.slice(end), false);
  return parts;
}

/** The start of a long review, or null if it is short enough to show whole. */
export function shorten(review: string, most = 500): string | null {
  const characters = [...review.trimEnd()];
  if (characters.length <= most) return null;
  // Avoid ending partway through a word.
  const start = characters.slice(0, most).join("");
  return /\s/.test(characters[most]) ? start.trimEnd() : start.replace(/\s+\S{0,30}$/, "");
}

export interface MeetingInput {
  rating: number;
  review: string;
  tags: string[];
}
export function parseMeeting(raw: Raw): Result<MeetingInput, keyof MeetingInput> {
  const errors: Errors<keyof MeetingInput> = {};
  const rating = Number(raw.rating);
  // Browsers send a line break as two characters.
  const review = clean(raw.review).replace(/\r\n/g, "\n");
  const tags = parseTags(raw.tags);
  if (!isValidRating(rating)) errors.rating = "Choose a rating from half a star to five stars.";
  if (review.length > LIMITS.review) errors.review = tooLong(LIMITS.review);
  if (tags.length > MAX_TAGS) errors.tags = `Use up to ${MAX_TAGS} tags.`;
  else if (tags.some((t) => t.length > MAX_TAG)) errors.tags = `Each tag can be up to ${MAX_TAG} characters. Separate them with commas.`;
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { rating, review, tags } };
}

/**
 * The day to date a new diary entry. People's clocks can be a day either side
 * of the server's, so theirs is used if it is that close, and ignored if not.
 */
export function entryDate(theirs: string | undefined, now: Date = new Date()): string {
  const near = [0, -1, 1].map((days) => new Date(now.getTime() + days * 86_400_000).toISOString().slice(0, 10));
  return near.find((day) => day === theirs) ?? near[0];
}

/**
 * How long ago something was saved, or null after a week, when the date says
 * more. "Today" would depend on where the reader is, and the server cannot tell.
 */
export function timeAgo(saved: string, now: Date = new Date()): string | null {
  const minutes = Math.floor((now.getTime() - new Date(saved).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d ago` : null;
}

/** Where a photo sits in its frame: the point in the middle, from 0 to 1, and how far in. */
export interface PhotoView {
  x: number;
  y: number;
  zoom: number;
}
/**
 * The part of a photo that fills a frame, as fractions of the photo. Shapes are
 * width divided by height. Never goes past the photo's edges.
 */
export function cropBox(photo: number, frame: number, { x, y, zoom }: PhotoView) {
  const width = Math.min(1, frame / photo) / zoom;
  const height = Math.min(1, photo / frame) / zoom;
  const start = (middle: number, size: number) => Math.min(Math.max(middle - size / 2, 0), 1 - size);
  return { left: start(x, width), top: start(y, height), width, height };
}
