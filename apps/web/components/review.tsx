import Link from "next/link";
import type { MeetingCard } from "@/lib/data";
import { plural, shortDate } from "@/lib/format";
import styles from "../app/pages.module.css";
import { LikeButton } from "./like";
import { ReviewText } from "./review-text";
import { Stars } from "./stars";
import { Avatar, ReviewPhoto, Tags } from "./ui";

export const reviewPath = (review: MeetingCard) => `/animals/${review.animal.slug}/reviews/${review.id}`;

export const CommentsLink = ({ review }: { review: MeetingCard }) => (
  <Link href={`${reviewPath(review)}#comments`} className={`muted ${styles.edit}`}>{review.comments ? plural(review.comments, "comment") : "Comment"}</Link>
);

/** A review with who wrote it, for pages about the pet. */
export function Review({ review: m, viewerId, whole }: { review: MeetingCard; viewerId: string | null; /** On its own page, with its comments below. */ whole?: boolean }) {
  return (
    <article className={styles.article} style={{ gap: 14 }}>
      <Avatar person={m.person} size={40} />
      <div>
        <div className={styles.row}>
          <Link href={`/u/${m.person.username}`} className={styles.strong}>{m.person.name}</Link>
          <Stars value={m.rating} /><span className="muted">{m.userId === m.animal.ownerId ? "Owner, " : "Met "}{shortDate(m.metOn)}</span>
        </div>
        <ReviewText text={m.review} whole={whole} />
        <ReviewPhoto review={m} />
        <Tags tags={m.tags} />
        <div className={styles.row}>
          <LikeButton id={m.id} likes={m.likes} liked={m.likedByViewer} />
          {!whole && <CommentsLink review={m} />}
          {m.userId === viewerId && <Link href={`/animals/${m.animal.slug}/log/${m.id}`} className={`muted ${styles.edit}`}>Edit</Link>}
          {viewerId && m.userId !== viewerId && <Link href={`/report?kind=review&id=${m.id}`} className={`muted ${styles.edit}`}>Report</Link>}
        </div>
      </div>
    </article>
  );
}
