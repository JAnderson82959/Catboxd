"use client";

import { useState, type CSSProperties } from "react";
import styles from "./ui.module.css";

const MAX_CHARS = 880_000;

/**
 * Redraws the photo at a sensible size. Redrawing also drops everything hidden
 * in the file, including where it was taken.
 */
async function shrink(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  try {
    for (const edge of [1200, 900, 600]) {
      const scale = Math.min(1, edge / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#fff"; // JPEG has no transparency
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.82);
      if (url.length <= MAX_CHARS) return url;
    }
  } finally {
    image.close();
  }
  throw new Error("too large");
}

export function PhotoInput({ label, ratio, error, current }: { label: string; ratio: string; error?: string; current?: string | null }) {
  const [photo, setPhoto] = useState("");
  const [removed, setRemoved] = useState(false);
  const [problem, setProblem] = useState("");
  const message = problem || error;
  const shown = photo || (!removed && current);
  return (
    <div className="field">
      <label className={styles.photo} style={{ aspectRatio: ratio } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown ? <img src={shown} alt="Your chosen photo" /> : label}
        <input
          type="file"
          accept="image/*"
          className="visually-hidden"
          aria-label={shown ? "Change photo" : label}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            e.target.value = ""; // so the same photo can be chosen again after removing it
            setProblem("");
            try {
              setPhoto(await shrink(file));
            } catch {
              setProblem("That photo could not be opened. Try a JPEG or PNG.");
            }
          }}
        />
      </label>
      <input type="hidden" name="photo" value={photo || (removed ? "remove" : "")} />
      {shown && <button type="button" className="link-button" onClick={() => { setPhoto(""); setRemoved(true); }}>Remove photo</button>}
      {message && <p className="error" role="alert">{message}</p>}
    </div>
  );
}
