import type { Metadata } from "next";
import Link from "next/link";
import { MarkSeen, NewLabel } from "@/components/seen";
import { Stars } from "@/components/stars";
import { Header, Poster } from "@/components/ui";
import { getNotifications, requireViewer } from "@/lib/data";
import { relativeDay } from "@/lib/format";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Notifications" };

export default async function Notifications() {
  await requireViewer("/notifications");
  const list = await getNotifications();
  return (
    <>
      <Header />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Notifications</h1>
        {list.length === 0 && <p className="soft">No notifications yet.</p>}
        {list[0]?.isNew && <MarkSeen until={list[0].createdAt} />}
        <ul className={styles.results}>
          {list.map((n) => (
            <li key={n.id}>
              <Link href={`/animals/${n.animal.slug}`}>
                <span className={styles.small}><Poster animal={n.animal} /></span>
                <span className={styles.what} style={{ gap: 6 }}>
                  <span style={{ overflowWrap: "anywhere" }}><strong>{n.person.name}</strong> {n.reviewed ? "reviewed" : "rated"} <strong>{n.animal.name}</strong></span>
                  <span className={`${styles.row} muted`}><Stars value={n.rating} />{relativeDay(n.metOn)}</span>
                </span>
                <NewLabel isNew={n.isNew} className={styles.fresh} />
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
