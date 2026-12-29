import { parseTags } from "@catboxd/shared";
import type { Metadata } from "next";
import { AnimalList } from "@/components/animal-list";
import { PersonList } from "@/components/person-list";
import { SearchBox } from "@/components/search-box";
import { Header, Heading } from "@/components/ui";
import { listAnimals, listTagged, searchPeople } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Search" };

export default async function Search({ searchParams }: PageProps<"/search">) {
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim() : "";
  const [tag] = parseTags(q);
  const [people, { animals }, tagged] = q
    ? await Promise.all([searchPeople(q), listAnimals({ q, by: "everyone" }, 20), listTagged(tag)])
    : [[], { animals: [] }, []];
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 32 }}>
        <h1 className="title">Search</h1>
        <SearchBox action="/search" label="Find people and pets" q={q} />
        {q && !people.length && !animals.length && !tagged.length && <p className="soft" role="status">Nothing found for “{q}”.</p>}
        {people.length > 0 && (
          <section className="section">
            <Heading>People</Heading>
            <PersonList people={people} />
          </section>
        )}
        {animals.length > 0 && <section className="section"><Heading>Pets</Heading><AnimalList animals={animals} /></section>}
        {tagged.length > 0 && <section className="section"><Heading>Tagged “{tag}”</Heading><AnimalList animals={tagged} /></section>}
      </main>
    </>
  );
}
