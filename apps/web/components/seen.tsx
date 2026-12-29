"use client";

import { useEffect, useState } from "react";
import { markNotificationsSeen } from "@/lib/notification-actions";

/** Marks everything up to this time as seen once the page has opened, not when it is loaded ahead of a click. */
export function MarkSeen({ until }: { until: string }) {
  useEffect(() => {
    // If this fails they stay new, and are marked on the next visit.
    markNotificationsSeen(until).catch(() => {});
  }, [until]);
  return null;
}

/** Stays until the person leaves the page, although marking it seen refreshes the list. */
export function NewLabel({ isNew, className }: { isNew: boolean; className: string }) {
  const [first] = useState(isNew);
  return first ? <span className={className}>New</span> : null;
}
