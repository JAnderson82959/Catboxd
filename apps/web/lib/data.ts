import "server-only";
import { histogram, MAX_FAVORITES } from "@catboxd/shared";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db, getUserId, settings } from "./supabase";
import type { Animal, Meeting, Person } from "./types";

// Every read goes through this file. The database's access rules decide which
// rows come back, so blocked people simply never appear.

export interface AnimalCard extends Animal {
  owner: Person;
  ratings: number;
  average: number | null;
}
export interface MeetingCard extends Meeting {
  person: Person;
  animal: Animal;
  likes: number;
  likedByViewer: boolean;
  comments: number;
}
export interface Comment {
  id: string;
  person: Person;
  body: string;
  createdAt: string;
}

const PERSON = "id, username, display_name, bio, photo_path";
const ANIMAL = "id, slug, name, looks, about, owner_id, photo_path";
const CARD = `${ANIMAL}, ratings, average, owner:profiles!animals_owner_id_fkey!inner(${PERSON})` as const;
const MEETING =
  `id, user_id, animal_id, met_on, created_at, rating, review, tags, is_review, photo_path, person:profiles!meetings_user_id_fkey!inner(${PERSON}), animal:animals!inner(${ANIMAL}), likes(count), comments(count)` as const;

interface PersonRow { id: string; username: string; display_name: string; bio: string; photo_path: unknown }
// Columns of a view are always typed as possibly null.
type AnimalRow = Record<"id" | "slug" | "name" | "looks" | "about" | "owner_id", string | null> & { photo_path: unknown };
interface MeetingRow {
  id: string; user_id: string; animal_id: string; met_on: string; created_at: string; rating: number; review: string; tags: string[] | null; is_review: boolean | null; photo_path: unknown;
  person: PersonRow; animal: AnimalRow; likes: { count: number }[]; comments: { count: number }[];
}

const isId = (id: unknown): id is string => typeof id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id);

/** Fails loudly, so a database problem never looks like an empty page. */
function must<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (error) throw new Error(`Database: ${error.message}`);
  return data!;
}

const photoUrl = (path: unknown) =>
  typeof path !== "string" ? null
    : path.startsWith("samples/") ? `/${path}`
      : `${settings().url}/storage/v1/object/public/photos/${path}`;
const BACKDROPS: Record<string, string> = {
  "samples/miso.svg": "/samples/backdrop-window.svg",
  "samples/admiral.svg": "/samples/backdrop-harbour.svg",
};
const toPerson = (p: PersonRow): Person => ({ id: p.id, username: p.username, name: p.display_name, bio: p.bio, photo: photoUrl(p.photo_path) });
const toAnimal = (a: AnimalRow): Animal => ({
  id: a.id!,
  slug: a.slug!,
  name: a.name!,
  looks: a.looks!,
  about: a.about!,
  ownerId: a.owner_id!,
  photo: photoUrl(a.photo_path),
  backdrop: BACKDROPS[String(a.photo_path)] ?? null,
});
const toCard = (a: AnimalRow & { ratings: number | null; average: number | null; owner: PersonRow }): AnimalCard => ({
  ...toAnimal(a),
  owner: toPerson(a.owner),
  ratings: a.ratings ?? 0,
  average: a.average,
});

async function toMeetingCards(rows: MeetingRow[]): Promise<MeetingCard[]> {
  const viewer = await getUserId();
  const reviewed = rows.filter((m) => m.is_review).map((m) => m.id).slice(0, 100);
  const liked = new Set(
    viewer && reviewed.length
      ? must(await (await db()).from("likes").select("meeting_id").eq("user_id", viewer).in("meeting_id", reviewed)).map((l) => l.meeting_id)
      : [],
  );
  return rows.map((m) => ({
    id: m.id,
    userId: m.user_id,
    animalId: m.animal_id,
    metOn: m.met_on,
    createdAt: m.created_at,
    rating: m.rating,
    review: m.review,
    tags: m.tags ?? [],
    isReview: m.is_review ?? false,
    photo: photoUrl(m.photo_path),
    person: toPerson(m.person),
    animal: toAnimal(m.animal),
    likes: m.likes[0]?.count ?? 0,
    likedByViewer: liked.has(m.id),
    comments: m.comments[0]?.count ?? 0,
  }));
}

