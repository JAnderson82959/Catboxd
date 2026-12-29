import type { Metadata } from "next";
import { Form } from "@/components/form";
import { Header } from "@/components/ui";
import { turnOffPetEmails } from "@/lib/notification-actions";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Turn off emails", referrer: "no-referrer" };

// Nothing changes until the button is pressed, because some email apps open
// every link to scan it.
export default async function EmailsOff({ searchParams }: PageProps<"/emails-off">) {
  const { token } = await searchParams;
  const complete = typeof token === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(token);
  return (
    <>
      <Header log={false} />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">{complete ? "Turn off emails" : "This link is not complete"}</h1>
        {complete ? (
          <>
            <p className="soft">This stops emails about people rating and reviewing your pets.</p>
            <Form action={turnOffPetEmails} button="Turn off emails" once>
              <input type="hidden" name="token" value={token} />
            </Form>
          </>
        ) : (
          <p className="soft">Open it from the email again, or copy the whole address.</p>
        )}
      </main>
    </>
  );
}
