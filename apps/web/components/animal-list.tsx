import Link from "next/link";
import type { AnimalCard } from "@/lib/data";
import styles from "../app/pages.module.css";
import { AverageStars, Poster } from "./ui";

export function AnimalList({ animals, to = "" }: { animals: AnimalCard[]; to?: "" | "/log" }) {
  return (
    <ul className={styles.results}>
      {animals.map((a) => (
        <li key={a.id}>
          <Link href={`/animals/${a.slug}${to}`}>
            <span aria-hidden className={styles.small}><Poster animal={a} /></span>
            <span className={styles.what}><span className={styles.serif}>{a.name}</span><span className="muted">Lives with {a.owner.name}</span></span>
            <AverageStars average={a.average} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
