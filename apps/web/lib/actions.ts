"use server";

import { entryDate, MAX_FAVORITES, parseAnimal, parseComment, parseMeeting, slugify, type AnimalInput, type Errors, type MeetingInput, type Result } from "@catboxd/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
import { LIMIT_REACHED, TODAYS_LIMIT } from "./limits";
import { db, getUserId } from "./supabase";

// Anyone can call a server action directly, so each one checks its input and
// who is asking. The database then applies its own rules on top.

export type AnimalFormState = { errors: Errors<keyof AnimalInput | "photo" | "form"> };
export type MeetingFormState = { errors: Errors<keyof MeetingInput | "photo" | "form"> };

const FAILED = "That did not save. Try again in a moment.";
const DUPLICATE = "23505"; // Postgres: this already exists
/** What to tell someone when a save failed, or null if it worked. */
const problem = (error: { code: string; message: string } | null) => (!error ? null : error.code === LIMIT_REACHED ? error.message : FAILED);

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
};
async function signedIn() {
  const viewer = (await getUserId()) ?? redirect("/login");
  return { viewer, client: await db() };
}
/** A change that failed is reported, never shown as if it had worked. */
function check({ error }: { error: { message: string } | null }) {
  if (error) throw new Error(`Database: ${error.message}`);
  revalidatePath("/", "layout");
}

const MAX_PHOTO = 900_000;
/** The browser sends a shrunken JPEG, which also strips its location. */
function readPhoto(form: FormData): { photo: Buffer | null; remove?: boolean; error?: string } {
  const sent = text(form, "photo");
  if (sent === "remove") return { photo: null, remove: true };
  if (!sent) return { photo: null };
  const [, base64] = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+=*)$/.exec(sent.length <= MAX_PHOTO ? sent : "") ?? [];
  const photo = base64 ? Buffer.from(base64, "base64") : null;
  // Every JPEG starts with these three bytes.
  if (!photo || photo.subarray(0, 3).toString("hex") !== "ffd8ff") {
    return { photo: null, error: "That photo could not be used. Try another one." };
  }
  return { photo };
}

/**
 * Uploads the photo, saves the row, and removes the photo if the row fails.
 * Once a photo has been replaced or removed, its old file is deleted.
 * Returns what went wrong, or null.
 */
async function saveWithPhoto(
  { photo, remove }: { photo: Buffer | null; remove?: boolean },
  save: (change: { photo_path?: string | null }) => Promise<string | null>,
  old?: unknown,
): Promise<string | null> {
  const { viewer, client } = await signedIn();
  const path = photo && `${viewer}/${crypto.randomUUID()}.jpg`;
  if (path && (await client.storage.from("photos").upload(path, photo, { contentType: "image/jpeg", cacheControl: "31536000" })).error) {
    const { data: allowed } = await client.rpc("can_upload_photo");
    return allowed === false ? TODAYS_LIMIT : FAILED;
  }
  const failed = await save(path ? { photo_path: path } : remove ? { photo_path: null } : {});
  if (failed) await deletePhoto(path);
  else if (path || remove) await deletePhoto(old);
  return failed;
}

/** Sample drawings are not uploads, so they are left alone. */
async function deletePhoto(path: unknown) {
  const { viewer, client } = await signedIn();
  if (typeof path === "string" && path.startsWith(`${viewer}/`)) await client.storage.from("photos").remove([path]);
}

/** The form's fields and photo, or what is wrong with them. */
function readForm<T, K extends string>(parsed: Result<T, K>, form: FormData) {
  const photo = readPhoto(form);
  if (parsed.ok && !photo.error) return { fields: parsed.value, photo, errors: null };
  const errors: Errors<K | "photo"> = { ...(parsed.ok ? {} : parsed.errors), ...(photo.error ? { photo: photo.error } : {}) } as Errors<K | "photo">;
  return { fields: null, photo, errors };
}
const readAnimal = (form: FormData) =>
  readForm(parseAnimal({ name: text(form, "name"), looks: text(form, "looks"), about: text(form, "about") }), form);
const readMeeting = (form: FormData) =>
  readForm(parseMeeting({ rating: text(form, "rating"), review: text(form, "review"), tags: text(form, "tags") }), form);

