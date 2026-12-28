import type { Metadata } from "next";
import Link from "next/link";
import { AnimalList } from "@/components/animal-list";
import { SearchBox } from "@/components/search-box";
import { Avatar, Header, Heading } from "@/components/ui";
import { toggleFollow } from "@/lib/actions";
import { listAnimals, searchPeople } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Search" };

export default async function Search({ searchParams }: PageProps<"/search">) {
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim() : "";
  const [people, { animals }] = q
    ? await Promise.all([searchPeople(q), listAnimals({ q, by: "everyone" }, 20)])
    : [[], { animals: [] }];
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 32 }}>
        <h1 className="title">Search</h1>
        <SearchBox action="/search" label="Find people and pets" q={q} />
        {q && !people.length && !animals.length && <p className="soft" role="status">Nothing found for “{q}”.</p>}
        {people.length > 0 && (
          <section className="section">
            <Heading>People</Heading>
            <ul className={styles.results}>
              {people.map(({ person, following, isViewer }) => (
                <li key={person.id}>
                  <Link href={`/u/${person.username}`}>
                    <Avatar person={person} size={48} />
                    <span className={styles.what}><span className={styles.serif}>{person.name}</span><span className="muted">@{person.username}</span></span>
                  </Link>
                  {!isViewer && (
                    <form action={toggleFollow.bind(null, person.id)}>
                      <button aria-pressed={following} aria-label={`${following ? "Following" : "Follow"} ${person.name}`} className={`button ${following ? "quiet" : ""}`} style={{ minWidth: 104 }}>
                        {following ? "Following" : "Follow"}
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
        {animals.length > 0 && <section className="section"><Heading>Pets</Heading><AnimalList animals={animals} /></section>}
      </main>
    </>
  );
}
