"use server";

import { MAX_FAVORITES, parseAnimal, parseMeeting, slugify, type AnimalInput, type Errors, type MeetingInput } from "@catboxd/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { store } from "./store";

// Server actions can be called by anyone with a direct request, so each one
// checks its own input and permissions. The database enforces the same rules.

export type AnimalFormState = { errors: Errors<keyof AnimalInput | "photo"> };
export type MeetingFormState = { errors: Errors<keyof MeetingInput | "photo" | "form"> };

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
};
const MAX_PHOTO = 900_000;
/** The browser sends a shrunken JPEG, which also strips its location. */
function readPhoto(form: FormData): { photo: string | null; error?: string } {
  const photo = text(form, "photo");
  if (!photo) return { photo: null };
  if (photo.length > MAX_PHOTO || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(photo)) {
    return { photo: null, error: "That photo could not be used. Try another one." };
  }
  return { photo };
}

export async function addAnimal(_: AnimalFormState, form: FormData): Promise<AnimalFormState> {
  const s = store();
  const parsed = parseAnimal({
    home: text(form, "home"),
    species: text(form, "species"),
    name: text(form, "name"),
    looks: text(form, "looks"),
    area: text(form, "area"),
    about: text(form, "about"),
  });
  const { photo, error } = readPhoto(form);
  if (!parsed.ok || error) {
    return { errors: { ...(parsed.ok ? {} : parsed.errors), ...(error ? { photo: error } : {}) } };
  }
  const { home, ...fields } = parsed.value;
  const base = slugify(fields.name);
  let slug = base;
  // "new" is a page of its own at /animals/new.
  for (let n = 2; slug === "new" || s.animals.some((a) => a.slug === slug); n++) slug = `${base}-${n}`;
  s.animals.push({
    ...fields,
    id: `a${s.nextId++}`,
    slug,
    ownerId: home === "pet" ? s.viewerId : null,
    addedBy: s.viewerId,
    photo,
    backdrop: null,
  });
  revalidatePath("/", "layout");
  redirect(`/animals/${slug}`);
}

export async function logMeeting(animalId: string, _: MeetingFormState, form: FormData): Promise<MeetingFormState> {
  const s = store();
  const animal = s.animals.find((a) => a.id === animalId);
  if (!animal) return { errors: { form: "This animal is no longer here." } };
  const parsed = parseMeeting({
    rating: text(form, "rating"),
    metOn: text(form, "metOn"),
    review: text(form, "review"),
  });
  const { photo, error } = readPhoto(form);
  if (!parsed.ok || error) {
    return { errors: { ...(parsed.ok ? {} : parsed.errors), ...(error ? { photo: error } : {}) } };
  }
  s.meetings.push({
    ...parsed.value,
    id: `n${s.nextId++}`,
    userId: s.viewerId,
    animalId,
    photo,
    createdAt: Date.now(),
  });
  revalidatePath("/", "layout");
  redirect(`/animals/${animal.slug}`);
}

export async function toggleFollow(personId: string) {
  const s = store();
  if (personId === s.viewerId || !s.people.some((p) => p.id === personId)) return;
  const i = s.follows.findIndex((f) => f.followerId === s.viewerId && f.followedId === personId);
  if (i >= 0) s.follows.splice(i, 1);
  else s.follows.push({ followerId: s.viewerId, followedId: personId });
  revalidatePath("/", "layout");
}

export async function toggleFavorite(animalId: string) {
  const s = store();
  if (!s.animals.some((a) => a.id === animalId)) return;
  const mine = s.favorites.filter((f) => f.userId === s.viewerId);
  const existing = mine.find((f) => f.animalId === animalId);
  if (existing) s.favorites.splice(s.favorites.indexOf(existing), 1);
  else if (mine.length < MAX_FAVORITES) s.favorites.push({ userId: s.viewerId, animalId });
  revalidatePath("/", "layout");
}

export async function toggleLike(meetingId: string) {
  const s = store();
  if (!s.meetings.some((m) => m.id === meetingId)) return;
  const i = s.likes.findIndex((l) => l.userId === s.viewerId && l.meetingId === meetingId);
  if (i >= 0) s.likes.splice(i, 1);
  else s.likes.push({ userId: s.viewerId, meetingId });
  revalidatePath("/", "layout");
}

export async function claimAnimal(animalId: string) {
  const s = store();
  const animal = s.animals.find((a) => a.id === animalId);
  if (!animal || animal.ownerId !== null) return;
  if (animal.addedBy === s.viewerId) {
    animal.ownerId = s.viewerId;
    animal.area = "";
  } else if (!s.claims.some((c) => c.animalId === animalId && c.claimantId === s.viewerId)) {
    s.claims.push({ animalId, claimantId: s.viewerId });
  }
  revalidatePath("/", "layout");
}
