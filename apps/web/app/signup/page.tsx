import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Header, Poster } from "@/components/ui";
import { getViewer, listAnimals } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUp() {
  if (await getViewer()) redirect("/");
  const { animals } = await listAnimals({ q: "", by: "everyone" }, 8);
  return (
    <>
      <Header />
      <div className={`wrap ${styles.signup}`}>
        <section>
          <h1>Rate every cat you meet</h1>
          <p className="soft" style={{ fontSize: "1.1875rem", maxWidth: "40ch" }}>Dogs too. Keep a diary, follow your friends, and let people rate your own.</p>
          <div className={styles.wall}>{animals.map((a) => <Link key={a.id} href={`/animals/${a.slug}`} aria-label={a.name}><Poster animal={a} /></Link>)}</div>
        </section>
        <main>
          <h2 style={{ fontSize: "1.875rem" }}>Create an account</h2>
          <AuthForm mode="signup" />
        </main>
      </div>
    </>
  );
}
