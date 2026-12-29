import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Italics } from "@/components/review-text";
import { Stars } from "@/components/stars";
import { Danger } from "@/components/danger";
import { Avatar, EntryPoster, Header, Heading, Poster, RatingsChart } from "@/components/ui";
import { toggleFollow } from "@/lib/actions";
import { blockPerson } from "@/lib/safety-actions";
import { getProfile, type MeetingCard } from "@/lib/data";
import { dayOfMonth, monthName, monthYear, plural, shortDate } from "@/lib/format";
import styles from "../../pages.module.css";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const found = await getProfile((await params).username);
  return found ? { title: found.person.name, description: found.person.bio || `${plural(found.stats.animals, "pet")} met, ${plural(found.stats.reviews, "review")}` } : {};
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
  const { person, isViewer, signedIn, following, stats, favorites, diary, histogram, pets, bothMet } = found;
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
            {isViewer && (
              <Link href="/settings" className="button quiet" style={{ marginTop: 14 }}>Settings</Link>
            )}
            {!isViewer && (
              <form action={toggleFollow.bind(null, person.id)} style={{ marginTop: 14 }}>
                <button aria-pressed={following} className={`button ${following ? "quiet" : ""}`} style={{ minWidth: 112 }}>{following ? "Following" : "Follow"}</button>
              </form>
            )}
          </div>
          <dl className={styles.stats}>
            <div><dt className="muted"><Link href={`/u/${person.username}/ratings`}>Pets met</Link></dt><dd>{stats.animals}</dd></div>
            <div><dt className="muted">Reviews</dt><dd>{stats.reviews}</dd></div>
            <div><dt className="muted">{isViewer ? <Link href="/followers">Followers</Link> : "Followers"}</dt><dd>{stats.followers}</dd></div>
            <div><dt className="muted">{isViewer ? <Link href="/following">Following</Link> : "Following"}</dt><dd>{stats.following}</dd></div>
          </dl>
        </div>
        <div className="columns">
          <div className="stack">
            {(isViewer || pets.length > 0) && (
              <section className="section">
                <Heading link={isViewer ? { href: "/animals/new", label: "Add a pet" } : undefined}>Pets</Heading>
                {pets.length === 0 && <p className="soft">You have not added any pets.</p>}
                <div className={styles.posters}>{pets.map((a) => <Link key={a.id} href={`/animals/${a.slug}`} className={styles.titled}><Poster animal={a} /><span className={styles.serif}>{a.name}</span></Link>)}</div>
              </section>
            )}
            {(isViewer || favorites.length > 0) && (
              <section className="section">
                <Heading>Favorites</Heading>
                {favorites.length === 0 && <p className="soft">Choose up to three from any pet’s page.</p>}
                <div className={styles.posters}>{favorites.map((a) => <Link key={a.id} href={`/animals/${a.slug}`} className={styles.titled}><Poster animal={a} /><span className={styles.serif}>{a.name}</span></Link>)}</div>
              </section>
            )}
            <section className="section">
              <Heading>Diary</Heading>
              {diary.length === 0 && <p className="soft">No diary entries yet.</p>}
              {byMonth(diary).map(([month, entries]) => (
                <div key={month} className={styles.month}>
                  <h3>{month.startsWith(thisYear) ? monthName(entries[0].metOn) : monthYear(entries[0].metOn)}</h3>
                  <ul>
                    {entries.map((m) => (
                      <li key={m.id} className={styles.entryRow}>
                        <Link href={`/animals/${m.animal.slug}`} className={styles.entry}>
                          <span className={styles.day}>{dayOfMonth(m.metOn)}</span>
                          <span className={styles.tiny} aria-hidden><EntryPoster entry={m} /></span>
                          <span className={styles.what}>
                            <span className={styles.serif}>{m.animal.name}</span>
                            {m.isReview && <span className={`muted ${styles.note}`}>{m.review ? <Italics text={m.review} /> : m.photo ? "Photo" : m.tags.join(", ")}</span>}
                          </span>
                          <Stars value={m.rating} />
                        </Link>
                        {isViewer && <Link href={`/animals/${m.animal.slug}/log/${m.id}`} aria-label={`Edit your entry for ${m.animal.name}, ${shortDate(m.metOn)}`} className={`muted ${styles.edit}`}>Edit</Link>}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          </div>
          <aside className="stack">
            <section className="section"><Heading link={stats.animals ? { href: `/u/${person.username}/ratings`, label: "See all" } : undefined}>Ratings</Heading><RatingsChart counts={histogram} /></section>
            {bothMet.length > 0 && (
              <section className="section">
                <Heading>You both met</Heading>
                {bothMet.map(({ animal, theirs, yours }) => (
                  <Link key={animal.id} href={`/animals/${animal.slug}`} className={styles.both}>
                    <Poster animal={animal} />
                    <span>
                      <span className={styles.serif}>{animal.name}</span>
                      <span className={styles.row} style={{ fontSize: ".9375rem" }}><Stars value={theirs} />{person.name}</span>
                      <span className={styles.row} style={{ fontSize: ".9375rem" }}><Stars value={yours} />You</span>
                    </span>
                  </Link>
                ))}
              </section>
            )}
          </aside>
        </div>
        {signedIn && !isViewer && (
          <div className={styles.safety}>
            <Link href={`/report?kind=person&id=${person.id}`} className={`muted ${styles.edit}`}>Report</Link>
            <Danger label="Block">
              <form action={blockPerson.bind(null, person.id)} className="section">
                <p className="soft">You and {person.name} will not see each other’s profiles, pets or reviews while logged in, and any follows between you end. You can undo this in settings.</p>
                <div><button className="button danger">Block {person.name}</button></div>
              </form>
            </Danger>
          </div>
        )}
      </main>
    </>
  );
}
