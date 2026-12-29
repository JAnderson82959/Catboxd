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
          <div className={styles.wall}>{animals.map((a) => <Link key={a.id} href={`/animals/${a.slug}`} aria-label={a.name}><Poster animal={a} /></Link>)}</div>
        </section>
        <main>
          <p className={styles.line}>Rate and review your friends’ pets.</p>
          <h1 className="title">Create an account</h1>
          <AuthForm mode="signup" />
        </main>
      </div>
    </>
  );
}
