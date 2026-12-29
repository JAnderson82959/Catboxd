import Link from "next/link";
import type { Notification } from "@/lib/data";
import { relativeDay } from "@/lib/format";
import { Stars } from "./stars";
import { Poster } from "./ui";
import styles from "./ui.module.css";

export function NotificationList({ list }: { list: Notification[] }) {
  if (!list.length) return <p className="soft">No notifications yet.</p>;
  return (
    <ul>
      {list.map((n) => (
        <li key={n.id}>
          <Link href={`/animals/${n.animal.slug}`}>
            <span className={styles.mini}><Poster animal={n.animal} /></span>
            <span className={styles.news}>
              <span><strong>{n.person.name}</strong> {n.reviewed ? "reviewed" : "rated"} <strong>{n.animal.name}</strong></span>
              <span className="muted"><Stars value={n.rating} />{relativeDay(n.metOn)}</span>
            </span>
            {n.isNew && <span className={styles.fresh}>New</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
