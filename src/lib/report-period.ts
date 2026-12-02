import { pktDayYmd } from "@/lib/pkt-day";

// The report periods: a week (Monday to Sunday), a month (the 1st to its
// last day) or a year (1 January to 31 December), all PKT calendar days
// written "YYYY-MM-DD". No database here, so the report pop-up (a client
// component) can use it too.

export type PeriodKind = "week" | "month" | "year";
export const PERIOD_KINDS: PeriodKind[] = ["week", "month", "year"];

export type Period = {
  kind: PeriodKind;
  start: string; // first day
  end: string; // last day (inclusive)
  label: string; // "30 Nov – 6 Dec 2026", "December 2026", "2026"
};

export const isYmd = (s: string | null | undefined): s is string =>
  !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00.000Z`));

export const isPeriodKind = (s: string | null | undefined): s is PeriodKind =>
  !!s && (PERIOD_KINDS as string[]).includes(s);

export function addDaysYmd(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// The Monday of the week a day falls in (Sunday ends the week)
export function mondayOf(ymd: string): string {
  const dow = new Date(`${ymd}T00:00:00.000Z`).getUTCDay(); // 0 = Sunday
  return addDaysYmd(ymd, dow === 0 ? -6 : 1 - dow);
}

export const todayPkt = (now: Date = new Date()) => pktDayYmd(now);

const fmt = (ymd: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(`${ymd}T00:00:00.000Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });

// "23 – 29 Nov 2026", "30 Nov – 6 Dec 2026", "29 Dec 2025 – 4 Jan 2026"
export function weekRangeLabel(monday: string): string {
  const sunday = addDaysYmd(monday, 6);
  const sameYear = monday.slice(0, 4) === sunday.slice(0, 4);
  const sameMonth = monday.slice(0, 7) === sunday.slice(0, 7);
  const from = sameMonth
    ? fmt(monday, { day: "numeric" })
    : fmt(monday, sameYear ? { day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
  return `${from} – ${fmt(sunday, { day: "numeric", month: "short", year: "numeric" })}`;
}

// The period of a kind that a day falls in
export function periodOf(kind: PeriodKind, ymd: string): Period {
  if (kind === "week") {
    const start = mondayOf(ymd);
    return { kind, start, end: addDaysYmd(start, 6), label: weekRangeLabel(start) };
  }
  const year = Number(ymd.slice(0, 4));
  if (kind === "year") {
    return { kind, start: `${year}-01-01`, end: `${year}-12-31`, label: String(year) };
  }
  const month = Number(ymd.slice(5, 7)); // 1–12
  const start = `${ymd.slice(0, 7)}-01`;
  // Day 0 of the next month is this month's last day
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { kind, start, end, label: fmt(start, { month: "long", year: "numeric" }) };
}

export const previousPeriod = (p: Period) => periodOf(p.kind, addDaysYmd(p.start, -1));

// Every period from the one holding `first` to the one holding `last`, newest first
export function listPeriods(kind: PeriodKind, first: string, last: string): Period[] {
  const out: Period[] = [];
  for (let p = periodOf(kind, last); p.end >= first && out.length < 1000; p = previousPeriod(p)) out.push(p);
  return out;
}
