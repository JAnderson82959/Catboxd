import { safePath } from "@catboxd/shared";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Header } from "@/components/ui";
import { getViewer } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Log in" };

export default async function LogIn({ searchParams }: PageProps<"/login">) {
  const next = safePath((await searchParams).next);
  if (await getViewer()) redirect(next);
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Log in</h1>
        <AuthForm mode="login" next={next} />
      </main>
    </>
  );
}
