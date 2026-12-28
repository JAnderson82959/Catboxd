import type { Metadata } from "next";
import Link from "next/link";
import { Field, Form } from "@/components/form";
import { Header } from "@/components/ui";
import { sendReset } from "@/lib/auth-actions";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Forgot your password" };

export default function Forgot() {
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Forgot your password?</h1>
        <p className="soft">We’ll email you a link to choose a new one.</p>
        <Form action={sendReset} button="Send the link">
          <Field name="email" label="Email" type="email" autoComplete="email" required />
        </Form>
        <p className="soft"><Link href="/login" className="underline">Back to log in</Link></p>
      </main>
    </>
  );
}
