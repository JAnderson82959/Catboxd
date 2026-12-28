import "server-only";
import type { Animal, Meeting, Person } from "./types";

// Sample data held in memory until Supabase is connected. It resets whenever
// the server restarts. Only lib/data.ts and lib/actions.ts may import this.

export interface Store {
  viewerId: string;
  people: Person[];
  animals: Animal[];
  meetings: Meeting[];
  follows: { followerId: string; followedId: string }[];
  likes: { userId: string; meetingId: string }[];
  favorites: { userId: string; animalId: string }[]; // in the order chosen
  claims: { animalId: string; claimantId: string }[];
  nextId: number;
}

const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);

function seed(): Store {
  const people: Person[] = (
    [
      ["jo", "Jo Rivers", "Will cross the road for a cat."],
      ["priya", "Priya", "Late for everything. There was a cat."],
      ["marcus", "Marcus", "Mostly dogs. Making exceptions."],
      ["noor", "Noor", "Keeps treats in every coat."],
      ["theo", "Theo", "Has lost several socks."],
      ["hana", "Hana", "Lives with Miso, by his permission."],
      ["ellis", "Ellis", ""],
      ["ruth", "Ruth", ""],
      ["sam", "Sam", ""],
      ["victor", "Victor", ""],
    ] as const
  ).map(([id, name, bio]) => ({ id, username: id, name, bio }));

  const animal = (
    id: string,
    name: string,
    species: "cat" | "dog",
    owner: string | null,
    looks: string,
    about: string,
    extra: Partial<Animal> = {},
  ): Animal => ({
    id,
    slug: name.toLowerCase().replaceAll(" ", "-"),
    name,
    species,
    looks,
    about,
    area: "",
    ownerId: owner,
    addedBy: owner ?? "marcus",
    photo: `/samples/${id}.svg`,
    backdrop: null,
    ...extra,
  });
  const animals = [
    animal("miso", "Miso", "cat", "hana", "Orange tabby", "Professional napper. Will accept chin scratches, chicken, and nothing in between.", { backdrop: "/samples/backdrop-window.svg" }),
    animal("admiral", "Admiral Fluff", "cat", null, "White, long-haired, green eyes", "Inspects the boats every morning. Has never been seen to pay for fish.", { area: "Near the harbour", backdrop: "/samples/backdrop-harbour.svg" }),
    animal("biscuit", "Biscuit", "dog", "ellis", "Small and golden", "Believes every plate is a shared plate."),
    animal("dumpling", "Dumpling", "cat", "jo", "Grey tabby", "Round. Warm. Not to be rushed."),
    animal("pickle", "Pickle", "cat", null, "Siamese, blue eyes", "Lives behind the curtain at the launderette. Nobody has seen all of him.", { area: "Old town", addedBy: "jo" }),
    animal("waffles", "Waffles", "dog", "ruth", "White with brown patches", "Brings gifts. The gifts are socks."),
    animal("olive", "Olive", "cat", "sam", "Calico", "Watches from low places."),
    animal("beans", "Professor Beans", "cat", "victor", "Tuxedo", "Tenured. Office hours are 3am to 5am."),
  ];

  type Row = [who: string, animal: string, days: number, rating: number, review?: string];
  const rows: Row[] = [
    ["priya", "miso", 0, 5, "Fell asleep on my coat within a minute. I missed my train and regret nothing."],
    ["marcus", "beans", 0, 3.5, "Allowed exactly two pets, then filed a complaint. Distinguished. Would be judged again."],
    ["noor", "biscuit", 1, 4.5, "Leaned on me until I sat down. Then sat on me."],
    ["priya", "olive", 1, 4],
    ["theo", "waffles", 2, 5, "Brought me a sock. It was not my sock. A flawless opening act."],
    ["jo", "miso", 1, 5, "Met again, at Hana’s. He remembered my sandwich, not me."],
    ["jo", "pickle", 7, 3.5, "Hid, then did not."],
    ["theo", "miso", 9, 4, "Stole a prawn directly from my fork. One star off for the eye contact."],
    ["priya", "pickle", 14, 4.5],
    ["jo", "biscuit", 15, 4.5],
    ["noor", "miso", 22, 4.5, "Third meeting. He pretended not to know me, then sat on my foot for an hour."],
    ["jo", "admiral", 26, 4, "Let me walk beside him for one whole pier. I was not invited to speak."],
    ["jo", "waffles", 34, 5],
    ["priya", "miso", 36, 4.5],
    ["marcus", "admiral", 5, 3, "Took my chip, dropped it, looked at me as if I had done that."],
    ["noor", "dumpling", 3, 4.5, "Like holding a warm loaf that disapproves of you."],
    ["theo", "dumpling", 4, 4],
    ["jo", "beans", 49, 3],
    ["priya", "admiral", 50, 5, "Sat on my foot and faced the sea. We are both captains now."],
    ["priya", "waffles", 55, 4],
    ["jo", "olive", 57, 4.5],
    ["noor", "admiral", 6, 4],
    ["jo", "dumpling", 12, 5, "Mine, so I am biased. Still five stars."],
  ];
  const meetings = rows.map(
    ([userId, animalId, days, rating, review = ""], i): Meeting => ({
      id: `m${i}`, userId, animalId, metOn: daysAgo(days), rating, review, photo: null, createdAt: -i,
    }),
  );
  return {
    viewerId: "jo",
    people,
    animals,
    meetings,
    follows: ["priya", "marcus", "noor", "theo"].map((followedId) => ({ followerId: "jo", followedId })),
    likes: [["priya", "m1"], ["noor", "m0"], ["theo", "m0"], ["hana", "m0"], ["jo", "m4"], ["priya", "m4"]].map(([userId, meetingId]) => ({ userId, meetingId })),
    favorites: [["jo", "miso"], ["jo", "waffles"], ["jo", "admiral"], ["priya", "admiral"], ["priya", "miso"], ["priya", "pickle"], ["noor", "miso"], ["noor", "dumpling"], ["theo", "waffles"]].map(([userId, animalId]) => ({ userId, animalId })),
    claims: [],
    nextId: 1,
  };
}

// Kept on globalThis so edits survive hot reloads while developing.
const holder = globalThis as typeof globalThis & { __catboxd?: Store };
export const store = (): Store => (holder.__catboxd ??= seed());
