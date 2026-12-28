"use client";

import { LIMITS } from "@catboxd/shared";
import { startTransition, useActionState, useState, type ReactNode } from "react";
import { PhotoInput } from "@/components/photo";
import { RatingInput } from "@/components/rating";
import { logMeeting, updateMeeting } from "@/lib/actions";
import type { Meeting } from "@/lib/types";
import styles from "../../../pages.module.css";

/** Today on this person's clock, not the server's. */
const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};

/** Logs a new meeting, or edits the one it is given. */
export function LogForm({ animalId, rating: initial, poster, meeting }: { animalId: string; rating: number; poster: ReactNode; meeting?: Meeting }) {
  const [{ errors }, action, pending] = useActionState(meeting ? updateMeeting.bind(null, meeting.id) : logMeeting.bind(null, animalId), { errors: {} });
  const [rating, setRating] = useState(initial);
  return (
    // Submitted by hand because React clears a form after its action runs,
    // which would wipe someone's review when there is a mistake to fix.
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
      className="section"
    >
      <div className={styles.logTop}>{poster}<PhotoInput label="Add your photo" ratio="auto" error={errors.photo} current={meeting?.photo} /></div>
      <div className={styles.centre}>
        <RatingInput name="rating" value={rating} onChange={setRating} width={260} />
        {errors.rating && <p className="error" role="alert">{errors.rating}</p>}
      </div>
      <div className="field">
        <label htmlFor="review">Your review</label>
        <textarea id="review" name="review" maxLength={LIMITS.review} defaultValue={meeting?.review} className="input" />
        {errors.review && <p className="error" role="alert">{errors.review}</p>}
      </div>
      <div className={`${styles.row} ${styles.between}`}>
        <label htmlFor="metOn" className="label">Date</label>
        <input id="metOn" name="metOn" type="date" defaultValue={meeting?.metOn ?? today()} suppressHydrationWarning className="input" style={{ width: "auto" }} />
      </div>
      {errors.metOn && <p className="error" role="alert">{errors.metOn}</p>}
      {errors.form && <p className="error" role="alert">{errors.form}</p>}
      <button className="button" disabled={pending} style={{ minHeight: 52, fontSize: "1.125rem" }}>{pending ? "Saving" : meeting ? "Save changes" : "Save to diary"}</button>
    </form>
  );
}
