import { roundToHalf } from "@catboxd/shared";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { countNewNotifications, getViewer, type MeetingCard } from "@/lib/data";
import type { Animal, Person } from "@/lib/types";
import { Bell } from "./bell";
import { Stars } from "./stars";
import styles from "./ui.module.css";

const PAW =
  "M12 12c-3.2 0-6 3-6 5.8C6 20 7.6 21 9.3 21c1 0 1.8-.5 2.7-.5s1.7.5 2.7.5c1.7 0 3.3-1 3.3-3.2C18 15 15.2 12 12 12zM4.2 8a2 2.6 0 1 0 .01 0zM9 3a2 2.7 0 1 0 .01 0zM15 3a2 2.7 0 1 0 .01 0zM19.8 8a2 2.6 0 1 0 .01 0z";

const COLOURS = ["#4a3f63", "#8c4a66", "#3f6687", "#6b5a2c", "#3d6b57", "#7a4a35"];
export function Avatar({ person, size = 28 }: { person: Person; size?: number }) {
  if (person.photo) {
    return (
      <span aria-hidden className={styles.avatar} style={{ "--size": `${size}px` } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={person.photo} alt="" />
      </span>
    );
  }
  const hash = [...person.id].reduce((n, c) => n + c.charCodeAt(0), 0);
  const initials = person.name.split(/\s+/).slice(0, 2).map((w) => [...w][0]).join("");
  return (
    <span aria-hidden className={styles.avatar} style={{ "--size": `${size}px`, background: COLOURS[hash % COLOURS.length] } as CSSProperties}>
      {initials.toUpperCase()}
    </span>
  );
}

function PawIcon({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      <path d={PAW} fill="currentColor" />
    </svg>
  );
}

/** The top bar, and the + button, which form pages leave out. */
export async function Header({ log = true }: { log?: boolean }) {
  const [viewer, count] = await Promise.all([getViewer(), countNewNotifications()]);
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.bar} ${viewer ? "" : styles.guest}`}>
        <Link href="/" className={styles.brand}>
          <svg aria-hidden width="26" height="26" viewBox="0 0 24 24">
            <path d={PAW} fill="var(--accent)" />
          </svg>
          Catboxd
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          {viewer && <Link href="/">Friends</Link>}
          <Link href="/animals">Pets</Link>
          {viewer && <Link href={`/u/${viewer.username}`}>Diary</Link>}
        </nav>
        <Link href="/search" className={`${styles.icon} ${styles.search}`} aria-label="Search" title="Search">
          <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
        </Link>
        {viewer && <Bell count={count} />}
        {viewer ? (
          <Link href={`/u/${viewer.username}`} aria-label="Your profile">
            <Avatar person={viewer} size={44} />
          </Link>
        ) : (
          <>
            <Link href="/login" className="button quiet">Log in</Link>
            <Link href="/signup" className="button">Sign up</Link>
          </>
        )}
      </div>
      {viewer && log && (
        <Link href="/log" className={styles.add} aria-label="Log a pet" title="Log a pet">
          <svg aria-hidden width="28" height="28" viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
        </Link>
      )}
    </header>
  );
}

export function Heading({ children, as: Tag = "h2", link }: { children: ReactNode; as?: "h1" | "h2"; link?: { href: string; label: string } }) {
  return (
    <div className={styles.heading}>
      <Tag>{children}</Tag>
      {link && <Link href={link.href}>{link.label}</Link>}
    </div>
  );
}

/** A photo cropped to a film poster. Whatever shows it also says the animal's name. */
export function Poster({ animal }: { animal: Pick<Animal, "photo"> }) {
  return (
    <span className={styles.poster}>
      {animal.photo ? (
        // Photos are already resized before upload.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={animal.photo} alt="" />
      ) : (
        <PawIcon className={styles.blank} />
      )}
    </span>
  );
}

/** The photo from this entry, or the pet's own if it has none. */
export const EntryPoster = ({ entry }: { entry: MeetingCard }) => <Poster animal={entry.photo ? { photo: entry.photo } : entry.animal} />;

export function ReviewPhoto({ review: { photo, animal, person } }: { review: MeetingCard }) {
  if (!photo) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={photo} alt={`${animal.name}, photographed by ${person.name}`} className={styles.reviewPhoto} />;
}

/** Each one leads to other pets with the same tag. */
export function Tags({ tags }: { tags: string[] }) {
  if (!tags.length) return null;
  return (
    <ul className={styles.tags} aria-label="Tags">
      {tags.map((t) => <li key={t}><Link href={`/search?q=${encodeURIComponent(t)}`}>{t}</Link></li>)}
    </ul>
  );
}

export function RatingsChart({ counts }: { counts: number[] }) {
  const max = Math.max(...counts, 1);
  const total = counts.reduce((a, b) => a + b, 0);
  const summary = counts.map((n, i) => (n ? `${n} gave ${(i + 1) / 2}` : "")).filter(Boolean).join(", ");
  return (
    <div>
      <div className={styles.chart} role="img" aria-label={total ? `Ratings in stars: ${summary}` : "No ratings yet"}>
        {counts.map((n, i) => <span key={i} style={{ height: `${(n / max) * 100}%` }} />)}
      </div>
      <div aria-hidden className={styles.axis}><span>½ star</span><span>5 stars</span></div>
    </div>
  );
}

export const AverageStars = ({ average, width }: { average: number | null; width?: number }) =>
  average === null ? null : <Stars value={roundToHalf(average)} width={width} />;
