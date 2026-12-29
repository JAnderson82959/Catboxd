"use server";

import { isEmail, parseProfile, passwordProblem, USERNAME_TAKEN } from "@catboxd/shared";
import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
import type { Database } from "./database.types";
import { DUPLICATE, FAILED as NOT_SAVED, readForm, saveWithPhoto } from "./saving";
import { db, settings } from "./supabase";

const FAILED: FormState = { errors: { form: "That did not work. Try again in a moment." } };

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

/** Asks Supabase who this is, because a session can hold an old email address. */
async function account() {
  const client = await db();
  const { data } = await client.auth.getUser();
  if (!data.user?.email) redirect("/login?next=/settings");
  return { client, id: data.user.id, email: data.user.email };
}

/** Tries the password in a separate session, which the caller must end. */
async function logInAgain(email: string, password: string) {
  if (!password) return { wrong: "Enter your current password." };
  const { url, key } = settings();
  const fresh = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await fresh.auth.signInWithPassword({ email, password });
  if (!error) return { fresh };
  return { wrong: error.code === "invalid_credentials" ? "That is not your current password." : "Your password could not be checked. Try again in a moment." };
}
async function passwordError(email: string, password: string): Promise<string | null> {
  const { fresh, wrong } = await logInAgain(email, password);
  await fresh?.auth.signOut({ scope: "local" });
  return wrong ?? null;
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const { client, id } = await account();
  const { fields, photo, errors } = readForm(parseProfile({ name: text(form, "name"), username: text(form, "username"), bio: text(form, "bio") }), form);
  if (errors) return { errors };
  const { name, username, bio } = fields;
  const { data: before } = await client.from("profiles").select("photo_path").eq("id", id).maybeSingle();
  if (!before) return FAILED;
  const failed = await saveWithPhoto(photo, async (change) => {
    const { data, error } = await client.from("profiles").update({ display_name: name, username, bio, ...change }).eq("id", id).select("id");
    if (error?.code === DUPLICATE) return USERNAME_TAKEN;
    return error || !data.length ? NOT_SAVED : null;
  }, before.photo_path);
  if (failed) return { errors: { [failed === USERNAME_TAKEN ? "username" : "form"]: failed } };
  revalidatePath("/", "layout");
  return { errors: {}, done: "Profile saved." };
}

export async function changeEmail(_: FormState, form: FormData): Promise<FormState> {
  const { client, email: current } = await account();
  const email = text(form, "email").trim();
  if (!isEmail(email)) return { errors: { email: "Enter your new email address." } };
  if (email.toLowerCase() === current.toLowerCase()) return { errors: { email: "That is already your email." } };
  const wrong = await passwordError(current, text(form, "password"));
  if (wrong) return { errors: { password: wrong } };
  const { data, error } = await client.auth.updateUser({ email });
  if (error?.code === "email_exists") return { errors: { email: "That email already has an account." } };
  if (error?.code === "email_address_invalid") return { errors: { email: "That email address cannot be used." } };
  if (error) return FAILED;
  revalidatePath("/settings");
  return {
    errors: {},
    done: data.user.email?.toLowerCase() === email.toLowerCase()
      ? "Email changed."
      : `We sent a link to ${current} and another to ${email}. Your email changes once you have opened both.`,
  };
}

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const { client, email } = await account();
  const current = text(form, "current");
  const password = text(form, "password");
  const problem = passwordProblem(password);
  if (problem) return { errors: { password: problem } };
  // Supabase checks this too, but not in a session that began from an emailed link.
  const wrong = await passwordError(email, current);
  if (wrong) return { errors: { current: wrong } };
  const { error } = await client.auth.updateUser({ password, current_password: current });
  if (error?.code === "same_password") return { errors: { password: "That is already your password." } };
  if (error?.code === "weak_password") return { errors: { password: "That password is too easy to guess." } };
  if (error) return FAILED;
  return { errors: {}, done: "Password changed. Your other devices will be logged out within an hour." };
}

export async function logOutEverywhere() {
  const { client } = await account();
  const { error } = await client.auth.signOut({ scope: "global" });
  if (error) throw new Error(`Log out everywhere: ${error.message}`);
  revalidatePath("/", "layout");
  redirect("/login");
}

export async function deleteAccount(_: FormState, form: FormData): Promise<FormState> {
  const { client, id, email } = await account();
  const { fresh, wrong } = await logInAgain(email, text(form, "password"));
  if (!fresh) return { errors: { password: wrong } };
  // Photos go first. Once the account is gone nobody could come back for them.
  const bucket = client.storage.from("photos");
  for (;;) {
    const { data, error } = await bucket.list(id, { limit: 1000 });
    if (error) return FAILED;
    if (!data.length) break;
    const removed = await bucket.remove(data.map((f) => `${id}/${f.name}`));
    if (removed.error || !removed.data.length) return FAILED;
  }
  // The database only accepts this from a session that has just begun with the password.
  const { error } = await fresh.rpc("delete_account");
  if (error) return FAILED;
  await client.auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/signup");
}
