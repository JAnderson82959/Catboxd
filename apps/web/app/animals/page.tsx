import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { AverageStars, Header, Heading, Poster } from "@/components/ui";
import { listAnimals, type AnimalFilters } from "@/lib/data";
import { plural } from "@/lib/format";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Animals" };

const GROUPS = {
  by: { label: "Rated by", options: { everyone: "Everyone", friends: "Friends" } },
  species: { label: "Species", options: { all: "All", cat: "Cats", dog: "Dogs" } },
  home: { label: "Home", options: { all: "Pets and locals", pets: "Pets", locals: "Locals" } },
} as const;
type Group = keyof typeof GROUPS;

export default async function Browse({ searchParams }: PageProps<"/animals">) {
  const params = await searchParams;
  const pick = <K extends Group>(key: K): AnimalFilters[K] => {
    const options = Object.keys(GROUPS[key].options);
    return (options.includes(String(params[key])) ? params[key] : options[0]) as AnimalFilters[K];
  };
  const filters: AnimalFilters = {
    q: typeof params.q === "string" ? params.q.trim() : "",
    by: pick("by"),
    species: pick("species"),
    home: pick("home"),
  };
  const animals = await listAnimals(filters);
  const defaults = (key: Group) => Object.keys(GROUPS[key].options)[0];
  const active = (Object.keys(GROUPS) as Group[]).filter((k) => filters[k] !== defaults(k));
  const hrefWith = (key: Group, value: string) => {
    const next = new URLSearchParams(filters.q ? { q: filters.q } : {});
    for (const k of Object.keys(GROUPS) as Group[]) {
      const v = k === key ? value : filters[k];
      if (v !== defaults(k)) next.set(k, v);
    }
    return next.size ? `/animals?${next}` : "/animals";
  };
  return (
    <>
      <Header />
      <main className="wrap page" style={{ gap: 28 }}>
        <div className={styles.browseTop}>
          <h1 className="title">Animals</h1>
          <Form action="/animals" className={styles.search} role="search">
            {active.map((k) => <input key={k} type="hidden" name={k} value={filters[k]} />)}
            <input key={filters.q} type="search" name="q" defaultValue={filters.q} aria-label="Search by name" placeholder="Search by name" className="input" />
          </Form>
        </div>
        <div className={styles.filters}>
          {(Object.keys(GROUPS) as Group[]).map((key) => (
            <div key={key} role="group" aria-label={GROUPS[key].label} className="segments">
              {Object.entries(GROUPS[key].options).map(([value, label]) => (
                <Link key={value} href={hrefWith(key, value)} scroll={false} aria-current={filters[key] === value ? "true" : undefined}>{label}</Link>
              ))}
            </div>
          ))}
        </div>
        <section className="section">
          <Heading link={{ href: "/animals/new", label: "Add an animal" }}>
            {animals.length ? plural(animals.length, "animal") : "Nobody matches that"}
          </Heading>
          <div className={styles.grid}>
            {animals.map((a) => (
              <Link key={a.id} href={`/animals/${a.slug}`}>
                <Poster animal={a} />
                <span className={`${styles.row} muted`}><AverageStars average={a.average} />{a.ratings ? plural(a.ratings, "rating") : "Not rated yet"}</span>
                <span>{a.owner ? `Lives with ${a.owner.name}` : "Local"}</span>
              </Link>
            ))}
          </div>
        </section>
      </main>
    </>
  );
}
