import "server-only";
import { averageRating, histogram, latestPerPerson, type Species } from "@catboxd/shared";
import { store } from "./store";
import type { Animal, Meeting, Person } from "./types";

// Every read goes through this file, so connecting Supabase means rewriting
// these functions and leaving the pages alone.

export interface AnimalCard extends Animal {
  owner: Person | null;
  ratings: number;
  average: number | null;
}
export interface MeetingCard extends Meeting {
  person: Person;
  animal: Animal;
  likes: number;
  likedByViewer: boolean;
}

const byNewest = (a: Meeting, b: Meeting) => b.metOn.localeCompare(a.metOn) || b.createdAt - a.createdAt;
const person = (id: string) => store().people.find((p) => p.id === id)!;

function toAnimalCard(a: Animal): AnimalCard {
  const ratings = latestPerPerson(store().meetings.filter((m) => m.animalId === a.id)).map((m) => m.rating);
  return { ...a, owner: a.ownerId ? person(a.ownerId) : null, ratings: ratings.length, average: averageRating(ratings) };
}
function toMeetingCard(m: Meeting): MeetingCard {
  const s = store();
  const likes = s.likes.filter((l) => l.meetingId === m.id);
  return {
    ...m,
    person: person(m.userId),
    animal: s.animals.find((a) => a.id === m.animalId)!,
    likes: likes.length,
    likedByViewer: likes.some((l) => l.userId === s.viewerId),
  };
}
const followedIds = () => {
  const s = store();
  return new Set(s.follows.filter((f) => f.followerId === s.viewerId).map((f) => f.followedId));
};

export async function getViewer(): Promise<Person> {
  return person(store().viewerId);
}

export async function getFeed() {
  const s = store();
  const friends = followedIds();
  const all = s.meetings.filter((m) => friends.has(m.userId)).sort(byNewest).map(toMeetingCard);
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  const thisWeek = (id: string) => s.meetings.filter((m) => m.animalId === id && m.metOn >= weekAgo).length;
  return {
    recent: all.slice(0, 5),
    reviews: all.filter((m) => m.review).slice(0, 5),
    popular: s.animals
      .map((a) => ({ animal: a, count: thisWeek(a.id) }))
      .filter((p) => p.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 4),
    pets: s.animals.filter((a) => a.ownerId === s.viewerId).map((a) => ({ animal: a, count: thisWeek(a.id) })),
  };
}

export interface AnimalFilters {
  q: string;
  by: "everyone" | "friends";
  species: "all" | Species;
  home: "all" | "pets" | "locals";
}
export async function listAnimals(f: AnimalFilters): Promise<AnimalCard[]> {
  const s = store();
  const friends = followedIds();
  const q = f.q.toLowerCase();
  return s.animals
    .filter(
      (a) =>
        a.name.toLowerCase().includes(q) &&
        (f.species === "all" || a.species === f.species) &&
        (f.home === "all" || (f.home === "locals") === (a.ownerId === null)) &&
        (f.by === "everyone" || s.meetings.some((m) => m.animalId === a.id && friends.has(m.userId))),
    )
    .map(toAnimalCard)
    .sort((a, b) => b.ratings - a.ratings || a.name.localeCompare(b.name));
}

export async function getAnimal(slug: string) {
  const s = store();
  const found = s.animals.find((a) => a.slug === slug);
  if (!found) return null;
  const meetings = s.meetings.filter((m) => m.animalId === found.id).sort(byNewest);
  const latest = latestPerPerson(meetings);
  const counts = new Map<string, number>();
  for (const t of meetings.flatMap((m) => m.traits)) counts.set(t, (counts.get(t) ?? 0) + 1);
  return {
    animal: toAnimalCard(found),
    isOwner: found.ownerId === s.viewerId,
    claimed: s.claims.some((c) => c.animalId === found.id && c.claimantId === s.viewerId),
    reviews: meetings.filter((m) => m.review).map(toMeetingCard),
    histogram: histogram(latest.map((m) => m.rating)),
    traits: [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t),
    viewerRating: latest.find((m) => m.userId === s.viewerId)?.rating ?? 0,
  };
}

export async function getProfile(username: string) {
  const s = store();
  const who = s.people.find((p) => p.username === username);
  if (!who) return null;
  const diary = s.meetings.filter((m) => m.userId === who.id).sort(byNewest).map(toMeetingCard);
  // One entry per animal, using the latest meeting with each.
  const latest = new Map<string, MeetingCard>();
  for (const m of diary) if (!latest.has(m.animalId)) latest.set(m.animalId, m);
  const met = [...latest.values()];
  const isViewer = who.id === s.viewerId;
  const mine = new Map<string, number>();
  for (const m of s.meetings.filter((m) => m.userId === s.viewerId).sort(byNewest)) {
    if (!mine.has(m.animalId)) mine.set(m.animalId, m.rating);
  }
  return {
    person: who,
    isViewer,
    following: followedIds().has(who.id),
    stats: {
      animals: met.length,
      cats: met.filter((m) => m.animal.species === "cat").length,
      dogs: met.filter((m) => m.animal.species === "dog").length,
    },
    top: [...met].sort((a, b) => b.rating - a.rating).slice(0, 4).map((m) => m.animal),
    diary,
    histogram: histogram(met.map((m) => m.rating)),
    pets: s.animals.filter((a) => a.ownerId === who.id).map(toAnimalCard),
    bothMet: isViewer
      ? []
      : met.filter((m) => mine.has(m.animalId)).map((m) => ({ animal: m.animal, theirs: m.rating, yours: mine.get(m.animalId)! })),
  };
}
