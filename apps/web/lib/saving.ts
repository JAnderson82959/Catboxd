import "server-only";
import type { Errors, Result } from "@catboxd/shared";
import { redirect } from "next/navigation";
import { TODAYS_LIMIT } from "./limits";
import { db, getUserId } from "./supabase";

// What the server actions share. Kept apart from them, because anyone can call
// whatever a "use server" file exports.

export const FAILED = "That did not save. Try again in a moment.";
export const DUPLICATE = "23505"; // Postgres: this already exists

export const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
};
export async function signedIn() {
  const viewer = (await getUserId()) ?? redirect("/login");
  return { viewer, client: await db() };
}

const MAX_PHOTO = 900_000;
/** The browser sends a shrunken JPEG, which also strips its location. */
export function readPhoto(form: FormData): { photo: Buffer | null; remove?: boolean; error?: string } {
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
export async function saveWithPhoto(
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
export async function deletePhoto(path: unknown) {
  const { viewer, client } = await signedIn();
  if (typeof path === "string" && path.startsWith(`${viewer}/`)) await client.storage.from("photos").remove([path]);
}

/** The form's fields and photo, or what is wrong with them. */
export function readForm<T, K extends string>(parsed: Result<T, K>, form: FormData) {
  const photo = readPhoto(form);
  if (parsed.ok && !photo.error) return { fields: parsed.value, photo, errors: null };
  const errors: Errors<K | "photo"> = { ...(parsed.ok ? {} : parsed.errors), ...(photo.error ? { photo: photo.error } : {}) } as Errors<K | "photo">;
  return { fields: null, photo, errors };
}
