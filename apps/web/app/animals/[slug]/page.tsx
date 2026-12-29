import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Gallery } from "@/components/gallery";
import { LikeButton } from "@/components/like";
import { ReviewText } from "@/components/review-text";
import { Stars } from "@/components/stars";
import { Avatar, AverageStars, Header, Heading, Poster, RatingsChart, ReviewPhoto, Tags } from "@/components/ui";
import { toggleFavorite } from "@/lib/actions";
import { getAnimal, type FriendRating } from "@/lib/data";
import { plural, shortDate } from "@/lib/format";
import styles from "../../pages.module.css";

export async function generateMetadata({ params }: PageProps<"/animals/[slug]">): Promise<Metadata> {
  const found = await getAnimal((await params).slug);
  if (!found) return {};
  const { name, about, average, ratings } = found.animal;
  const rated = average === null ? "Not rated yet." : `${average.toFixed(1)} stars from ${plural(ratings, "rating")}.`;
  return { title: name, description: `${rated} ${about}`.trim() };
}

const FRIENDS_SHOWN = 8;
const FriendRatings = ({ list }: { list: FriendRating[] }) => (
  <ul className={styles.friends}>
    {list.map(({ person, rating }) => (
      <li key={person.id}>
        <Link href={`/u/${person.username}`}><Avatar person={person} /><span>{person.name}</span></Link>
        <Stars value={rating} />
      </li>
    ))}
  </ul>
);

export default async function AnimalPage({ params }: PageProps<"/animals/[slug]">) {
  const found = await getAnimal((await params).slug);
  if (!found) notFound();
  const { animal, isOwner, reviews, histogram, friends, gallery, favorite, favoritesFull, signedIn, viewerId } = found;
  const photo = animal.photo?.endsWith(".svg") ? null : animal.photo;
  const backdrop = animal.backdrop ?? photo;
  return (
    <div className={backdrop ? "" : styles.plain} style={{ position: "relative" }}>
      {backdrop && (
        <div aria-hidden className={`${styles.backdrop} ${animal.backdrop ? "" : styles.blur}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={backdrop} alt="" />
        </div>
      )}
      <Header />
      <main className={`wrap ${styles.animal}`} style={backdrop ? { paddingTop: 174 } : undefined}>
        <div className={styles.animalPoster}>
          <Gallery main={animal.photo} gallery={gallery} name={animal.name} animalId={animal.id} viewerId={viewerId} isOwner={isOwner}>
            <Poster animal={animal} />
          </Gallery>
        </div>
        <div className={styles.intro}>
          <h1>{animal.name}</h1>
          <p className="soft">
            {animal.looks && `${animal.looks}. `}
            Lives with <Link href={`/u/${animal.owner.username}`} style={{ textDecoration: "underline", fontWeight: 600 }}>{isOwner ? "you" : animal.owner.name}</Link>
          </p>
          {isOwner && (
            <div className={styles.filters}>
              <Link href={`/animals/${animal.slug}/edit`} className="button quiet">Edit</Link>
              <Link href={`/animals/${animal.slug}/photos`} className="button quiet">{gallery.length ? "Edit photos" : "Add photos"}</Link>
            </div>
          )}
          {animal.about && <p className={styles.about}>{animal.about}</p>}
        </div>
        <section className={`section ${styles.animalReviews}`}>
          <Heading>Reviews</Heading>
          {reviews.length === 0 && <p className="soft">No reviews yet.</p>}
          {reviews.map((m) => (
            <article key={m.id} className={styles.article} style={{ gap: 14 }}>
              <Avatar person={m.person} size={40} />
              <div>
                <div className={styles.row}>
                  <Link href={`/u/${m.person.username}`} className={styles.strong}>{m.person.name}</Link>
                  <Stars value={m.rating} /><span className="muted">{m.userId === animal.ownerId ? "Owner, " : "Met "}{shortDate(m.metOn)}</span>
                </div>
                <ReviewText text={m.review} />
                <ReviewPhoto review={m} />
                <Tags tags={m.tags} />
                <div className={styles.row}>
                  <LikeButton id={m.id} likes={m.likes} liked={m.likedByViewer} />
                  {m.userId === viewerId && <Link href={`/animals/${animal.slug}/log/${m.id}`} className={`muted ${styles.edit}`}>Edit</Link>}
                  {signedIn && m.userId !== viewerId && <Link href={`/report?kind=review&id=${m.id}`} className={`muted ${styles.edit}`}>Report</Link>}
                </div>
              </div>
            </article>
          ))}
        </section>
        <aside className={styles.animalSide}>
          <div className={`panel ${styles.rate}`}>
            <h2>Rate {animal.name}</h2>
            <Link href={`/animals/${animal.slug}/log`} className="button" style={{ width: "100%" }}>{signedIn ? "Log or review" : "Log in to review"}</Link>
            {signedIn && (
              <form action={toggleFavorite.bind(null, animal.id)} style={{ width: "100%" }}>
                <button className="button quiet" aria-pressed={favorite} disabled={favoritesFull && !favorite} style={{ width: "100%" }}>
                  {favorite ? "Remove from favorites" : "Add to favorites"}
                </button>
              </form>
            )}
            {favoritesFull && !favorite && <p className="muted">You already have three favorites. Remove one to add another.</p>}
          </div>
          <section className="section">
            <Heading>Ratings</Heading>
            <RatingsChart counts={histogram} />
            {animal.average !== null && (
              <div className={styles.average}>
                <strong>{animal.average.toFixed(1)}</strong>
                <div><AverageStars average={animal.average} width={90} /><span className="muted">{plural(animal.ratings, "rating")}</span></div>
              </div>
            )}
          </section>
          {friends.length > 0 && (
            <section className="section" style={{ gap: 8 }}>
              <Heading>Ratings from friends</Heading>
              <FriendRatings list={friends.slice(0, FRIENDS_SHOWN)} />
              {friends.length > FRIENDS_SHOWN && (
                <details>
                  <summary className={`muted ${styles.edit}`}>{friends.length - FRIENDS_SHOWN} more</summary>
                  <FriendRatings list={friends.slice(FRIENDS_SHOWN)} />
                </details>
              )}
            </section>
          )}
        </aside>
        {signedIn && !isOwner && <p className={styles.animalReport}><Link href={`/report?kind=pet&id=${animal.id}`} className={`muted ${styles.edit}`}>Report this page</Link></p>}
      </main>
    </div>
  );
}