export const getViewer = cache(async (): Promise<Person | null> => {
  const id = await getUserId();
  if (!id) return null;
  const row = (await (await db()).from("profiles").select(PERSON).eq("id", id).maybeSingle()).data;
  return row && toPerson(row);
});

export async function requireViewer(next: string): Promise<Person> {
  return (await getViewer()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** The viewer's own email address. Asked for fresh, since it can change on another device. */
export async function getEmail(): Promise<string> {
  return (await (await db()).auth.getUser()).data.user?.email ?? "";
}

async function followedIds(): Promise<string[]> {
  const viewer = await getUserId();
  if (!viewer) return [];
  return must(await (await db()).from("follows").select("followed_id").eq("follower_id", viewer)).map((f) => f.followed_id);
}

/**
 * The home page: what friends have been up to, or everyone for people who are
 * not logged in. Only lists each person's latest entry for a pet.
 */
export async function getFeed() {
  const [client, viewer, friends] = [await db(), await getUserId(), await followedIds()];
  const latest = () => {
    const query = client.from("latest_ratings").select(MEETING);
    return (viewer ? query.in("user_id", friends) : query)
      .order("met_on", { ascending: false }).order("created_at", { ascending: false }).limit(5);
  };
  const week = () => client.from("animal_cards").select(`${ANIMAL}, people_this_week`);
  const [recent, reviews, popular, pets] = await Promise.all([
    latest(),
    latest().eq("is_review", true),
    week().gt("people_this_week", 0).order("people_this_week", { ascending: false }).order("name").limit(4),
    viewer ? week().eq("owner_id", viewer).order("name") : null,
  ]);
  const counted = (rows: (AnimalRow & { people_this_week: number | null })[]) =>
    rows.map((a) => ({ animal: toAnimal(a), count: a.people_this_week ?? 0 }));
  return {
    recent: await toMeetingCards(must(recent) as MeetingRow[]),
    reviews: await toMeetingCards(must(reviews) as MeetingRow[]),
    popular: counted(must(popular)),
    pets: pets ? counted(must(pets)) : [],
  };
}

/** A pattern for names containing this text, taking any symbols in it literally. */
const contains = (q: string) => `%${q.slice(0, 40).replace(/[\\%_]/g, "\\$&")}%`;

export interface PersonToFollow {
  person: Person;
  following: boolean;
  isViewer: boolean;
}
export async function searchPeople(q: string): Promise<PersonToFollow[]> {
  const [client, viewer, friends] = [await db(), await getUserId(), new Set(await followedIds())];
  // Quoted, so commas and brackets in the search cannot change the filter.
  const pattern = `"${contains(q.replace(/^@/, "")).replace(/["\\]/g, "\\$&")}"`;
  const rows = must(await client.from("profiles").select(PERSON)
    .or(`username.ilike.${pattern},display_name.ilike.${pattern}`).order("username").limit(20));
  return rows.map((p) => ({ person: toPerson(p), following: friends.has(p.id), isViewer: p.id === viewer }));
}

/** Who follows the viewer, newest first. Nobody can see this about anyone else. */
export async function getFollowers(): Promise<PersonToFollow[]> {
  const [client, viewer, friends] = [await db(), await getUserId(), new Set(await followedIds())];
  if (!viewer) return [];
  const rows = must(await client.from("follows").select(`person:profiles!follows_follower_id_fkey!inner(${PERSON})` as const)
    .eq("followed_id", viewer).order("created_at", { ascending: false }).limit(500));
  return rows.map(({ person: p }) => ({ person: toPerson(p), following: friends.has(p.id), isViewer: false }));
}

/** Who the viewer follows, newest first. Nobody can see this about anyone else. */
export async function getFollowing(): Promise<PersonToFollow[]> {
  const [client, viewer] = [await db(), await getUserId()];
  if (!viewer) return [];
  const rows = must(await client.from("follows").select(`person:profiles!follows_followed_id_fkey!inner(${PERSON})` as const)
    .eq("follower_id", viewer).order("created_at", { ascending: false }).limit(500));
  return rows.map(({ person: p }) => ({ person: toPerson(p), following: true, isViewer: false }));
}

/** Pets that anyone has given this tag. */
export async function listTagged(tag: string | undefined): Promise<AnimalCard[]> {
  if (!tag) return [];
  const client = await db();
  const tagged = must(await client.from("meetings").select("animal_id").contains("tags", `{${JSON.stringify(tag)}}`).limit(500));
  if (!tagged.length) return [];
  return must(await client.from("animal_cards").select(CARD).in("id", [...new Set(tagged.map((t) => t.animal_id))])
    .order("ratings", { ascending: false }).order("name").order("id").limit(20)).map(toCard);
}

export interface AnimalFilters {
  q: string;
  by: "everyone" | "friends";
}
export async function listAnimals(f: AnimalFilters, limit: number): Promise<{ animals: AnimalCard[]; total: number }> {
  const client = await db();
  let query = client.from("animal_cards").select(CARD, { count: "exact" });
  if (f.by === "friends") {
    const met = must(await client.from("latest_ratings").select("animal_id").in("user_id", await followedIds()));
    query = query.in("id", [...new Set(met.map((m) => m.animal_id!))]);
  }
  if (f.q) query = query.ilike("name", contains(f.q));
  const result = await query.order("ratings", { ascending: false }).order("name").order("id").limit(limit);
  return { animals: must(result).map(toCard), total: result.count ?? 0 };
}

/** Pets to log, with the ones that live with people you follow in a list of their own. */
export async function listPetsToLog(q: string): Promise<{ friends: AnimalCard[]; others: AnimalCard[] }> {
  const [client, friends] = [await db(), await followedIds()];
  const pets = () => {
    const query = client.from("animal_cards").select(CARD);
    return q ? query.ilike("name", contains(q)) : query;
  };
  const find = async (query: ReturnType<typeof pets>) =>
    must(await query.order("ratings", { ascending: false }).order("name").order("id").limit(20)).map(toCard);
  const [theirs, others] = await Promise.all([
    friends.length ? find(pets().in("owner_id", friends)) : [],
    find(friends.length ? pets().not("owner_id", "in", `(${friends.join(",")})`) : pets()),
  ]);
  return { friends: theirs, others };
}

export interface FriendRating {
  person: Person;
  rating: number;
}
/** The latest rating of a pet from each person the viewer follows, newest first. */
async function friendRatings(animalId: string): Promise<FriendRating[]> {
  const friends = await followedIds();
  if (!friends.length) return [];
  const rows = must(await (await db()).from("latest_ratings")
    .select(`rating, person:profiles!meetings_user_id_fkey!inner(${PERSON})` as const)
    .eq("animal_id", animalId).in("user_id", friends)
    .order("met_on", { ascending: false }).order("created_at", { ascending: false }).limit(100));
  return rows.map((r) => ({ person: toPerson(r.person), rating: r.rating! }));
}

export interface GalleryPhoto {
  id: string;
  photo: string;
  /** The entry it was picked from, and whose that is. Null for the owner's uploads. */
  meetingId: string | null;
  person: Person | null;
}
async function getGallery(animalId: string): Promise<GalleryPhoto[]> {
  const rows = must(await (await db()).from("gallery_photos")
    .select(`id, photo_path, meeting:meetings(id, photo_path, person:profiles!meetings_user_id_fkey!inner(${PERSON}))` as const)
    .eq("animal_id", animalId).order("position").order("id"));
  return rows.flatMap((g) => {
    const photo = photoUrl(g.meeting?.photo_path ?? g.photo_path);
    return photo ? [{ id: g.id, photo, meetingId: g.meeting?.id ?? null, person: g.meeting && toPerson(g.meeting.person) }] : [];
  });
}
/** Photos on people's entries for a pet that could go in its gallery and are not there yet. */
export async function getPhotosToPick(animalId: string): Promise<{ meetingId: string; photo: string; person: Person }[]> {
  const [client, gallery] = [await db(), await getGallery(animalId)];
  const rows = must(await client.from("meetings").select(`id, photo_path, person:profiles!meetings_user_id_fkey!inner(${PERSON})` as const)
    .eq("animal_id", animalId).eq("gallery_ok", true).not("photo_path", "is", null).order("created_at", { ascending: false }).limit(100));
  const picked = new Set(gallery.map((g) => g.meetingId));
  return rows.filter((m) => !picked.has(m.id)).map((m) => ({ meetingId: m.id, photo: photoUrl(m.photo_path)!, person: toPerson(m.person) }));
}

export const getAnimal = cache(async (slug: string) => {
  const [client, viewer] = [await db(), await getUserId()];
  const row = must(await client.from("animal_cards").select(CARD).eq("slug", slug).limit(1))[0];
  if (!row) return null;
  const animal = toCard(row);
  const [reviews, counts, favorites, friends, gallery] = await Promise.all([
    client.from("meetings").select(MEETING).eq("animal_id", animal.id).eq("is_review", true)
      .order("met_on", { ascending: false }).order("created_at", { ascending: false }).limit(50),
    client.from("rating_counts").select("rating, people").eq("animal_id", animal.id),
    viewer ? client.from("favorites").select("animal_id").eq("user_id", viewer) : null,
    friendRatings(animal.id),
    getGallery(animal.id),
  ]);
  const buckets = new Array<number>(10).fill(0);
  for (const c of must(counts)) buckets[c.rating! * 2 - 1] = c.people!;
  const mine = favorites ? must(favorites) : [];
  return {
    animal,
    signedIn: viewer !== null,
    viewerId: viewer,
    isOwner: animal.ownerId === viewer,
    reviews: await toMeetingCards(must(reviews)),
    histogram: buckets,
    friends,
    gallery,
    favorite: mine.some((f) => f.animal_id === animal.id),
    favoritesFull: mine.length >= MAX_FAVORITES,
  };
});

/** One review and its comments, oldest first. */
export const getReview = cache(async (id: string): Promise<{ review: MeetingCard; comments: Comment[]; viewerId: string | null } | null> => {
  if (!isId(id)) return null;
  const client = await db();
  const [rows, comments] = await Promise.all([
    client.from("meetings").select(MEETING).eq("id", id).eq("is_review", true),
    client.from("comments").select(`id, body, created_at, person:profiles!comments_user_id_fkey!inner(${PERSON})` as const)
      .eq("meeting_id", id).order("created_at").limit(500),
  ]);
  const [review] = await toMeetingCards(must(rows));
  if (!review) return null;
  return {
    review,
    comments: must(comments).map((c) => ({ id: c.id, person: toPerson(c.person), body: c.body, createdAt: c.created_at })),
    viewerId: await getUserId(),
  };
});

export interface Notification {
  id: string;
  person: Person;
  /** They rated or reviewed one of the viewer's pets. */
  entry?: { animal: Animal; rating: number; reviewed: boolean };
  /** They commented on a review. Without either of these, they followed the viewer. */
  comment?: { animal: Animal; reviewId: string; writer: Person; onYours: boolean };
  /** The date to show once it is more than a week old. */
  metOn: string;
  /** Kept as the database wrote it. A Date would round it. */
  createdAt: string;
  isNew: boolean;
}
const NOTIFICATIONS = 50;
/** Other people's entries for the viewer's pets, new followers and comments, newest first. */
export async function getNotifications(): Promise<Notification[]> {
  const client = await db();
  const [entries, followers, comments] = await Promise.all([client.from("notifications")
    .select(`id, rating, is_review, met_on, created_at, is_new, person:profiles!meetings_user_id_fkey!inner(${PERSON}), animal:animals!inner(${ANIMAL})` as const)
    .order("created_at", { ascending: false }).limit(NOTIFICATIONS),
  client.from("new_followers")
    .select(`created_at, is_new, person:profiles!follows_follower_id_fkey!inner(${PERSON})` as const)
    .order("created_at", { ascending: false }).limit(NOTIFICATIONS),
  client.from("new_comments")
    .select(`id, meeting_id, on_yours, created_at, is_new, person:profiles!comments_user_id_fkey!inner(${PERSON}), review:meetings!comments_meeting_id_fkey!inner(writer:profiles!meetings_user_id_fkey!inner(${PERSON}), animal:animals!inner(${ANIMAL}))` as const)
    .order("created_at", { ascending: false }).limit(NOTIFICATIONS)]);
  const list: Notification[] = [
    ...must(entries).map((n) => ({
      id: n.id, person: toPerson(n.person), entry: { animal: toAnimal(n.animal), rating: n.rating, reviewed: n.is_review ?? false },
      metOn: n.met_on, createdAt: n.created_at, isNew: n.is_new ?? false,
    })),
    ...must(followers).map((f) => ({
      id: f.person.id, person: toPerson(f.person),
      metOn: f.created_at.slice(0, 10), createdAt: f.created_at, isNew: f.is_new ?? false,
    })),
    ...must(comments).map((c) => ({
      id: c.id!, person: toPerson(c.person),
      comment: { animal: toAnimal(c.review.animal), reviewId: c.meeting_id!, writer: toPerson(c.review.writer), onYours: c.on_yours ?? false },
      metOn: c.created_at!.slice(0, 10), createdAt: c.created_at!, isNew: c.is_new ?? false,
    })),
  ];
  // The database writes these so that they sort as text, to the microsecond.
  return list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)).slice(0, NOTIFICATIONS);
}
export async function countNewNotifications(): Promise<number> {
  if (!(await getUserId())) return 0;
  const client = await db();
  const [entries, followers, comments] = await Promise.all([
    client.from("notifications").select("id", { count: "exact", head: true }).eq("is_new", true),
    client.from("new_followers").select("follower_id, person:profiles!follows_follower_id_fkey!inner(id)", { count: "exact", head: true }).eq("is_new", true),
    client.from("new_comments").select("id, review:meetings!comments_meeting_id_fkey!inner(id)", { count: "exact", head: true }).eq("is_new", true),
  ]);
  must(entries);
  must(followers);
  must(comments);
  return (entries.count ?? 0) + (followers.count ?? 0) + (comments.count ?? 0);
}
export async function wantsPetEmails(): Promise<boolean> {
  const viewer = await getUserId();
  if (!viewer) return false;
  return must(await (await db()).from("notification_settings").select("email_since").eq("user_id", viewer))[0]?.email_since != null;
}

