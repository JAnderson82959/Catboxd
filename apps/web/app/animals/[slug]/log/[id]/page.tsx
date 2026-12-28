import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteButton } from "@/components/danger";
import { Poster } from "@/components/ui";
import { deleteMeeting } from "@/lib/actions";
import { getMyMeeting, requireViewer } from "@/lib/data";
import styles from "../../../../pages.module.css";
import { LogForm } from "../form";

export const metadata: Metadata = { title: "Edit your entry" };

export default async function EditEntry({ params }: PageProps<"/animals/[slug]/log/[id]">) {
  const { slug, id } = await params;
  await requireViewer(`/animals/${slug}/log/${id}`);
  const meeting = await getMyMeeting(id);
  if (!meeting || meeting.animal.slug !== slug) notFound();
  return (
    <main className={`page ${styles.log}`} style={{ gap: 20 }}>
      <div className={styles.logTitle}>
        <h1>Edit your entry</h1>
        <Link href={`/animals/${slug}`} className="soft" style={{ paddingBlock: 10 }}>Cancel</Link>
      </div>
      <LogForm animalId={meeting.animalId} rating={meeting.rating} poster={<Poster animal={meeting.animal} />} meeting={meeting} />
      <DeleteButton
        label="Delete this entry" action={deleteMeeting.bind(null, id)}
        warning={`This removes your rating and review of ${meeting.animal.name} from this day. It cannot be undone.`}
      />
    </main>
  );
}
