export interface Person {
  id: string;
  username: string;
  name: string;
  bio: string;
  photo: string | null;
}
export interface Animal {
  id: string;
  slug: string;
  name: string;
  looks: string;
  about: string;
  ownerId: string;
  photo: string | null;
  backdrop: string | null;
}
export interface Meeting {
  id: string;
  userId: string;
  animalId: string;
  metOn: string;
  createdAt: string;
  rating: number;
  review: string;
  tags: string[];
  /** It has text, a photo or tags. Otherwise it is only a rating. */
  isReview: boolean;
  photo: string | null;
}
