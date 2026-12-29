import Link from "next/link";
import { toggleFollow } from "@/lib/actions";
import type { PersonToFollow } from "@/lib/data";
import styles from "../app/pages.module.css";
import { Avatar } from "./ui";

export function PersonList({ people }: { people: PersonToFollow[] }) {
  return (
    <ul className={styles.results}>
      {people.map(({ person, following, isViewer }) => (
        <li key={person.id}>
          <Link href={`/u/${person.username}`}>
            <Avatar person={person} size={48} />
            <span className={styles.what}><span className={styles.serif}>{person.name}</span><span className="muted">@{person.username}</span></span>
          </Link>
          {!isViewer && (
            <form action={toggleFollow.bind(null, person.id)}>
              <button aria-pressed={following} aria-label={`${following ? "Following" : "Follow"} ${person.name}`} className={`button ${following ? "quiet" : ""}`} style={{ minWidth: 104 }}>
                {following ? "Following" : "Follow"}
              </button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
