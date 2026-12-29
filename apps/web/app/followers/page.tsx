import type { Metadata } from "next";
import { PersonList } from "@/components/person-list";
import { Header } from "@/components/ui";
import { getFollowers, requireViewer } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Your followers" };

export default async function Followers() {
  await requireViewer("/followers");
  const people = await getFollowers();
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Your followers</h1>
        {people.length === 0 && <p className="soft">Nobody follows you yet.</p>}
        <PersonList people={people} />
      </main>
    </>
  );
}
