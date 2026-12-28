import type { Metadata } from "next";
import Link from "next/link";
import { Poster } from "@/components/ui";
import { listAnimals } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUp() {
  const animals = await listAnimals({ q: "", by: "everyone", species: "all", home: "all" });
  return (
    <div className={`wrap ${styles.signup}`}>
      <section>
        <h1>Rate every cat you meet</h1>
        <p className="soft" style={{ fontSize: "1.1875rem", maxWidth: "40ch" }}>Dogs too. Keep a diary, follow your friends, and let people rate your own.</p>
        <div className={styles.wall}>{animals.slice(0, 8).map((a) => <Poster key={a.id} animal={a} />)}</div>
      </section>
      <main>
        <h2 style={{ fontSize: "1.875rem" }}>Create an account</h2>
        {/* Turned on when Supabase accounts are connected. */}
        <p className="panel soft">
          Accounts are not connected yet. You are browsing as Jo Rivers, a sample member. <Link href="/" style={{ textDecoration: "underline" }}>Go to the feed</Link>
        </p>
        <fieldset disabled className="section">
          <div className="field"><label htmlFor="username">Username</label><input id="username" type="text" autoComplete="username" className="input" /></div>
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" className="input" /></div>
          <div className="field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="new-password" className="input" /></div>
          <button type="button" className="button">Create account</button>
        </fieldset>
      </main>
    </div>
  );
}