/** One of the viewer's own diary entries, to edit. */
export async function getMyMeeting(id: string): Promise<MeetingCard | null> {
  const viewer = await getUserId();
  if (!viewer || !isId(id)) return null;
  const rows = must(await (await db()).from("meetings").select(MEETING).eq("id", id).eq("user_id", viewer));
  return (await toMeetingCards(rows))[0] ?? null;
}

/** People the viewer has blocked. Their profiles are hidden, so the database lists them specially. */
export async function getBlocked(): Promise<{ id: string; username: string; name: string }[]> {
  return must(await (await db()).rpc("my_blocks")).map((p) => ({ id: p.id, username: p.username, name: p.display_name }));
}

export type ReportKind = "person" | "pet" | "review" | "comment";
/** Something the viewer can see and report, and whose it is. Never their own. */
export async function getReportTarget(kind: unknown, id: unknown): Promise<{ kind: ReportKind; id: string; title: string; person: Person } | null> {
  if (!isId(id)) return null;
  const [client, viewer] = [await db(), await getUserId()];
  const found = (title: string, row: PersonRow) => (row.id === viewer ? null : { kind: kind as ReportKind, id, title, person: toPerson(row) });
  if (kind === "person") {
    const [row] = must(await client.from("profiles").select(PERSON).eq("id", id));
    return row ? found(row.display_name, row) : null;
  }
  if (kind === "pet") {
    const [row] = must(await client.from("animals").select(`name, owner:profiles!animals_owner_id_fkey!inner(${PERSON})` as const).eq("id", id));
    return row ? found(row.name, row.owner) : null;
  }
  if (kind === "review") {
    const [row] = must(await client.from("meetings").select(MEETING).eq("id", id));
    return row ? found(`${row.person.display_name}’s review of ${row.animal.name}`, row.person) : null;
  }
  if (kind === "comment") {
    const [row] = must(await client.from("comments").select(`person:profiles!comments_user_id_fkey!inner(${PERSON})` as const).eq("id", id));
    return row ? found(`${row.person.display_name}’s comment`, row.person) : null;
  }
  return null;
}

