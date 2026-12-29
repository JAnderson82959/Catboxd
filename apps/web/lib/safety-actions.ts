"use server";

import { parseReport } from "@catboxd/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
import { LIMIT_REACHED } from "./limits";
import { getReportTarget, type ReportKind } from "./data";
import { db, getUserId } from "./supabase";

const DUPLICATE = "23505"; // Postgres: this already exists

/** The database also ends any follows between the two people. */
async function block(personId: string): Promise<boolean> {
  const viewer = (await getUserId()) ?? redirect("/login");
  const { error } = await (await db()).from("blocks").insert({ blocker_id: viewer, blocked_id: personId });
  return !error || error.code === DUPLICATE;
}

export async function blockPerson(personId: string) {
  if (!(await block(personId))) throw new Error("Could not block this person.");
  revalidatePath("/", "layout");
  redirect("/settings#blocked");
}

export async function unblockPerson(personId: string) {
  const viewer = (await getUserId()) ?? redirect("/login");
  const { error } = await (await db()).from("blocks").delete().match({ blocker_id: viewer, blocked_id: personId });
  if (error) throw new Error(`Database: ${error.message}`);
  revalidatePath("/", "layout");
}

export async function sendReport(kind: ReportKind, id: string, _: FormState, form: FormData): Promise<FormState> {
  const viewer = (await getUserId()) ?? redirect("/login");
  const target = await getReportTarget(kind, id);
  if (!target) return { errors: { form: "This is no longer here, so there is nothing to report." } };
  const field = (key: string) => String(form.get(key) ?? "");
  const parsed = parseReport({ reason: field("reason"), details: field("details") });
  if (!parsed.ok) return { errors: parsed.errors };
  const { reason, details } = parsed.value;
  const { error } = await (await db()).from("reports").insert({
    reporter_id: viewer,
    reason: details ? `${reason}: ${details}` : reason,
    profile_id: kind === "person" ? target.id : null,
    animal_id: kind === "pet" ? target.id : null,
    meeting_id: kind === "review" ? target.id : null,
    comment_id: kind === "comment" ? target.id : null,
  });
  if (error?.code === LIMIT_REACHED) return { errors: { form: error.message } };
  if (error && error.code !== DUPLICATE) return { errors: { form: "Your report could not be sent. Try again in a moment." } };
  const sent = error ? "You have already reported this." : "Report sent.";
  if (form.get("block") !== "on") return { errors: {}, done: sent };
  // Nothing is refreshed here. The page would lose this message, because the
  // person it is about is now hidden.
  return (await block(target.person.id))
    ? { errors: {}, done: `${sent} ${target.person.name} is blocked.` }
    : { errors: {}, done: `${sent} ${target.person.name} could not be blocked. Try again from their profile.` };
}
