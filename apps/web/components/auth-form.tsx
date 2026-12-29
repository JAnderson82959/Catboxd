"use client";

import Link from "next/link";
import { logIn, signUp } from "@/lib/auth-actions";
import { Field, Form } from "./form";

export function AuthForm({ mode, next }: { mode: "signup" | "login"; next?: string }) {
  const joining = mode === "signup";
  return (
    <div className="section">
      <Form action={joining ? signUp : logIn} button={joining ? "Create account" : "Log in"} once>
        {joining && <Field name="username" label="Username" autoComplete="username" required hint="This is public. Letters, numbers and underscores." />}
        <Field name="email" label="Email" type="email" autoComplete="email" required />
        <Field
          name="password" label="Password" type="password" required
          autoComplete={joining ? "new-password" : "current-password"} hint={joining ? "At least 8 characters." : undefined}
        />
        {next && <input type="hidden" name="next" value={next} />}
      </Form>
      {joining && <p className="muted">By creating an account, you agree to the <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy policy</Link>.</p>}
      {!joining && <p className="soft"><Link href="/forgot" className="underline">Forgot your password?</Link></p>}
      <p className="soft">
        {joining ? "Already have an account? " : "New here? "}
        <Link href={joining ? "/login" : "/signup"} className="underline">{joining ? "Log in" : "Create an account"}</Link>
      </p>
    </div>
  );
}
