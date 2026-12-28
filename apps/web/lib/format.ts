const at = (iso: string) => new Date(`${iso}T00:00:00Z`);
const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...options }).format(at(iso));

export const shortDate = (iso: string) => format(iso, { day: "numeric", month: "short" });
export const monthName = (iso: string) => format(iso, { month: "long" });
export const monthYear = (iso: string) => format(iso, { month: "long", year: "numeric" });
export const dayOfMonth = (iso: string) => format(iso, { day: "numeric" });

export function relativeDay(iso: string, now = new Date()): string {
  const days = Math.round((at(now.toISOString().slice(0, 10)).getTime() - at(iso).getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? format(iso, { weekday: "long" }) : shortDate(iso);
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
