import type { Metadata } from "next";
import Link from "next/link";
import { Form } from "@/components/form";
import { Header } from "@/components/ui";
import { confirmLink } from "@/lib/auth-actions";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Confirm", referrer: "no-referrer" };

const TITLES: Record<string, string> = {
  recovery: "Choose a new password",
  email_change: "Confirm your new email",
  email: "Confirm your email",
};

// Links in our emails open here. The link is only used up by pressing the
// button, because some email apps open every link to scan it.
export default async function Confirm({ searchParams }: PageProps<"/confirm">) {
  const { type, token_hash: token } = await searchParams;
  const title = typeof type === "string" && typeof token === "string" ? TITLES[type] : undefined;
  return (
    <>
      <Header log={false} />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">{title ?? "This link is not complete"}</h1>
        {title ? (
          <Form action={confirmLink} button="Continue" once>
            <input type="hidden" name="type" value={type} />
            <input type="hidden" name="token" value={token} />
          </Form>
        ) : (
          <p className="soft">Open it from the email again, or copy the whole address.</p>
        )}
        {type === "recovery" && <p className="soft"><Link href="/forgot" className="underline">Send a new link</Link></p>}
        {type === "email" && <p className="soft"><Link href="/confirm/resend" className="underline">Send a new link</Link></p>}
      </main>
    </>
  );
}
