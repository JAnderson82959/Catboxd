"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { leaveGallery } from "@/lib/actions";
import type { GalleryPhoto } from "@/lib/data";
import { plural } from "@/lib/format";
import { DeleteButton } from "./danger";
import styles from "./gallery.module.css";

/**
 * Makes the pet's picture open its main photo and gallery, full screen. There
 * people swipe, or use the buttons or arrow keys.
 */
export function Gallery({ main, gallery, name, animalId, viewerId, isOwner, children }: {
  main: string | null;
  gallery: GalleryPhoto[];
  name: string;
  animalId: string;
  viewerId: string | null;
  isOwner: boolean;
  /** The picture. */
  children: ReactNode;
}) {
  const photos = [...(main ? [{ id: "main", photo: main, meetingId: null, person: null }] : []), ...gallery];
  const dialog = useRef<HTMLDialogElement>(null);
  const strip = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const show = (n: number, behavior: ScrollBehavior) => strip.current?.scrollTo({ left: n * strip.current.clientWidth, behavior });
  const alt = ({ person }: GalleryPhoto) => (person ? `${name}, photographed by ${person.name}` : name);

  if (!photos.length) return children;
  /* eslint-disable @next/next/no-img-element */
  return (
    <>
      <button
        type="button" className={styles.open} aria-label={`Show ${plural(photos.length, "photo")} of ${name}`}
        onClick={() => { dialog.current?.showModal(); show(0, "instant"); strip.current?.focus(); }}
      >
        {children}
        {photos.length > 1 && <span className="muted">{plural(photos.length, "photo")}</span>}
      </button>
      <dialog ref={dialog} className={styles.large} aria-label={`Photos of ${name}`}>
        <div className={styles.top}>
          <span aria-live="polite">{Math.min(at + 1, photos.length)} of {photos.length}</span>
          <button type="button" className="button quiet" onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <ul
          ref={strip} className={styles.strip} tabIndex={0} aria-label="Photos"
          onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
          onKeyDown={(e) => {
            const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (!step) return;
            e.preventDefault();
            show(at + step, "smooth");
          }}
        >
          {photos.map((p) => (
            <li key={p.id}>
              <img src={p.photo} alt={alt(p)} loading="lazy" />
              <div className={styles.caption}>
                {p.person && <span>Photo by <Link href={`/u/${p.person.username}`} className="underline">{p.person.name}</Link></span>}
                {p.meetingId && p.person?.id === viewerId && !isOwner ? (
                  <DeleteButton
                    label="Remove from gallery" button="Remove" action={leaveGallery.bind(null, p.meetingId)}
                    warning={`Your photo stays on your review, but it cannot be added to ${name}’s gallery again.`}
                  />
                ) : viewerId && (p.person ? p.person.id !== viewerId : !isOwner) && (
                  <Link href={p.meetingId ? `/report?kind=review&id=${p.meetingId}` : `/report?kind=pet&id=${animalId}`} className="muted">Report</Link>
                )}
              </div>
            </li>
          ))}
        </ul>
        {photos.length > 1 && (
          <div className={styles.steps}>
            <button type="button" className="button quiet" disabled={at <= 0} onClick={() => show(at - 1, "smooth")}>Previous</button>
            <button type="button" className="button quiet" disabled={at >= photos.length - 1} onClick={() => show(at + 1, "smooth")}>Next</button>
          </div>
        )}
      </dialog>
    </>
  );
}