export const getPerson = cache(async (username: string): Promise<Person | null> => {
  const row = must(await (await db()).from("profiles").select(PERSON).eq("username", username).limit(1))[0];
  return row ? toPerson(row) : null;
});

export type RatingSort = "date" | "rating" | "name";
/** Someone's latest rating of every pet they have rated. Equal ones go newest first. */
export async function listRatings(personId: string, sort: RatingSort, ascending: boolean, limit: number): Promise<{ ratings: MeetingCard[]; total: number }> {
  let query = (await db()).from("latest_ratings").select(MEETING, { count: "exact" }).eq("user_id", personId);
  if (sort === "rating") query = query.order("rating", { ascending });
  if (sort === "name") query = query.order("animal(name)", { ascending });
  const byDate = { ascending: sort === "date" && ascending };
  const result = await query.order("met_on", byDate).order("created_at", byDate).order("id").limit(limit);
  return { ratings: await toMeetingCards(must(result) as MeetingRow[]), total: result.count ?? 0 };
}

export const getProfile = cache(async (username: string) => {
  const [client, viewer, person] = [await db(), await getUserId(), await getPerson(username)];
  if (!person) return null;
  const isViewer = person.id === viewer;
  const [meetings, pets, favorites, follow, mine, followers, followed] = await Promise.all([
    client.from("meetings").select(MEETING).eq("user_id", person.id)
      .order("met_on", { ascending: false }).order("created_at", { ascending: false }),
    client.from("animals").select(ANIMAL).eq("owner_id", person.id).order("name"),
    client.from("favorites").select(`position, animal:animals!inner(${ANIMAL})`).eq("user_id", person.id).order("position"),
    viewer ? client.from("follows").select("followed_id").eq("follower_id", viewer).eq("followed_id", person.id) : null,
    viewer && !isViewer ? client.from("latest_ratings").select("animal_id, rating").eq("user_id", viewer) : null,
    client.rpc("follower_count", { person: person.id }),
    client.rpc("following_count", { person: person.id }),
  ]);
  const diary = await toMeetingCards(must(meetings));
  // One entry per animal, using the latest meeting with each.
  const latest = new Map<string, MeetingCard>();
  for (const m of diary) if (!latest.has(m.animalId)) latest.set(m.animalId, m);
  const met = [...latest.values()];
  const yours = new Map((mine ? must(mine) : []).map((m) => [m.animal_id!, m.rating!]));
  return {
    person,
    isViewer,
    signedIn: viewer !== null,
    following: follow ? must(follow).length > 0 : false,
    stats: {
      animals: met.length,
      reviews: diary.filter((m) => m.isReview).length,
      followers: must(followers),
      following: must(followed),
    },
    favorites: must(favorites).map((f) => toAnimal(f.animal)),
    diary,
    histogram: histogram(met.map((m) => m.rating)),
    pets: must(pets).map(toAnimal),
    bothMet: met.filter((m) => yours.has(m.animalId)).map((m) => ({ animal: m.animal, theirs: m.rating, yours: yours.get(m.animalId)! })),
  };
});
