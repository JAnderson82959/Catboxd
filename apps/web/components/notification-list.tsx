import Link from "next/link";
import type { Notification } from "@/lib/data";
import { entryTime } from "@/lib/format";
import { Stars } from "./stars";
import { Avatar, Poster } from "./ui";
import styles from "./ui.module.css";

const about = (n: Notification) => (n.entry ?? n.comment)?.animal;
/** Whose review a comment is on. */
const whose = ({ comment, person }: Notification) =>
  comment!.onYours ? "your" : comment!.writer.id === person.id ? "their" : `${comment!.writer.name}’s`;

export function NotificationList({ list }: { list: Notification[] }) {
  if (!list.length) return <p className="soft">No notifications yet.</p>;
  return (
    <ul>
      {list.map((n) => (
        <li key={n.id}>
          <Link href={n.entry ? `/animals/${n.entry.animal.slug}` : n.comment ? `/animals/${n.comment.animal.slug}/reviews/${n.comment.reviewId}#comments` : `/u/${n.person.username}`}>
            {about(n) ? <span className={styles.mini}><Poster animal={about(n)!} /></span> : <Avatar person={n.person} size={42} />}
            <span className={styles.news}>
              <span><strong>{n.person.name}</strong> {n.entry ? (n.entry.reviewed ? "reviewed" : "rated") : n.comment ? `commented on ${whose(n)} review of` : "followed you"} {about(n) && <strong>{about(n)!.name}</strong>}</span>
              <span className="muted">{n.entry && <Stars value={n.entry.rating} />}{entryTime(n)}</span>
            </span>
            {n.isNew && <span className={styles.fresh}>New</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
