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

export function PhotoInput({ label, ratio, error }: { label: string; ratio: string; error?: string }) {
  const [photo, setPhoto] = useState("");
  const [problem, setProblem] = useState("");
  const message = problem || error;
  return (
    <div className="field">
      <label className={styles.photo} style={{ aspectRatio: ratio } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img src={photo} alt="Your chosen photo" /> : label}
        <input
          type="file"
          accept="image/*"
          className="visually-hidden"
          aria-label={photo ? "Change photo" : label}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setProblem("");
            try {
              setPhoto(await shrink(file));
            } catch {
              setProblem("That photo could not be opened. Try a JPEG or PNG.");
            }
          }}
        />
      </label>
      <input type="hidden" name="photo" value={photo} />
      {message && <p className="error" role="alert">{message}</p>}
    </div>
  );
}
