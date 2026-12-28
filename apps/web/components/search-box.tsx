"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Searches while you type. Enter works too, and so does a page with no code loaded. */
export function SearchBox({ action, label, q }: { action: string; label: string; q: string }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => cancel, []);
  return (
    <Form action={action} role="search" onSubmit={cancel}>
      <input
        type="search" name="q" defaultValue={q} aria-label={label} placeholder={label} className="input"
        autoFocus autoComplete="off" maxLength={40}
        onChange={(e) => {
          const next = e.target.value.trim();
          cancel();
          timer.current = setTimeout(() => router.replace(next ? `${action}?q=${encodeURIComponent(next)}` : action, { scroll: false }), 250);
        }}
      />
    </Form>
  );
}
