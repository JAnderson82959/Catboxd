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

/** The same, with the year for anything from an earlier one. */
export const ratedOn = (entry: { createdAt: string; metOn: string }) =>
  timeAgo(entry.createdAt) ?? (entry.metOn.startsWith(new Date().getUTCFullYear().toString()) ? shortDate(entry.metOn) : format(entry.metOn, { day: "numeric", month: "short", year: "numeric" }));

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
