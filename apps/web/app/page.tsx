import Link from "next/link";
import { LikeButton } from "@/components/like";
import { CommentsLink } from "@/components/review";
import { ReviewText } from "@/components/review-text";
import { Stars } from "@/components/stars";
import { Avatar, EntryPoster, Header, Heading, Poster, ReviewPhoto, Tags } from "@/components/ui";
import { getFeed, getViewer } from "@/lib/data";
import { entryTime, plural } from "@/lib/format";
import styles from "./pages.module.css";

export default async function Feed() {
  const viewer = await getViewer();
  const { recent, reviews, popular, pets } = await getFeed();
  return (
    <>
      <Header />
      <main className="wrap page">
        {!viewer && (
          <section className={styles.welcome}>
            <h1>Rate and review your friends’ pets.</h1>
            <p className="soft">Add your own pets and see what your friends think of them.</p>
            <div><Link href="/signup" className="button">Create an account</Link></div>
          </section>
        )}
        <section className="section">
          <Heading as={viewer ? "h1" : "h2"} link={{ href: "/animals", label: "All pets" }}>{viewer ? "New from friends" : "Recent ratings"}</Heading>
          {!viewer && recent.length === 0 && <p className="soft">No ratings yet.</p>}
          {viewer && recent.length === 0 && <p className="soft">Pets rated by people you follow show up here. <Link href="/search" className="underline">Find friends</Link></p>}
          <ul className={styles.recent}>
            {recent.map((m) => (
              <li key={m.id}>
                <Link href={`/animals/${m.animal.slug}`} className={styles.titled}><EntryPoster entry={m} /><span className={styles.serif}>{m.animal.name}</span></Link>
                <Link href={`/u/${m.person.username}`} className={`${styles.row} ${styles.strong}`}>
                  <Avatar person={m.person} size={26} />{m.person.name}
                </Link>
                <span className={`${styles.row} ${styles.between} muted`}><Stars value={m.rating} />{entryTime(m)}</span>
              </li>
            ))}
          </ul>
        </section>
        <div className="columns">
          <section className="section">
            <Heading>{viewer ? "Reviews from friends" : "Recent reviews"}</Heading>
            {!viewer && reviews.length === 0 && <p className="soft">No reviews yet.</p>}
            {reviews.map((m) => (
              <article key={m.id} className={styles.article}>
                <Link href={`/animals/${m.animal.slug}`} className={styles.thumb} tabIndex={-1} aria-hidden><Poster animal={m.animal} /></Link>
                <div>
                  <h3><Link href={`/animals/${m.animal.slug}`}>{m.animal.name}</Link></h3>
                  <div className={styles.row}>
                    <Link href={`/u/${m.person.username}`} className={styles.strong}>{m.person.name}</Link><Stars value={m.rating} />
                  </div>
                  <ReviewText text={m.review} />
                  <ReviewPhoto review={m} />
                  <Tags tags={m.tags} />
                  <div className={styles.row}><LikeButton id={m.id} likes={m.likes} liked={m.likedByViewer} /><CommentsLink review={m} /></div>
                </div>
              </article>
            ))}
          </section>
          <aside className="stack">
            <section className="section">
              <Heading>Popular this week</Heading>
              <div className={styles.pair}>
                {popular.map(({ animal, count }) => (
                  <Link key={animal.id} href={`/animals/${animal.slug}`} className="muted"><Poster animal={animal} /><span className={styles.serif}>{animal.name}</span>{plural(count, "new rating")}</Link>
                ))}
              </div>
            </section>
            {viewer && <section className="section">
              <Heading link={{ href: "/animals/new", label: "Add a pet" }}>Your pets</Heading>
              {pets.length === 0 && <p className="soft">You have not added any pets.</p>}
              {pets.map(({ animal, count }) => (
                <Link key={animal.id} href={`/animals/${animal.slug}`} className={styles.pet}>
                  <span style={{ width: 72, flex: "none" }}><Poster animal={animal} /></span>
                  <span><span className={styles.serif}>{animal.name}</span><br /><span className="muted">{plural(count, "rating")} this week</span></span>
                </Link>
              ))}
            </section>}
          </aside>
        </div>
      </main>
    </>
  );
}
