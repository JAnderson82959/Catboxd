import type { ReactNode } from "react";
import styles from "../app/pages.module.css";

/** Something that cannot be undone, which takes two steps to do. */
export function Danger({ label, children }: { label: string; children: ReactNode }) {
  return <details className={styles.danger}><summary>{label}</summary>{children}</details>;
}

export function DeleteButton({ label, warning, action, button = "Delete" }: { label: string; warning: string; action: () => Promise<void>; button?: string }) {
  return (
    <Danger label={label}>
      <form action={action} className="section">
        <p className="soft">{warning}</p>
        <div><button className="button danger">{button}</button></div>
      </form>
    </Danger>
  );
}
