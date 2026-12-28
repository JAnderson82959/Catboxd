import { isValidRating } from "@catboxd/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Poster } from "@/components/ui";
import { getAnimal, requireViewer } from "@/lib/data";
import styles from "../../../pages.module.css";
import { LogForm } from "./form";

export const metadata: Metadata = { title: "Log a pet" };

export default async function LogPage({ params, searchParams }: PageProps<"/animals/[slug]/log">) {
  const { slug } = await params;
  await requireViewer(`/animals/${slug}`);
  const found = await getAnimal(slug);
  if (!found) notFound();
  const wanted = Number((await searchParams).rating);
  return (
    <main className={`page ${styles.log}`} style={{ gap: 20 }}>
      <div className={styles.logTitle}>
        <h1>Rate {found.animal.name}</h1>
        <Link href={`/animals/${found.animal.slug}`} className="soft" style={{ paddingBlock: 10 }}>Cancel</Link>
      </div>
      <LogForm animalId={found.animal.id} rating={isValidRating(wanted) ? wanted : 0} poster={<Poster animal={found.animal} />} />
    </main>
  );
}
