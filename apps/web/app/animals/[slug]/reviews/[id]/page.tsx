import { italics, LIMITS, shorten } from "@catboxd/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Field, Form } from "@/components/form";
import { Review, reviewPath } from "@/components/review";
import { Italics } from "@/components/review-text";
import { Avatar, Header, Heading, Poster } from "@/components/ui";
import { addComment, deleteComment } from "@/lib/actions";
import { getReview } from "@/lib/data";
import { entryTime, plural } from "@/lib/format";
import styles from "../../../../pages.module.css";

export async function generateMetadata({ params }: PageProps<"/animals/[slug]/reviews/[id]">): Promise<Metadata> {
  const found = await getReview((await params).id);
  if (!found) return {};
  const { person, animal, rating, review } = found.review;
  const words = italics(review).map((part) => part.text).join("");
  const start = shorten(words, 200);
  return { title: `${person.name}’s review of ${animal.name}`, description: `${plural(rating, "star")}. ${start ? `${start}…` : words}`.trim() };
}

export default async function ReviewPage({ params }: PageProps<"/animals/[slug]/reviews/[id]">) {
  const { slug, id } = await params;
  const found = await getReview(id);
  if (!found || found.review.animal.slug !== slug) notFound();
  const { review, comments, viewerId } = found;
  const { animal, person } = review;
  return (
    <>
      <Header />
      <main className={`page ${styles.reviewPage}`}>
        <div className={styles.reviewOf}>
          <Link href={`/animals/${slug}`} className={styles.thumb} tabIndex={-1} aria-hidden><Poster animal={animal} /></Link>
          <h1>{review.userId === viewerId ? "Your" : `${person.name}’s`} review of <Link href={`/animals/${slug}`}>{animal.name}</Link></h1>
        </div>
        <Review review={review} viewerId={viewerId} whole />
        <section className="section" id="comments">
          <Heading>{comments.length ? plural(comments.length, "comment") : "Comments"}</Heading>
          {comments.length === 0 && <p className="soft">No comments yet.</p>}
          {comments.map((c) => {
            const mine = c.person.id === viewerId;
            return (
              <article key={c.id} className={styles.comment}>
                <Avatar person={c.person} />
                <div>
                  <div className={styles.row}>
                    <Link href={`/u/${c.person.username}`} className={styles.strong}>{c.person.name}</Link>
                    <span className="muted">{entryTime({ createdAt: c.createdAt, metOn: c.createdAt.slice(0, 10) })}</span>
                  </div>
                  <p><Italics text={c.body} /></p>
                  <div className={styles.row}>
                    {(mine || review.userId === viewerId) && (
                      <details>
                        <summary className={`muted ${styles.edit}`}>Delete</summary>
                        <form action={deleteComment.bind(null, c.id)}><button className="button danger">Delete this comment</button></form>
                      </details>
                    )}
                    {viewerId && !mine && <Link href={`/report?kind=comment&id=${c.id}`} className={`muted ${styles.edit}`}>Report</Link>}
                  </div>
                </div>
              </article>
            );
          })}
          {viewerId
            ? <Form action={addComment.bind(null, id)} button="Comment" clear><Field name="comment" label="Add a comment" type="multiline" maxLength={LIMITS.comment} /></Form>
            : <div><Link href={`/login?next=${encodeURIComponent(reviewPath(review))}`} className="button">Log in to comment</Link></div>}
        </section>
      </main>
    </>
  );
}
