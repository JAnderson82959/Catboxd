import Link from "next/link";
import { redirect } from "next/navigation";
import { LikeButton } from "@/components/like";
import { Stars } from "@/components/stars";
import { Avatar, Header, Heading, Poster } from "@/components/ui";
import { getFeed, getViewer } from "@/lib/data";
import { plural, relativeDay } from "@/lib/format";
import styles from "./pages.module.css";

export default async function Feed() {
  if (!(await getViewer())) redirect("/signup");
  const { recent, reviews, popular, pets } = await getFeed();
  return (
    <>
      <Header />
      <main className="wrap page">
        <section className="section">
          <Heading as="h1" link={{ href: "/animals", label: "All pets" }}>New from friends</Heading>
          {recent.length === 0 && <p className="soft">Follow a few people and the pets they meet will show up here. <Link href="/search" className="underline">Find friends</Link></p>}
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
            <Heading>Reviews from friends</Heading>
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
            <section className="section">
              <Heading link={{ href: "/animals/new", label: "Add a pet" }}>Your pets</Heading>
              {pets.length === 0 && <p className="soft">You have not added any pets.</p>}
              {pets.map(({ animal, count }) => (
                <Link key={animal.id} href={`/animals/${animal.slug}`} className={styles.pet}>
                  <span style={{ width: 72, flex: "none" }}><Poster animal={animal} /></span>
                  <span><span className={styles.serif}>{animal.name}</span><br /><span className="muted">{plural(count, "rating")} this week</span></span>
                </Link>
              ))}
            </section>
          </aside>
        </div>
      </main>
    </>
  );
}
