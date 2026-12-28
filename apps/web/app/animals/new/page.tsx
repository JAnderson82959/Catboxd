import type { Metadata } from "next";
import { PetForm } from "@/components/pet-form";
import { Header } from "@/components/ui";
import { requireViewer } from "@/lib/data";

export const metadata: Metadata = { title: "Add a pet" };

export default async function AddAnimal() {
  await requireViewer("/animals/new");
  return (
    <>
      <Header log={false} />
      <main className="wrap page" style={{ gap: 36 }}>
        <h1 className="title">Add a pet</h1>
        <PetForm />
      </main>
    </>
  );
}
