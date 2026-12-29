import type { Metadata } from "next";
import Link from "next/link";
import { PersonList } from "@/components/person-list";
import { Header } from "@/components/ui";
import { getFollowing, requireViewer } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Following" };

export default async function Following() {
  await requireViewer("/following");
  const people = await getFollowing();
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Following</h1>
        {people.length === 0 && <p className="soft">You don’t follow anyone yet. <Link href="/search" className="underline">Find friends</Link></p>}
        <PersonList people={people} />
      </main>
    </>
  );
}
