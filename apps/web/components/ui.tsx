import { roundToHalf } from "@catboxd/shared";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getViewer } from "@/lib/data";
import type { Animal, Person } from "@/lib/types";
import { PAW, Paws } from "./paws";
import styles from "./ui.module.css";

const COLOURS = ["#4a3f63", "#8c4a66", "#3f6687", "#6b5a2c", "#3d6b57", "#7a4a35"];
export function Avatar({ person, size = 28 }: { person: Person; size?: number }) {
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

export async function Header() {
  const viewer = await getViewer();
  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.bar}`}>
        <Link href="/" className={styles.brand}>
          <svg aria-hidden width="26" height="26" viewBox="0 0 24 24">
            <path d={PAW} fill="var(--accent)" />
          </svg>
          Catboxd
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          <Link href="/">Friends</Link>
          <Link href="/animals">Animals</Link>
          <Link href={`/u/${viewer.username}`}>Diary</Link>
        </nav>
        <Link href="/animals" className="button" aria-label="Log an animal">
          Log<span className={styles.wide}> an animal</span>
        </Link>
        <Link href={`/u/${viewer.username}`} aria-label="Your profile">
          <Avatar person={viewer} size={44} />
        </Link>
      </div>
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

function titleSize(name: string) {
  const longest = Math.max(...name.split(/\s+/).map((w) => w.length));
  return `${Math.min(24, Math.max(9, 145 / Math.max(longest, name.length * 0.7)))}cqw`;
}
/** A photo cropped to a film poster, with the animal's name set on it. */
export function Poster({ animal }: { animal: Pick<Animal, "name" | "photo"> }) {
  const illustrated = animal.photo?.endsWith(".svg");
  return (
    <span className={`${styles.poster} ${animal.photo && !illustrated ? styles.scrim : ""}`}>
      {animal.photo ? (
        // Photos are already resized before upload.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={animal.photo} alt="" />
      ) : (
        <PawIcon className={styles.blank} />
      )}
      <span className={styles.name} style={{ fontSize: titleSize(animal.name) }}>{animal.name}</span>
    </span>
  );
}

export function RatingsChart({ counts }: { counts: number[] }) {
  const max = Math.max(...counts, 1);
  const total = counts.reduce((a, b) => a + b, 0);
  const summary = counts.map((n, i) => (n ? `${n} gave ${(i + 1) / 2}` : "")).filter(Boolean).join(", ");
  return (
    <div>
      <div className={styles.chart} role="img" aria-label={total ? `Ratings in paws: ${summary}` : "No ratings yet"}>
        {counts.map((n, i) => <span key={i} style={{ height: `${(n / max) * 100}%` }} />)}
      </div>
      <div aria-hidden className={styles.axis}><span>Half a paw</span><span>5 paws</span></div>
    </div>
  );
}

export const AveragePaws = ({ average, width }: { average: number | null; width?: number }) =>
  average === null ? null : <Paws value={roundToHalf(average)} width={width} />;
