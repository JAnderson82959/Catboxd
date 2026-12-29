import type { Metadata } from "next";
import Link from "next/link";
import { AnimalList } from "@/components/animal-list";
import { SearchBox } from "@/components/search-box";
import { Header, Heading } from "@/components/ui";
import { listPetsToLog, requireViewer } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Log a pet" };

export default async function PickAnimal({ searchParams }: PageProps<"/log">) {
  await requireViewer("/log");
  const { q: raw } = await searchParams;
  const q = typeof raw === "string" ? raw.trim() : "";
  const { friends, others } = await listPetsToLog(q);
  return (
    <>
      <Header log={false} />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Log a pet</h1>
        <SearchBox action="/log" label="Find a pet" q={q} />
        {friends.length > 0 && <section className="section"><Heading>Friends’ pets</Heading><AnimalList animals={friends} to="/log" /></section>}
        {others.length > 0 && (
          <section className="section">
            {friends.length > 0 && <Heading>More pets</Heading>}
            <AnimalList animals={others} to="/log" />
          </section>
        )}
        {!friends.length && !others.length && <p className="soft" role="status">{q ? `Nothing found for “${q}”.` : "No pets yet."}</p>}
        <p className="soft"><Link href="/animals/new" className="underline">Add a pet</Link></p>
      </main>
    </>
  );
}
