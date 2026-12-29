import Link from "next/link";
import { LikeButton } from "@/components/like";
import { Stars } from "@/components/stars";
import { Avatar, Header, Heading, Poster } from "@/components/ui";
import { getFeed, getViewer } from "@/lib/data";
import { plural, relativeDay } from "@/lib/format";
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
            <h1>Rate every cat you meet</h1>
            <p className="soft">Dogs too. Keep a diary, follow your friends, and let people rate your own.</p>
            <div><Link href="/signup" className="button">Create an account</Link></div>
          </section>
        )}
        <section className="section">
          <Heading as={viewer ? "h1" : "h2"} link={{ href: "/animals", label: "All pets" }}>{viewer ? "New from friends" : "Recently met"}</Heading>
          {!viewer && recent.length === 0 && <p className="soft">Nobody has met any pets yet.</p>}
          {viewer && recent.length === 0 && <p className="soft">Follow a few people and the pets they meet will show up here. <Link href="/search" className="underline">Find friends</Link></p>}
          <ul className={styles.recent}>
            {recent.map((m) => (
              <li key={m.id}>
                <Link href={`/animals/${m.animal.slug}`} className={styles.titled}><Poster animal={m.animal} /><span className={styles.serif}>{m.animal.name}</span></Link>
                <Link href={`/u/${m.person.username}`} className={`${styles.row} ${styles.strong}`}>
                  <Avatar person={m.person} size={26} />{m.person.name}
                </Link>
                <span className={`${styles.row} ${styles.between} muted`}><Stars value={m.rating} />{relativeDay(m.metOn)}</span>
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
                  <p className="review">{m.review}</p>
                  <LikeButton id={m.id} likes={m.likes} liked={m.likedByViewer} />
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
