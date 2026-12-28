import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Paws } from "@/components/paws";
import { Avatar, Header, Heading, Poster, RatingsChart } from "@/components/ui";
import { toggleFollow } from "@/lib/actions";
import { getProfile, type MeetingCard } from "@/lib/data";
import { dayOfMonth, monthName, monthYear, plural } from "@/lib/format";
import styles from "../../pages.module.css";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const found = await getProfile((await params).username);
  return found ? { title: found.person.name, description: found.person.bio } : {};
}

function byMonth(diary: MeetingCard[]) {
  const months = new Map<string, MeetingCard[]>();
  for (const m of diary) {
    const key = m.metOn.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), m]);
  }
  return [...months];
}

export default async function Profile({ params }: PageProps<"/u/[username]">) {
  const found = await getProfile((await params).username);
  if (!found) notFound();
  const { person, isViewer, following, stats, top, diary, histogram, pets, bothMet } = found;
  const thisYear = new Date().getUTCFullYear().toString();
  return (
    <>
      <Header />
      <main className="wrap page">
        <div className={styles.person}>
          <Avatar person={person} size={104} />
          <div>
            <h1 className="title">{person.name}</h1>
            {person.bio && <p className={styles.bio}>{person.bio}</p>}
            {!isViewer && (
              <form action={toggleFollow.bind(null, person.id)} style={{ marginTop: 14 }}>
                <button aria-pressed={following} className={`button ${following ? "quiet" : ""}`} style={{ minWidth: 112 }}>{following ? "Following" : "Follow"}</button>
              </form>
            )}
          </div>
          <dl className={styles.stats}>
            <div><dt className="muted">Animals</dt><dd>{stats.animals}</dd></div>
            <div><dt className="muted">Cats</dt><dd>{stats.cats}</dd></div>
            <div><dt className="muted">Dogs</dt><dd>{stats.dogs}</dd></div>
          </dl>
        </div>
        <div className="columns">
          <div className="stack">
            {top.length > 0 && (
              <section className="section">
                <Heading>Top four</Heading>
                <div className={styles.top}>{top.map((a) => <Link key={a.id} href={`/animals/${a.slug}`}><Poster animal={a} /></Link>)}</div>
              </section>
            )}
            <section className="section">
              <Heading>Diary</Heading>
              {diary.length === 0 && <p className="soft">Nothing in the diary yet.</p>}
              {byMonth(diary).map(([month, entries]) => (
                <div key={month} className={styles.month}>
                  <h3>{month.startsWith(thisYear) ? monthName(entries[0].metOn) : monthYear(entries[0].metOn)}</h3>
                  <ul>
                    {entries.map((m) => (
                      <li key={m.id}>
                        <Link href={`/animals/${m.animal.slug}`} className={styles.entry}>
                          <span className={styles.day}>{dayOfMonth(m.metOn)}</span>
                          <span className={styles.tiny} aria-hidden><Poster animal={m.animal} /></span>
                          <span className={styles.what}>
                            <span className={styles.serif}>{m.animal.name}</span>
                            {m.review && <span className={`muted ${styles.note}`}>{m.review}</span>}
                          </span>
                          <Paws value={m.rating} />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </div>
          <aside className="stack">
            <section className="section"><Heading>Ratings</Heading><RatingsChart counts={histogram} /></section>
            {(isViewer || pets.length > 0) && (
              <section className="section">
                <Heading link={isViewer ? { href: "/animals/new", label: "Add a pet" } : undefined}>Lives with</Heading>
                {pets.map((a) => (
                  <Link key={a.id} href={`/animals/${a.slug}`} className={styles.pet}>
                    <span className={styles.thumb}><Poster animal={a} /></span>
                    <span><span className={styles.serif}>{a.name}</span><br /><span className="muted">{a.looks}<br />{plural(a.ratings, "rating")}</span></span>
                  </Link>
                ))}
              </section>
            )}
            {bothMet.length > 0 && (
              <section className="section">
                <Heading>You both met</Heading>
                {bothMet.map(({ animal, theirs, yours }) => (
                  <Link key={animal.id} href={`/animals/${animal.slug}`} className={styles.both}>
                    <Poster animal={animal} />
                    <span>
                      <span className={styles.serif}>{animal.name}</span>
                      <span className={styles.row} style={{ fontSize: ".9375rem" }}><Paws value={theirs} />{person.name}</span>
                      <span className={styles.row} style={{ fontSize: ".9375rem" }}><Paws value={yours} />You</span>
                    </span>
                  </Link>
                ))}
              </section>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
