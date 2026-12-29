"use client";

import { italics, shorten } from "@catboxd/shared";
import { Fragment, useState } from "react";

/** A review's words, up to a length, with *asterisks* as italics. */
export function Italics({ text, length = Infinity }: { text: string; length?: number }) {
  let left = length;
  return italics(text).map((part, n) => {
    const shown = part.text.slice(0, left);
    left -= shown.length;
    return part.italic && shown ? <em key={n}>{shown}</em> : <Fragment key={n}>{shown}</Fragment>;
  });
}

/** What someone wrote. A long review opens with "See more", unless it is shown whole. */
export function ReviewText({ text, whole }: { text: string; whole?: boolean }) {
  const [open, setOpen] = useState(false);
  if (!text) return null;
  const start = whole ? null : shorten(italics(text).map((part) => part.text).join(""));
  return (
    <>
      <p className="review">{start && !open ? <><Italics text={text} length={start.length} />…</> : <Italics text={text} />}</p>
      {start && <button type="button" className="link-button" style={{ alignSelf: "flex-start" }} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "See less" : "See more"}</button>}
    </>
  );
}
