import { LIMITS } from "@catboxd/shared";
import type { Metadata } from "next";
import { Danger } from "@/components/danger";
import { Field, Form } from "@/components/form";
import { PhotoInput } from "@/components/photo";
import { Header, Heading } from "@/components/ui";
import { logOut } from "@/lib/auth-actions";
import { getBlocked, getEmail, requireViewer, wantsPetEmails } from "@/lib/data";
import { savePetEmails } from "@/lib/notification-actions";
import { unblockPerson } from "@/lib/safety-actions";
import { changeEmail, changePassword, deleteAccount, logOutEverywhere, saveProfile } from "@/lib/settings-actions";
import styles from "../pages.module.css";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const viewer = await requireViewer("/settings");
  const [email, blocked, petEmails] = await Promise.all([getEmail(), getBlocked(), wantsPetEmails()]);
  const currentPassword = { type: "password", autoComplete: "current-password", required: true } as const;
  return (
    <>
      <Header log={false} />
      <main className={`page ${styles.log}`}>
        <h1 className="title">Settings</h1>
        <section className="section">
          <Heading>Profile</Heading>
          <Form action={saveProfile} button="Save profile">
            {/* Starts afresh once a new photo is saved, so it is not sent twice. */}
            <PhotoInput key={viewer.photo} label="Add a photo" frame={1} round current={viewer.photo} />
            <Field name="name" label="Name" autoComplete="name" defaultValue={viewer.name} maxLength={LIMITS.displayName} required />
            <Field
              name="username" label="Username" autoComplete="off" defaultValue={viewer.username} maxLength={LIMITS.username} required
              hint="If you change this, links to your old profile address stop working."
            />
            <Field name="bio" label="Bio" type="multiline" defaultValue={viewer.bio} maxLength={LIMITS.bio} hint={`Up to ${LIMITS.bio} characters.`} />
          </Form>
        </section>
        <section className="section">
          <Heading>Notifications</Heading>
          <Form action={savePetEmails} button="Save">
            <label className="choice"><input type="checkbox" name="emails" defaultChecked={petEmails} />Email me when someone rates or reviews my pets</label>
          </Form>
        </section>
        <section className="section">
          <Heading>Email</Heading>
          <p className="soft" style={{ overflowWrap: "anywhere" }}>Your email is {email}. Only you can see it.</p>
          <Form action={changeEmail} button="Change email" clear>
            <Field name="email" label="New email" type="email" autoComplete="email" required />
            <Field name="password" label="Current password" {...currentPassword} />
          </Form>
        </section>
        <section className="section">
          <Heading>Password</Heading>
          <Form action={changePassword} button="Change password" clear>
            <Field name="current" label="Current password" {...currentPassword} />
            <Field name="password" label="New password" type="password" autoComplete="new-password" required hint="At least 8 characters." />
          </Form>
        </section>
        <section className="section" id="blocked">
          <Heading>Blocked people</Heading>
          {blocked.length === 0 && <p className="soft">You have not blocked anyone.</p>}
          <ul className={styles.results}>
            {blocked.map((p) => (
              <li key={p.id}>
                <span className={styles.what}><span className={styles.serif}>{p.name}</span><span className="muted">@{p.username}</span></span>
                <form action={unblockPerson.bind(null, p.id)}><button className="button quiet" aria-label={`Unblock ${p.name}`}>Unblock</button></form>
              </li>
            ))}
          </ul>
        </section>
        <section className="section">
          <Heading>Log out</Heading>
          <div className={styles.filters}>
            <form action={logOut}><button className="button quiet">Log out</button></form>
            <form action={logOutEverywhere}><button className="button quiet">Log out everywhere</button></form>
          </div>
          <p className="muted">Other devices can take up to an hour to log out.</p>
        </section>
        <section className="section">
          <Heading>Delete account</Heading>
          <p className="soft">
            This removes your profile, diary, photos and pets, along with everyone’s reviews of those pets. It cannot be undone.
          </p>
          <Danger label="Delete my account">
            <Form action={deleteAccount} button="Delete account" danger>
              <Field name="password" label="Current password" {...currentPassword} />
            </Form>
          </Danger>
        </section>
      </main>
    </>
  );
}
