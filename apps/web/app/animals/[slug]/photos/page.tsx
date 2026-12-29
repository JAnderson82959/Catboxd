import { GALLERY_MAX } from "@catboxd/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddPhotos } from "@/components/add-photos";
import styles from "@/components/gallery.module.css";
import { Header, Heading } from "@/components/ui";
import { arrangeGallery, pickGalleryPhoto, removeGalleryPhoto } from "@/lib/actions";
import { getAnimal, getPhotosToPick, requireViewer } from "@/lib/data";
import pages from "../../../pages.module.css";

export const metadata: Metadata = { title: "Edit photos" };

export default async function EditPhotos({ params }: PageProps<"/animals/[slug]/photos">) {
  const { slug } = await params;
  const viewer = await requireViewer(`/animals/${slug}/photos`);
  const found = await getAnimal(slug);
  if (!found?.isOwner) notFound();
  const { animal, gallery } = found;
  const others = await getPhotosToPick(animal.id);
  const full = gallery.length >= GALLERY_MAX;
  const by = (person: { id: string; name: string } | null) => (person && person.id !== viewer.id ? `Photo by ${person.name}` : "Your photo");
  /** The order after a photo swaps places with the one before or after it. */
  const swapped = (n: number, step: -1 | 1) => {
    const ids = gallery.map((g) => g.id);
    [ids[n], ids[n + step]] = [ids[n + step], ids[n]];
    return ids;
  };
  /* eslint-disable @next/next/no-img-element */
  return (
    <>
      <Header log={false} />
      <main className="wrap page" style={{ gap: 36 }}>
        <div className={pages.logTitle}>
          <h1 className="title">Photos of {animal.name}</h1>
          <Link href={`/animals/${slug}`} className="button quiet" style={{ flex: "none" }}>Done</Link>
        </div>
        <section className="section">
          <Heading>In the gallery</Heading>
          <p className="soft">{gallery.length} of {GALLERY_MAX} photos. We remove the location from photos.</p>
          <AddPhotos animalId={animal.id} room={GALLERY_MAX - gallery.length} />
          <ul className={styles.edit}>
            {gallery.map((g, n) => (
              <li key={g.id}>
                <img src={g.photo} alt={`Photo ${n + 1}`} />
                <span className="muted">{by(g.person)}</span>
                <div className={styles.buttons}>
                  <form action={arrangeGallery.bind(null, n > 0 ? swapped(n, -1) : [])}><button className="button quiet" disabled={n === 0} aria-label={`Move photo ${n + 1} earlier`} title="Move earlier">←</button></form>
                  <form action={arrangeGallery.bind(null, n < gallery.length - 1 ? swapped(n, 1) : [])}><button className="button quiet" disabled={n === gallery.length - 1} aria-label={`Move photo ${n + 1} later`} title="Move later">→</button></form>
                  <form action={removeGalleryPhoto.bind(null, g.id)}><button className="button quiet" aria-label={`Remove photo ${n + 1}`}>Remove</button></form>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="section">
          <Heading>From reviews</Heading>
          {others.length === 0 && <p className="soft">No other photos from reviews.</p>}
          {others.length > 0 && full && <p className="soft">The gallery is full. Remove a photo to add another.</p>}
          <ul className={styles.edit}>
            {others.map((o, n) => (
              <li key={o.meetingId}>
                <img src={o.photo} alt={`${by(o.person)}, number ${n + 1}`} />
                <span className="muted">{by(o.person)}</span>
                <form action={pickGalleryPhoto.bind(null, animal.id, o.meetingId)}><button className="button quiet" disabled={full} aria-label={`Add ${by(o.person).toLowerCase()}, number ${n + 1}`}>Add to gallery</button></form>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
