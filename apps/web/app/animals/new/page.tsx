import type { Metadata } from "next";
import { Header } from "@/components/ui";
import { AddAnimalForm } from "./form";

export const metadata: Metadata = { title: "Add an animal" };

export default function AddAnimal() {
  return (
    <>
      <Header />
      <main className="wrap page" style={{ gap: 36 }}>
        <h1 className="title">Add an animal</h1>
        <AddAnimalForm />
      </main>
    </>
  );
}
