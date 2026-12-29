import type { Metadata } from "next";
import Link from "next/link";
import { AverageStars, Header, Heading, Poster } from "@/components/ui";
import { getViewer, listAnimals } from "@/lib/data";
import { plural } from "@/lib/format";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Pets" };

const PAGE = 60;
const MOST = 600;

export default async function Browse({ searchParams }: PageProps<"/animals">) {
  const params = await searchParams;
  const signedIn = (await getViewer()) !== null;
  const friends = signedIn && params.by === "friends";
  const show = Math.min(MOST, Math.max(PAGE, Number(params.show) || PAGE));
  const { animals, total } = await listAnimals({ q: "", by: friends ? "friends" : "everyone" }, show);
  return (
    <>
      <Header />
      <main className="wrap page" style={{ gap: 28 }}>
        <div className={styles.browseTop}>
          <h1 className="title">Pets</h1>
          {signedIn && (
            <div role="group" aria-label="Rated by" className="segments">
              <Link href="/animals" scroll={false} aria-current={friends ? undefined : "true"}>Everyone</Link>
              <Link href="/animals?by=friends" scroll={false} aria-current={friends ? "true" : undefined}>Friends</Link>
            </div>
          )}
        </div>
        <section className="section">
          <Heading link={{ href: "/animals/new", label: "Add a pet" }}>
            {total || !friends ? plural(total, "pet") : "Your friends have not rated any yet"}
          </Heading>
          <div className={styles.grid}>
            {animals.map((a) => (
              <Link key={a.id} href={`/animals/${a.slug}`}>
                <Poster animal={a} />
                <span className={styles.serif}>{a.name}</span>
                <span className={`${styles.row} muted`}><AverageStars average={a.average} />{a.ratings ? plural(a.ratings, "rating") : "Not rated yet"}</span>
                <span>Lives with {a.owner.name}</span>
              </Link>
            ))}
          </div>
          {animals.length < total && show < MOST && (
            <Link href={`/animals?${friends ? "by=friends&" : ""}show=${show + PAGE}`} scroll={false} className="button quiet">Show more</Link>
          )}
        </section>
      </main>
    </>
  );
}
