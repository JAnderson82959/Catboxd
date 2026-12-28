import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/danger";
import { PetForm } from "@/components/pet-form";
import { Header } from "@/components/ui";
import { deleteAnimal } from "@/lib/actions";
import { getAnimal, requireViewer } from "@/lib/data";
import styles from "../../../pages.module.css";

export const metadata: Metadata = { title: "Edit your pet" };

export default async function EditPet({ params }: PageProps<"/animals/[slug]/edit">) {
  const { slug } = await params;
  await requireViewer(`/animals/${slug}/edit`);
  const found = await getAnimal(slug);
  if (!found?.isOwner) notFound();
  const { animal } = found;
  return (
    <>
      <Header log={false} />
      <main className="wrap page" style={{ gap: 36 }}>
        <div className={styles.logTitle}>
          <h1 className="title">Edit {animal.name}</h1>
          <Link href={`/animals/${slug}`} className="soft" style={{ paddingBlock: 10 }}>Cancel</Link>
        </div>
        <PetForm pet={animal} />
        <DeleteButton
          label={`Delete ${animal.name}`} action={deleteAnimal.bind(null, animal.id)}
          warning={`This removes ${animal.name}’s page and everyone’s ratings and reviews of them. It cannot be undone.`}
        />
      </main>
    </>
  );
}
