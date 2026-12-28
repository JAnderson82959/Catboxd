import type { Species, Trait } from "@catboxd/shared";

export interface Person {
  id: string;
  username: string;
  name: string;
  bio: string;
}
export interface Animal {
  id: string;
  slug: string;
  name: string;
  species: Species;
  looks: string;
  about: string;
  area: string;
  ownerId: string | null; // null means a local: no known owner
  addedBy: string;
  photo: string | null;
  backdrop: string | null;
}
export interface Meeting {
  id: string;
  userId: string;
  animalId: string;
  metOn: string;
  rating: number;
  review: string;
  traits: Trait[];
  photo: string | null;
  createdAt: number;
}
