"use client";

import { shorten } from "@catboxd/shared";
import { useState } from "react";

/** What someone wrote. A long review opens with "See more". */
export function ReviewText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const start = shorten(text);
  if (!text) return null;
  return (
    <>
      <p className="review">{start && !open ? `${start}…` : text}</p>
      {start && <button type="button" className="link-button" style={{ alignSelf: "flex-start" }} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "See less" : "See more"}</button>}
    </>
  );
}
