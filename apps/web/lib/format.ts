import { timeAgo } from "@catboxd/shared";

const at = (iso: string) => new Date(`${iso}T00:00:00Z`);
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(at(iso));

export const shortDate = (iso: string) => format(iso, { day: "numeric", month: "short" });
export const monthName = (iso: string) => format(iso, { month: "long" });
export const monthYear = (iso: string) => format(iso, { month: "long", year: "numeric" });
export const dayOfMonth = (iso: string) => format(iso, { day: "numeric" });

/** When an entry was made. Older ones show the date in the diary. */
export const entryTime = (entry: { createdAt: string; metOn: string }) => timeAgo(entry.createdAt) ?? shortDate(entry.metOn);

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
