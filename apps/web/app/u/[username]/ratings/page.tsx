import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Stars } from "@/components/stars";
import { EntryPoster, Header, Heading } from "@/components/ui";
import { getPerson, listRatings, type RatingSort } from "@/lib/data";
import { plural, ratedOn } from "@/lib/format";
import styles from "../../../pages.module.css";

const PAGE = 60;
const MOST = 600;

/** The first direction is the one a sort starts with. */
const SORTS: Record<RatingSort, { label: string; directions: ["asc" | "desc", "asc" | "desc"]; asc: string; desc: string }> = {
  date: { label: "Date", directions: ["desc", "asc"], asc: "oldest first", desc: "newest first" },
  rating: { label: "Rating", directions: ["desc", "asc"], asc: "lowest first", desc: "highest first" },
  name: { label: "Name", directions: ["asc", "desc"], asc: "A to Z", desc: "Z to A" },
};
const KEYS = Object.keys(SORTS) as RatingSort[];

export async function generateMetadata({ params }: PageProps<"/u/[username]/ratings">): Promise<Metadata> {
  const person = await getPerson((await params).username);
  return person ? { title: `${person.name}’s ratings` } : {};
}

export default async function Ratings({ params, searchParams }: PageProps<"/u/[username]/ratings">) {
  const [{ username }, search] = await Promise.all([params, searchParams]);
  const person = await getPerson(username);
  if (!person) notFound();
  const sort = KEYS.find((k) => k === search.sort) ?? "date";
  const [first, second] = SORTS[sort].directions;
  const direction = search.order === second ? second : first;
  const show = Math.min(MOST, Math.max(PAGE, Math.floor(Number(search.show)) || PAGE));
  const { ratings, total } = await listRatings(person.id, sort, direction === "asc", show);
  const path = `/u/${person.username}/ratings`;
  return (
    <>
      <Header />
      <main className="wrap page" style={{ gap: 28 }}>
        <div className={styles.browseTop}>
          <h1 className={`title ${styles.ratingsOf}`}><Link href={`/u/${person.username}`}>{person.name}</Link>’s ratings</h1>
          {total > 1 && (
            <div role="group" aria-label="Sort by" className="segments">
              {KEYS.map((key) => {
                const { label, directions, ...say } = SORTS[key];
                const current = key === sort;
                // Choosing the current one again turns the list around.
                const next = current && direction === directions[0] ? directions[1] : directions[0];
                return (
                  <Link
                    key={key}
                    href={`${path}?sort=${key}&order=${next}`}
                    replace
                    scroll={false}
                    aria-current={current ? "true" : undefined}
                    aria-label={current ? `${label}, ${say[direction]}. Change to ${say[next]}` : `${label}, ${say[next]}`}
                    title={`${say[next][0].toUpperCase()}${say[next].slice(1)}`}
                  >
                    {label}{current && <span aria-hidden className={styles.arrow}>{direction === "asc" ? "↑" : "↓"}</span>}
                  </Link>
                );
              })}
            </div>
          )}
        </div>
        <section className="section">
          <Heading>{total ? plural(total, "pet") : "No ratings yet"}</Heading>
          <div className={styles.grid}>
            {ratings.map((m) => (
              <Link key={m.id} href={`/animals/${m.animal.slug}`}>
                <EntryPoster entry={m} />
                <span className={styles.serif}>{m.animal.name}</span>
                <span className={`${styles.row} ${styles.between} muted`}><Stars value={m.rating} />{ratedOn(m)}</span>
              </Link>
            ))}
          </div>
          {ratings.length < total && show < MOST && (
            <Link href={`${path}?sort=${sort}&order=${direction}&show=${show + PAGE}`} replace scroll={false} className="button quiet">Show more</Link>
          )}
        </section>
      </main>
    </>
  );
}