export async function addAnimal(_: AnimalFormState, form: FormData): Promise<AnimalFormState> {
  const { viewer, client } = await signedIn();
  const { fields, photo, errors } = readAnimal(form);
  if (errors) return { errors };
  const base = slugify(fields.name);
  let slug = base;
  const failed = await saveWithPhoto(photo, async (change) => {
    for (let n = 1; n <= 5; n++) {
      // "new" is a page of its own at /animals/new. Common names get a random ending.
      if (n > 1 || base === "new") slug = `${base}-${n < 4 ? Math.max(n, 2) : crypto.randomUUID().slice(0, 8)}`;
      const { error } = await client.from("animals").insert({
        ...fields, ...change, slug, owner_id: viewer,
      });
      if (error?.code !== DUPLICATE) return problem(error);
    }
    return FAILED;
  });
  if (failed) return { errors: { form: failed } };
  revalidatePath("/", "layout");
  redirect(`/animals/${slug}`);
}

/** The address of the page stays the same, so links to it keep working. */
export async function updateAnimal(id: string, _: AnimalFormState, form: FormData): Promise<AnimalFormState> {
  const { viewer, client } = await signedIn();
  const mine = { id, owner_id: viewer };
  const { data: animal } = await client.from("animals").select("slug, photo_path").match(mine).maybeSingle();
  if (!animal) return { errors: { form: "This pet is no longer here." } };
  const { fields, photo, errors } = readAnimal(form);
  if (errors) return { errors };
  const failed = await saveWithPhoto(photo, async (change) => {
    const { data, error } = await client.from("animals").update({ ...fields, ...change }).match(mine).select("id");
    return problem(error) ?? (data?.length ? null : FAILED);
  }, animal.photo_path);
  if (failed) return { errors: { form: failed } };
  revalidatePath("/", "layout");
  redirect(`/animals/${animal.slug}`);
}

/** Takes everyone's entries about this pet with it. Their photos stay in their own folders. */
export async function deleteAnimal(id: string) {
  const { viewer, client } = await signedIn();
  const gallery = await client.from("gallery_photos").select("photo_path").eq("animal_id", id).not("photo_path", "is", null);
  const removed = await client.from("animals").delete().match({ id, owner_id: viewer }).select("photo_path");
  check(removed);
  // Nothing comes back when the pet is not theirs.
  if (removed.data?.length) for (const { photo_path } of [...removed.data, ...(gallery.data ?? [])]) await deletePhoto(photo_path);
  redirect("/");
}

export async function logMeeting(animalId: string, _: MeetingFormState, form: FormData): Promise<MeetingFormState> {
  const { viewer, client } = await signedIn();
  const { data: animal } = await client.from("animals").select("id, slug").eq("id", animalId).maybeSingle();
  if (!animal) return { errors: { form: "This pet is no longer here." } };
  const { fields, photo, errors } = readMeeting(form);
  if (errors) return { errors };
  const met_on = entryDate(text(form, "today"));
  const failed = await saveWithPhoto(photo, async (change) => {
    const { error } = await client.from("meetings").insert({ user_id: viewer, animal_id: animal.id, met_on, ...fields, ...change });
    return problem(error);
  });
  if (failed) return { errors: { form: failed } };
  revalidatePath("/", "layout");
  redirect(`/animals/${animal.slug}`);
}

export async function updateMeeting(id: string, _: MeetingFormState, form: FormData): Promise<MeetingFormState> {
  const { viewer, client } = await signedIn();
  const mine = { id, user_id: viewer };
  const { data: meeting } = await client.from("meetings").select("photo_path, animal:animals!inner(slug)").match(mine).maybeSingle();
  if (!meeting) return { errors: { form: "This entry is no longer here." } };
  const { fields, photo, errors } = readMeeting(form);
  if (errors) return { errors };
  const failed = await saveWithPhoto(photo, async (change) => {
    const { data, error } = await client.from("meetings").update({ ...fields, ...change }).match(mine).select("id");
    return problem(error) ?? (data?.length ? null : FAILED);
  }, meeting.photo_path);
  if (failed) return { errors: { form: failed } };
  revalidatePath("/", "layout");
  redirect(`/animals/${meeting.animal.slug}`);
}

