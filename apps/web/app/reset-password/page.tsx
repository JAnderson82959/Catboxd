import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Field, Form } from "@/components/form";
import { Header } from "@/components/ui";
import { resetPassword } from "@/lib/auth-actions";
import { getViewer } from "@/lib/data";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPassword() {
  if (!(await getViewer())) redirect("/forgot");
  return (
    <>
      <Header log={false} />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Choose a new password</h1>
        <Form action={resetPassword} button="Save password">
          <Field name="password" label="New password" type="password" autoComplete="new-password" required hint="At least 8 characters." />
        </Form>
      </main>
    </>
  );
}
