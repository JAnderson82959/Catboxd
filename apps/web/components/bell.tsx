"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { openNotifications } from "@/lib/notification-actions";
import styles from "./ui.module.css";

/** The bell in the header. The list is only fetched when it is opened, which also marks it seen. */
export function Bell({ count }: { count: number }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ReactNode>(null);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const toggle = async () => {
    setOpen(!open);
    if (open) return;
    setList(<p className="soft">Loading…</p>);
    setList(await openNotifications().catch(() => <p className="soft">Your notifications could not be loaded. Try again in a moment.</p>));
  };
  return (
    <div
      ref={root}
      className={styles.bell}
      // Closes when a keyboard moves past the end of the list.
      onBlur={(e) => { if (e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button
        ref={button} type="button" className={styles.icon} title="Notifications" onClick={toggle}
        aria-label={count ? `Notifications, ${count} new` : "Notifications"} aria-expanded={open} aria-controls="notifications"
      >
        <svg aria-hidden width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10zM10 20.5a2.3 2.3 0 0 0 4 0" /></svg>
        {count > 0 && <span aria-hidden className={styles.count}>{count > 99 ? "99+" : count}</span>}
      </button>
      <div
        id="notifications" role="region" aria-label="Notifications" aria-live="polite" hidden={!open} className={styles.dropdown}
        onClick={(e) => { if ((e.target as Element).closest("a")) setOpen(false); }}
      >
        {list}
      </div>
    </div>
  );
}
