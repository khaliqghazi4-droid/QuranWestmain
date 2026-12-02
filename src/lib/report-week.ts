import { pktDayYmd } from "@/lib/pkt-day";

// The weekly report's week: Monday to Sunday, PKT calendar days, written
// "YYYY-MM-DD" (the Monday). No database here, so the report pop-up (a
// client component) can use it too.

export const isYmd = (s: string | null | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00.000Z`));

export function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The Monday of the week a day falls in
export function mondayOf(ymd: string): string {
  const dow = new Date(`${ymd}T00:00:00.000Z`).getUTCDay(); // 0 = Sunday
  return addDaysYmd(ymd, dow === 0 ? -6 : 1 - dow);
}

export function thisWeekMonday(now: Date = new Date()): string {
  return mondayOf(pktDayYmd(now));
}

// "23 – 29 Nov 2026", "30 Nov – 6 Dec 2026", "29 Dec 2025 – 4 Jan 2026"
export function weekRangeLabel(monday: string): string {
  const start = new Date(`${monday}T00:00:00.000Z`);
  const end = new Date(`${addDaysYmd(monday, 6)}T00:00:00.000Z`);
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) =>
    d.toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });
  const sameYear = start.getUTCFullYear() === end.getUTCFullYear();
  const sameMonth = sameYear && start.getUTCMonth() === end.getUTCMonth();
  const from = sameMonth
    ? fmt(start, { day: "numeric" })
    : fmt(start, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  return `${from} – ${fmt(end, { day: "numeric", month: "short", year: "numeric" })}`;
}
