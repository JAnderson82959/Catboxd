"use client";

import { useId, useState } from "react";
import { addGalleryPhoto } from "@/lib/actions";
import styles from "./gallery.module.css";
import { shrink } from "./photo";

/** Sends the chosen photos one at a time, so one that fails does not lose the rest. */
export function AddPhotos({ animalId, room }: { animalId: string; room: number }) {
  const id = useId();
  const [progress, setProgress] = useState("");
  const [problem, setProblem] = useState("");

  const add = async (files: File[]) => {
    const chosen = files.slice(0, room);
    let failed = files.length > room ? `Only ${room} more ${room === 1 ? "photo fits" : "photos fit"}, so the rest were left out.` : "";
    setProblem("");
    for (const [n, file] of chosen.entries()) {
      setProgress(`Adding ${n + 1} of ${chosen.length}…`);
      const form = new FormData();
      try {
        form.set("photo", await shrink(file));
      } catch {
        failed = `${file.name} could not be opened. Try a JPEG or PNG.`;
        continue;
      }
      failed = (await addGalleryPhoto(animalId, form).catch(() => "That did not save. Try again in a moment.")) ?? failed;
    }
    setProgress("");
    setProblem(failed);
  };
  const off = progress !== "" || room === 0;
  return (
    <div className="field">
      <div className={styles.add}>
        <input
          id={id} type="file" accept="image/*" multiple disabled={off} className="visually-hidden"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            if (files.length) add(files);
          }}
        />
        <label htmlFor={id} className="button" style={off ? { opacity: 0.55, cursor: "not-allowed" } : { cursor: "pointer" }}>Add photos</label>
        <span className="muted" role="status">{progress}</span>
      </div>
      {problem && <p className="error" role="alert">{problem}</p>}
    </div>
  );
}