export async function deleteMeeting(id: string) {
  const { viewer, client } = await signedIn();
  const removed = await client.from("meetings").delete().match({ id, user_id: viewer }).select("photo_path, animal:animals(slug)");
  check(removed);
  const meeting = removed.data?.[0];
  await deletePhoto(meeting?.photo_path);
  redirect(meeting?.animal ? `/animals/${meeting.animal.slug}` : "/");
}

/** Adds one of the owner's own photos. Returns what went wrong, or null. */
export async function addGalleryPhoto(animalId: string, form: FormData): Promise<string | null> {
  const { client } = await signedIn();
  const { photo, error } = readPhoto(form);
  if (!photo) return error ?? "Choose a photo.";
  const failed = await saveWithPhoto({ photo }, async ({ photo_path }) =>
    problem((await client.from("gallery_photos").insert({ animal_id: animalId, photo_path })).error));
  if (!failed) revalidatePath("/", "layout");
  return failed;
}

/** Adds the photo on someone's entry for this pet. */
export async function pickGalleryPhoto(animalId: string, meetingId: string) {
  const { client } = await signedIn();
  const added = await client.from("gallery_photos").insert({ animal_id: animalId, meeting_id: meetingId });
  check(added.error?.code === DUPLICATE ? { error: null } : added);
}

/** A photo picked from someone's entry stays on that entry. */
export async function removeGalleryPhoto(id: string) {
  const { client } = await signedIn();
  const removed = await client.from("gallery_photos").delete().eq("id", id).select("photo_path");
  check(removed);
  await deletePhoto(removed.data?.[0]?.photo_path);
}

export async function arrangeGallery(ids: string[]) {
  const { client } = await signedIn();
  check(await client.rpc("arrange_gallery", { photos: ids }));
}

/** Takes the viewer's own photo out of a pet's gallery, and keeps it out. */
export async function leaveGallery(meetingId: string) {
  const { viewer, client } = await signedIn();
  check(await client.from("meetings").update({ gallery_ok: false }).match({ id: meetingId, user_id: viewer }));
}

export async function toggleFollow(personId: string) {
  const { viewer, client } = await signedIn();
  const row = { follower_id: viewer, followed_id: personId };
  const removed = await client.from("follows").delete().match(row).select("followed_id");
  check(removed.error || removed.data.length ? removed : await client.from("follows").insert(row));
}

export async function toggleLike(meetingId: string) {
  const { viewer, client } = await signedIn();
  const row = { user_id: viewer, meeting_id: meetingId };
  const removed = await client.from("likes").delete().match(row).select("meeting_id");
  check(removed.error || removed.data.length ? removed : await client.from("likes").insert(row));
}

const NOT_ALLOWED = "42501"; // Postgres: the access rules said no
export async function addComment(meetingId: string, _: FormState, form: FormData): Promise<FormState> {
  const { viewer, client } = await signedIn();
  const parsed = parseComment({ comment: text(form, "comment") });
  if (!parsed.ok) return { errors: parsed.errors };
  const { error } = await client.from("comments").insert({ meeting_id: meetingId, user_id: viewer, body: parsed.value.comment });
  if (error) return { errors: { form: error.code === NOT_ALLOWED ? "This review is no longer here." : problem(error)! } };
  revalidatePath("/", "layout");
  return { errors: {} };
}

/** The database lets people delete their own comments, and any on their own reviews. */
export async function deleteComment(id: string) {
  const { client } = await signedIn();
  check(await client.from("comments").delete().eq("id", id));
}

export async function toggleFavorite(animalId: string) {
  const { viewer, client } = await signedIn();
  const mine = await client.from("favorites").select("position, animal_id").eq("user_id", viewer);
  if (mine.error) return check(mine);
  if (mine.data.some((f) => f.animal_id === animalId)) {
    return check(await client.from("favorites").delete().match({ user_id: viewer, animal_id: animalId }));
  }
  const taken = new Set(mine.data.map((f) => f.position));
  const position = Array.from({ length: MAX_FAVORITES }, (_, i) => i + 1).find((p) => !taken.has(p));
  if (position) check(await client.from("favorites").insert({ user_id: viewer, position, animal_id: animalId }));
}
