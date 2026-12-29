"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import type { FormState } from "@/components/form";
import { NotificationList } from "@/components/notification-list";
import { getNotifications } from "./data";
import { db, getUserId } from "./supabase";

const FAILED: FormState = { errors: { form: "That did not work. Try again in a moment." } };

/** The list under the bell. Everything in it then counts as seen, which clears the number on the bell. */
export async function openNotifications(): Promise<ReactNode> {
  if (!(await getUserId())) redirect("/login");
  const list = await getNotifications();
  if (list[0]?.isNew) {
    const { error } = await (await db()).rpc("mark_notifications_seen", { until: list[0].createdAt });
    // If this fails they stay new, and are marked next time.
    if (!error) revalidatePath("/", "layout");
  }
  return <NotificationList list={list} />;
}

export async function savePetEmails(_: FormState, form: FormData): Promise<FormState> {
  if (!(await getUserId())) redirect("/login?next=/settings");
  const enabled = form.get("emails") === "on";
  const { error } = await (await db()).rpc("set_pet_emails", { enabled });
  if (error) return FAILED;
  revalidatePath("/settings");
  return { errors: {}, done: enabled ? "Emails are on." : "Emails are off." };
}

/** From the link in an email, so it works without logging in. */
export async function turnOffPetEmails(_: FormState, form: FormData): Promise<FormState> {
  const { data: found, error } = await (await db()).rpc("turn_off_pet_emails", { link: String(form.get("token")) });
  if (error) return FAILED;
  return found ? { errors: {}, done: "Emails are off. You can turn them back on in settings." } : { errors: { form: "This link no longer works." } };
}
