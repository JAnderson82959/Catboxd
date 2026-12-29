import type { Metadata } from "next";
import Link from "next/link";
import { Field, Form } from "@/components/form";
import { Header } from "@/components/ui";
import { resendConfirmation } from "@/lib/auth-actions";
import styles from "../../pages.module.css";

export const metadata: Metadata = { title: "Confirm your email" };

export default function Resend() {
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Confirm your email</h1>
        <p className="soft">We’ll email you a new link to finish signing up.</p>
        <Form action={resendConfirmation} button="Send the link">
          <Field name="email" label="Email" type="email" autoComplete="email" required />
        </Form>
        <p className="soft"><Link href="/login" className="underline">Back to log in</Link></p>
      </main>
    </>
  );
}
