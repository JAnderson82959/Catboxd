"use server";

import { isEmail, parseSignUp, passwordProblem, safePath } from "@catboxd/shared";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form";
import { db } from "./supabase";

const text = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : "";
};

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = parseSignUp({ username: text(form, "username"), email: text(form, "email"), password: text(form, "password") });
  if (!parsed.ok) return { errors: parsed.errors };
  const { username, email, password } = parsed.value;
  const client = await db();
  const { data: taken } = await client.from("profiles").select("id").eq("username", username).maybeSingle();
  if (taken) return { errors: { username: "That username is taken." } };
  const { data, error } = await client.auth.signUp({ email, password, options: { data: { username } } });
  if (error?.code === "user_already_exists") return { errors: { email: "That email already has an account. Log in instead." } };
  if (error?.code === "weak_password") return { errors: { password: "That password is too easy to guess." } };
  if (error?.code === "email_address_invalid") return { errors: { email: "That email address cannot be used." } };
  if (error) return { errors: { form: "Your account could not be created. Try again in a moment." } };
  // The hosted site will ask people to confirm their email first.
  if (!data.session) return { errors: {}, done: "Check your email for a link to finish signing up." };
  revalidatePath("/", "layout");
  redirect("/animals");
}

export async function logIn(_: FormState, form: FormData): Promise<FormState> {
  const { error } = await (await db()).auth.signInWithPassword({ email: text(form, "email").trim(), password: text(form, "password") });
  // Supabase only says this once the password is right, so it gives nothing away.
  if (error?.code === "email_not_confirmed") {
    return {
      errors: { form: "Confirm your email first, using the link we sent you." },
      fix: { href: "/confirm/resend", label: "Send a new link" },
    };
  }
  if (error) {
    const wrong = error.code === "invalid_credentials" || error.code === "validation_failed";
    return { errors: { form: wrong ? "That email and password do not match." : "Logging in did not work. Try again in a moment." } };
  }
  revalidatePath("/", "layout");
  redirect(safePath(text(form, "next")));
}

export async function sendReset(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email").trim();
  if (!isEmail(email)) return { errors: { email: "Enter your email address." } };
  const { error } = await (await db()).auth.resetPasswordForEmail(email);
  // Other errors could reveal whether this address has an account.
  if (error && (!error.status || error.status >= 500)) return { errors: { form: "The email could not be sent. Try again in a moment." } };
  return { errors: {}, done: `If ${email} has an account, a link to choose a new password is on its way.` };
}

export async function resendConfirmation(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email").trim();
  if (!isEmail(email)) return { errors: { email: "Enter your email address." } };
  const { error } = await (await db()).auth.resend({ type: "signup", email });
  // Other errors could reveal whether this address has an account.
  if (error && (!error.status || error.status >= 500)) return { errors: { form: "The email could not be sent. Try again in a moment." } };
  return { errors: {}, done: `If ${email} still needs confirming, a new link is on its way. If it does not arrive, wait a minute before asking again.` };
}

/** Finishes a link from one of our emails. See supabase/templates. */
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const type = text(form, "type");
  if (type !== "recovery" && type !== "email_change" && type !== "email") return { errors: { form: "This link is not complete. Open it from the email again." } };
  const { data, error } = await (await db()).auth.verifyOtp({ type, token_hash: text(form, "token") });
  if (error) return { errors: { form: "This link has expired or has already been used." } };
  // A new email needs a link opened from the old address and the new one.
  if (!data.session) return { errors: {}, done: "Confirmed. Now open the link we sent to your other address." };
  revalidatePath("/", "layout");
  redirect(type === "recovery" ? "/reset-password" : type === "email" ? "/animals" : "/settings");
}

/** Only works just after a reset link. Otherwise Supabase wants the old password. */
export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const password = text(form, "password");
  const problem = passwordProblem(password);
  if (problem) return { errors: { password: problem } };
  const { error } = await (await db()).auth.updateUser({ password });
  if (error?.code === "same_password") return { errors: { password: "That is already your password." } };
  if (error?.code === "weak_password") return { errors: { password: "That password is too easy to guess." } };
  if (error) return { errors: { form: "This link can no longer be used. Ask for a new one." } };
  revalidatePath("/", "layout");
  redirect("/");
}

export async function logOut() {
  // Only this device. Other places the person is logged in stay logged in.
  await (await db()).auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/signup");
}
