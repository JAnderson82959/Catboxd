import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LikeButton } from "@/components/like";
import { Stars } from "@/components/stars";
import { RatePanel } from "@/components/rating";
import { Avatar, AverageStars, Header, Heading, Poster, RatingsChart } from "@/components/ui";
import { claimAnimal, toggleFavorite } from "@/lib/actions";
import { getAnimal } from "@/lib/data";
import { plural, shortDate } from "@/lib/format";
import styles from "../../pages.module.css";

export async function generateMetadata({ params }: PageProps<"/animals/[slug]">): Promise<Metadata> {
  const found = await getAnimal((await params).slug);
  return found ? { title: found.animal.name, description: found.animal.about } : {};
}

export default async function AnimalPage({ params }: PageProps<"/animals/[slug]">) {
  const found = await getAnimal((await params).slug);
  if (!found) notFound();
  const { animal, isOwner, claimed, reviews, histogram, favorite, favoritesFull, viewerRating } = found;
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
        <div className={styles.animalPoster}><Poster animal={animal} /></div>
        <div className={styles.animalMain}>
          <div className={styles.intro}>
            <h1>{animal.name}</h1>
            <p className="soft">
              {animal.looks && `${animal.looks}. `}
              {animal.owner ? (
                <>Lives with <Link href={`/u/${animal.owner.username}`} style={{ textDecoration: "underline", fontWeight: 600 }}>{isOwner ? "you" : animal.owner.name}</Link></>
              ) : (
                <>A local{animal.area && `. ${animal.area}`}</>
              )}
            </p>
            {animal.about && <p className={styles.about}>{animal.about}</p>}
          </div>
          {!animal.owner && (
            <section className={`panel ${styles.claim}`}>
              <div>
                <h2>Is this your {animal.species}?</h2>
                <p className="soft">
                  {claimed
                    ? "Claim sent. The person who added this page will check it."
                    : "Claim the page and your name goes on it. Everything people have written stays."}
                </p>
              </div>
              {!claimed && <form action={claimAnimal.bind(null, animal.id)}><button className="button quiet">Claim this page</button></form>}
            </section>
          )}
          <section className="section">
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
                  <p className="review">{m.review}</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {m.photo && <img src={m.photo} alt={`${animal.name}, photographed by ${m.person.name}`} style={{ maxHeight: 280, borderRadius: 4, alignSelf: "flex-start" }} />}
                  <LikeButton id={m.id} likes={m.likes} liked={m.likedByViewer} />
                </div>
              </article>
            ))}
          </section>
        </div>
        <aside className={styles.animalSide}>
          <div className={`panel ${styles.rate}`}>
            <h2>Rate {animal.name}</h2>
            <RatePanel key={viewerRating} slug={animal.slug} initial={viewerRating} />
            <form action={toggleFavorite.bind(null, animal.id)} style={{ width: "100%" }}>
              <button className="button quiet" aria-pressed={favorite} disabled={favoritesFull && !favorite} style={{ width: "100%" }}>
                {favorite ? "Remove from favorites" : "Add to favorites"}
              </button>
            </form>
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
        </aside>
      </main>
    </div>
  );
}
