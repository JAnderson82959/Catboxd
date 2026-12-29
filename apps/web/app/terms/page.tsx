import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/ui";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = { title: "Terms" };

export default function Terms() {
  return (
    <>
      <Header />
      <main className="wrap page prose">
        <h1 className="title">Terms</h1>
        <p className="muted">Last updated 28 December 2026</p>
        <p>By making an account, you agree to these terms.</p>
        <h2>Your account</h2>
        <p>You must be at least 13. Keep your password to yourself. You are responsible for what is posted from your account.</p>
        <h2>What you post</h2>
        <p>It stays yours. You let us store it and show it on Catboxd until you delete it. Only post photos you took or have permission to use, and only add pets that are yours.</p>
        <h2>What is not allowed</h2>
        <ul>
          <li>Harassment, threats, or hateful or sexual content.</li>
          <li>Cruelty to animals.</li>
          <li>Other people’s private information, such as home addresses.</li>
          <li>Spam, or pretending to be someone else.</li>
          <li>Anything illegal, or trying to break into or overload the site.</li>
        </ul>
        <p>You can report a person, pet, review or comment on its page. We may remove posts or close accounts that break these rules.</p>
        <h2>The site</h2>
        <p>Catboxd is free and provided as it is. It may change, stop working or shut down, and we cannot promise that nothing will be lost. As far as the law allows, we are not responsible for losses from using it.</p>
        <h2>Leaving</h2>
        <p>You can delete your account at any time in <Link href="/settings" className="underline">settings</Link>.</p>
        <h2>Contact</h2>
        <p>Email <a href={`mailto:${CONTACT}`} className="underline">{CONTACT}</a>. If these terms change, we will update the date at the top.</p>
      </main>
    </>
  );
}
