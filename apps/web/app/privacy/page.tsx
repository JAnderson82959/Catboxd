import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/ui";
import { CONTACT } from "@/lib/contact";

export const metadata: Metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <>
      <Header />
      <main className="wrap page prose">
        <h1 className="title">Privacy</h1>
        <p className="muted">Last updated 29 December 2026</p>
        <h2>What anyone can see</h2>
        <p>Your username, name, picture, bio, pets, photos, ratings, reviews, comments, tags, diary, favorites, likes, and how many people you follow and are followed by are public. People do not need an account to see them, and search engines may list them.</p>
        <h2>What stays private</h2>
        <p>Your email address, your password, who you follow, who follows you, who you have blocked, and reports you send. People you follow can see that you follow them. Passwords are stored in a form we cannot read.</p>
        <h2>What we collect</h2>
        <p>What you type in or upload. When you add a photo through the site, details hidden in the file, such as where it was taken, are removed before it is sent.</p>
        <p>The companies that run the site for us also record technical details when you visit, such as your IP address and browser.</p>
        <h2>What we use it for</h2>
        <p>Running Catboxd, keeping it safe, and sending emails about your account and, if you turn them on, your pets.</p>
        <h2>Cookies</h2>
        <p>We only use cookies to log you in and keep you logged in.</p>
        <h2>Deleting your information</h2>
        <p>You can edit or delete your pets and diary entries at any time. You can delete your whole account in <Link href="/settings" className="underline">settings</Link>, which removes your profile, pets, photos, ratings and reviews, along with other people’s reviews of your pets. Reports you sent are kept without your name.</p>
        <p>If something you posted is reported, we keep a copy of the text with the report for up to 90 days, even if you delete it.</p>
        <p>If you cannot log in, or want a copy of your information, email <a href={`mailto:${CONTACT}`} className="underline">{CONTACT}</a>.</p>
        <h2>Changes</h2>
        <p>If this page changes, we will update the date at the top.</p>
      </main>
    </>
  );
}
