import Link from "next/link";
import type { Notification } from "@/lib/data";
import { entryTime } from "@/lib/format";
import { Stars } from "./stars";
import { Avatar, Poster } from "./ui";
import styles from "./ui.module.css";

export function NotificationList({ list }: { list: Notification[] }) {
  if (!list.length) return <p className="soft">No notifications yet.</p>;
  return (
    <ul>
      {list.map((n) => (
        <li key={n.id}>
          <Link href={n.entry ? `/animals/${n.entry.animal.slug}` : `/u/${n.person.username}`}>
            {n.entry ? <span className={styles.mini}><Poster animal={n.entry.animal} /></span> : <Avatar person={n.person} size={42} />}
            <span className={styles.news}>
              <span><strong>{n.person.name}</strong> {n.entry ? <>{n.entry.reviewed ? "reviewed" : "rated"} <strong>{n.entry.animal.name}</strong></> : "followed you"}</span>
              <span className="muted">{n.entry && <Stars value={n.entry.rating} />}{entryTime(n)}</span>
            </span>
            {n.isNew && <span className={styles.fresh}>New</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
