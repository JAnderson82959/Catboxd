import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/ui";
import { getReportTarget, requireViewer } from "@/lib/data";
import styles from "../pages.module.css";
import { ReportForm } from "./form";

export const metadata: Metadata = { title: "Report" };

export default async function Report({ searchParams }: PageProps<"/report">) {
  const { kind, id } = await searchParams;
  await requireViewer(typeof kind === "string" && typeof id === "string" ? `/report?${new URLSearchParams({ kind, id })}` : "/");
  const target = await getReportTarget(kind, id);
  if (!target) notFound();
  return (
    <>
      <Header log={false} />
      <main className={`page ${styles.log}`} style={{ gap: 24 }}>
        <h1 className="title">Report {target.title}</h1>
        <p className="soft">{target.person.name} is not told who reported them.</p>
        <ReportForm kind={target.kind} id={target.id} name={target.person.name} />
      </main>
    </>
  );
}
