"use client";

import { cropBox, type PhotoView } from "@catboxd/shared";
import { use, useEffect, useId, useRef, useState } from "react";
import { FormContext } from "./form";
import styles from "./ui.module.css";

const MAX_CHARS = 880_000;
const MAX_ZOOM = 3;
const MIDDLE: PhotoView = { x: 0.5, y: 0.5, zoom: 1 };

type Chosen = { canvas: HTMLCanvasElement; url: string; shape: number };
type Box = ReturnType<typeof cropBox>;

function draw(image: CanvasImageSource, from: [number, number, number, number], longest: number) {
  const [, , width, height] = from;
  const scale = Math.min(1, longest / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff"; // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, ...from, 0, 0, canvas.width, canvas.height);
  return canvas;
}

async function open(file: File): Promise<Chosen> {
  const image = await createImageBitmap(file);
  try {
    // Big enough to zoom into, small enough for a phone to hold on to.
    const canvas = draw(image, [0, 0, image.width, image.height], 2400);
    return { canvas, url: URL.createObjectURL(file), shape: image.width / image.height };
  } finally {
    image.close();
  }
}

/**
 * The part of the photo to keep, at a sensible size. Redrawing also drops
 * everything hidden in the file, including where it was taken.
 */
function toJpeg({ canvas }: Chosen, { left, top, width, height }: Box, size = 1200): string {
  const from: [number, number, number, number] = [left * canvas.width, top * canvas.height, width * canvas.width, height * canvas.height];
  let url = "";
  for (const longest of [size, size * 0.75, size * 0.5]) {
    url = draw(canvas, from, longest).toDataURL("image/jpeg", 0.82);
    if (url.length <= MAX_CHARS) break;
  }
  return url;
}

/** The whole photo, ready to send. Fails if the file is not a photo. */
export async function shrink(file: File): Promise<string> {
  const chosen = await open(file);
  URL.revokeObjectURL(chosen.url);
  return toJpeg(chosen, { left: 0, top: 0, width: 1, height: 1 });
}

/**
 * Picks a photo. With a frame (its width divided by its height) the photo is
 * cropped to fit, and people can choose which part to keep. Without one, the
 * whole photo is used. Round ones are for people, and are saved smaller.
 */
export function PhotoInput({ label, frame, round, error, current }: { label: string; frame?: number; round?: boolean; error?: string; current?: string | null }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [view, setView] = useState(MIDDLE);
  const [adjusting, setAdjusting] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [problem, setProblem] = useState("");
  const drag = useRef<{ x: number; y: number; box: Box } | null>(null);
  const { errors } = use(FormContext);
  const message = problem || error || errors.photo;
  const look = `${styles.photo} ${round ? styles.round : ""}`;
  const box = cropBox(chosen?.shape ?? 1, frame ?? chosen?.shape ?? 1, view);
  const shown = chosen?.url ?? (removed ? null : current);

  // The photo is only cropped once the form is read, so it is always the part on screen.
  useEffect(() => {
    const form = input.current?.form;
    if (!form || !chosen) return;
    const add = (e: FormDataEvent) => e.formData.set("photo", toJpeg(chosen, cropBox(chosen.shape, frame ?? chosen.shape, view), round ? 400 : undefined));
    form.addEventListener("formdata", add);
    return () => form.removeEventListener("formdata", add);
  }, [chosen, frame, round, view]);
  useEffect(() => () => { if (chosen) URL.revokeObjectURL(chosen.url); }, [chosen]);

  /** Moves the photo, in frame widths and heights, from where it was. */
  const move = (from: Box, right: number, down: number) =>
    setView((v) => {
      const to = cropBox(chosen!.shape, frame!, { ...v, x: from.left + from.width / 2 - right * from.width, y: from.top + from.height / 2 - down * from.height });
      return { ...v, x: to.left + to.width / 2, y: to.top + to.height / 2 };
    });

  /* eslint-disable @next/next/no-img-element */
  return (
    <div className="field">
      <input
        ref={input}
        id={id}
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
            const next = await open(file);
            setChosen(next);
            setView(MIDDLE);
            // Close enough to the frame's shape and hardly anything is cut off.
            setAdjusting(frame !== undefined && Math.min(next.shape / frame, frame / next.shape) < 0.85);
          } catch {
            setProblem("That photo could not be opened. Try a JPEG or PNG.");
          }
        }}
      />
      {chosen && adjusting ? (
        <div
          className={`${look} ${styles.moving}`}
          // Leaves up and down for scrolling the page when the photo only moves sideways.
          style={{ aspectRatio: frame, touchAction: box.height < 1 ? "none" : "pan-y" }}
          role="group"
          aria-label="Photo position. Drag it, or use the arrow keys."
          tabIndex={0}
          onPointerDown={(e) => {
            if (e.button !== 0 || drag.current) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, y: e.clientY, box };
          }}
          onPointerMove={(e) => {
            if (!drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const { width, height } = e.currentTarget.getBoundingClientRect();
            move(drag.current.box, (e.clientX - drag.current.x) / width, (e.clientY - drag.current.y) / height);
          }}
          onLostPointerCapture={() => { drag.current = null; }}
          onKeyDown={(e) => {
            const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] }[e.key];
            if (!step) return;
            e.preventDefault();
            move(box, step[0], step[1]);
          }}
        >
          <Placed url={chosen.url} box={box} />
        </div>
      ) : (
        <label htmlFor={id} className={look} style={{ aspectRatio: frame ?? "auto" }}>
          {chosen && frame ? <Placed url={chosen.url} box={box} /> : shown ? <img src={shown} alt="Your chosen photo" className={frame ? undefined : styles.whole} /> : label}
        </label>
      )}
      {chosen && adjusting && (
        <>
          <label className={styles.zoom}>
            Zoom
            <input type="range" min={1} max={MAX_ZOOM} step={0.01} value={view.zoom} onChange={(e) => setView({ x: box.left + box.width / 2, y: box.top + box.height / 2, zoom: Number(e.target.value) })} />
          </label>
          <p className="muted">Drag the photo to choose the part to show.</p>
        </>
      )}
      <input type="hidden" name="photo" value={removed && !chosen ? "remove" : ""} />
      {shown && (
        <div className={styles.photoButtons}>
          {chosen && frame && !adjusting && <button type="button" className="link-button" onClick={() => setAdjusting(true)}>Adjust photo</button>}
          {(adjusting || !chosen) && <button type="button" className="link-button" onClick={() => input.current?.click()}>Change photo</button>}
          <button type="button" className="link-button" onClick={() => { setChosen(null); setAdjusting(false); setRemoved(true); }}>Remove photo</button>
        </div>
      )}
      {message && <p className="error" role="alert">{message}</p>}
    </div>
  );
}

const Placed = ({ url, box }: { url: string; box: Box }) => (
  <img
    src={url}
    alt="Your chosen photo"
    draggable={false}
    className={styles.placed}
    style={{
      width: `${100 / box.width}%`, height: `${100 / box.height}%`,
      left: `${(-100 * box.left) / box.width}%`, top: `${(-100 * box.top) / box.height}%`,
    }}
  />
);
