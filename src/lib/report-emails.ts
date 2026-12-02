import { prisma } from "@/lib/prisma";
import { ACTIVE_STUDENT } from "@/lib/auth";
import { loadPeriodReport } from "@/lib/period-report";
import { markMissedClassesAbsent } from "@/lib/auto-absent";
import { addDaysYmd, periodOf, todayPkt, type Period } from "@/lib/report-period";
import { sendBatchEmails, type OutgoingEmail } from "@/lib/email";
import { renderReportEmail } from "@/lib/report-email-html";

// The weekly and monthly report emails. A daily cron (/api/cron/daily) sends
// last week's reports on Monday at 8 PM PKT and last month's on the 1st, to
// each active student and their parent emails; the admin's Report Emails page
// previews, dry-runs, sends early and resends. Every email is logged
// (ReportEmail), every send too (ReportRun), and a student's report for a
// period goes once unless an admin resends it.

export type EmailKind = "week" | "month";
export const EMAIL_KINDS: EmailKind[] = ["week", "month"];

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const RUN_STALE_MS = 10 * 60 * 1000;
const utcMidnight = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function getReportSettings() {
  return prisma.reportEmailSettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });
}

// The period a scheduled send reports on: the last finished one
export const lastFinishedPeriod = (kind: EmailKind, today: string = todayPkt()): Period =>
  periodOf(kind, addDaysYmd(periodOf(kind, today).start, -1));

// Is a report due today (PKT)? Monday for last week, the 1st for last month
export function dueToday(today: string = todayPkt()): EmailKind[] {
  const due: EmailKind[] = [];
  if (new Date(`${today}T00:00:00.000Z`).getUTCDay() === 1) due.push("week");
  if (today.endsWith("-01")) due.push("month");
  return due;
}

export type PlanRow = {
  studentId: string;
  name: string;
  image: string | null;
  email: string;
  parentEmails: string[];
  recipients: string[];
  action: "send" | "skip";
  reason: string | null; // why it is skipped
  sent: { at: string; by: string } | null; // the last time it went
};

// Who gets the report for this period, and who is skipped and why. `studentId`:
// that student only (a hand send: never skipped for an empty period).
// `force`: send again to those who already had it.
export async function planReports(
  kind: EmailKind,
  periodStart: string,
  { studentId, force = false }: { studentId?: string; force?: boolean } = {}
) {
  const settings = await getReportSettings();
  const period = periodOf(kind, periodStart);
  const dayFrom = utcMidnight(period.start);
  const dayTo = utcMidnight(addDaysYmd(period.end, 1));
  const from = new Date(dayFrom.getTime() - PKT_OFFSET_MS);
  const to = new Date(dayTo.getTime() - PKT_OFFSET_MS);

  const students = await prisma.user.findMany({
    where: {
      ...ACTIVE_STUDENT,
      suspendedAt: null,
      // enrolled before the period ended
      studentEnrollments: { some: { startedAt: { lt: to } } },
      ...(studentId ? { id: studentId } : {}),
    },
    select: { id: true, name: true, email: true, image: true, parentEmails: true },
    orderBy: { name: "asc" },
  });
  const ids = students.map((s) => s.id);

  const [staff, sentRows, marks, records, lessons, hifz, targets] = await Promise.all([
    // Never email a teacher or an admin, even if their address is on a student
    prisma.user.findMany({ where: { role: { in: ["TEACHER", "ADMIN"] } }, select: { email: true } }),
    prisma.reportEmail.findMany({
      where: { kind, periodStart: dayFrom, status: "SENT", studentId: { in: ids } },
      select: { studentId: true, sentAt: true, sentById: true },
      orderBy: { sentAt: "desc" },
    }),
    // Anything recorded in the period (for "nothing recorded")
    prisma.bookingAttendance.groupBy({ by: ["studentId"], where: { studentId: { in: ids }, date: { gte: dayFrom, lt: dayTo } }, _count: { _all: true } }),
    prisma.classRecord.groupBy({ by: ["studentId"], where: { studentId: { in: ids }, date: { gte: dayFrom, lt: dayTo } }, _count: { _all: true } }),
    prisma.lessonCompletion.groupBy({ by: ["studentId"], where: { studentId: { in: ids }, completedAt: { gte: from, lt: to } }, _count: { _all: true } }),
    prisma.surahProgress.groupBy({ by: ["studentId"], where: { studentId: { in: ids }, updatedAt: { gte: from, lt: to } }, _count: { _all: true } }),
    prisma.studentTarget.groupBy({
      by: ["studentId"],
      where: { studentId: { in: ids }, OR: [{ createdAt: { gte: from, lt: to } }, { closedAt: { gte: from, lt: to } }] },
      _count: { _all: true },
    }),
  ]);
  const staffEmails = new Set(staff.map((s) => s.email.toLowerCase()));
  const active = new Set([...marks, ...records, ...lessons, ...hifz, ...targets].map((g) => g.studentId));
  const senderIds = Array.from(new Set(sentRows.map((r) => r.sentById).filter((x): x is string => !!x)));
  const senders = senderIds.length
    ? await prisma.user.findMany({ where: { id: { in: senderIds } }, select: { id: true, name: true } })
    : [];
  const senderName = new Map(senders.map((s) => [s.id, s.name]));
  const lastSent = new Map<string, { at: string; by: string }>();
  for (const r of sentRows) {
    if (!lastSent.has(r.studentId)) {
      lastSent.set(r.studentId, {
        at: r.sentAt.toISOString(),
        by: r.sentById ? senderName.get(r.sentById) ?? "an admin" : "scheduled send",
      });
    }
  }

  const rows: PlanRow[] = students.map((s) => {
    const candidates = [s.email, ...(settings.includeParents ? s.parentEmails : [])]
      .map((x) => x.trim().toLowerCase())
      .filter((x) => EMAIL_RE.test(x));
    const unique = Array.from(new Set(candidates));
    const recipients = unique.filter((x) => !staffEmails.has(x));
    const sent = lastSent.get(s.id) ?? null;
    let reason: string | null = null;
    if (recipients.length === 0) reason = unique.length ? "Email on file is a teacher's address" : "No email on file";
    else if (sent && !force) reason = "Already sent";
    else if (!studentId && settings.skipEmpty && !active.has(s.id)) reason = `Nothing recorded this ${kind}`;
    return {
      studentId: s.id,
      name: s.name,
      image: s.image,
      email: s.email,
      parentEmails: s.parentEmails,
      recipients,
      action: reason ? "skip" : "send",
      reason,
      sent,
    };
  });

  return { period, settings, rows };
}

// Builds one student's email (for sending, and for the admin's preview).
// `assetBase`: where the email's images are served (the live site by
// default; the admin's own server for a preview, so it shows before deploys)
export async function buildReportEmail(
  studentId: string,
  kind: EmailKind,
  periodStart: string,
  opening: string | null,
  closing: string | null,
  assetBase?: string
) {
  const report = await loadPeriodReport(studentId, kind, periodStart);
  if (!report) return null;
  return renderReportEmail(report, { opening, closing, assetBase });
}

// Runs `jobs` a few at a time
async function pool<T, R>(items: T[], size: number, job: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await job(items[i]);
      }
    })
  );
  return out;
}

export type RunResult =
  | { busy: string }
  | {
      runId: string | null; // null on a dry run
      period: Period;
      sent: number;
      skipped: number;
      failed: number;
      details: { studentId: string; name: string; result: "sent" | "skipped" | "failed" | "would send"; reason: string | null }[];
    };

// Sends the reports of a period (or, with dryRun, only says what would happen)
export async function runReports({
  kind,
  periodStart,
  trigger,
  by,
  studentId,
  force = false,
  dryRun = false,
}: {
  kind: EmailKind;
  periodStart: string;
  trigger: "scheduled" | "manual" | "single";
  by: { id: string; name: string } | null;
  studentId?: string;
  force?: boolean;
  dryRun?: boolean;
}): Promise<RunResult> {
  if (!dryRun) {
    // One send at a time: a second press while one runs is turned away
    const running = await prisma.reportRun.findFirst({
      where: { status: "RUNNING", startedAt: { gt: new Date(Date.now() - RUN_STALE_MS) } },
      select: { startedBy: true },
    });
    if (running) return { busy: running.startedBy ?? "the scheduled send" };
    // Classes unmarked for 24 hours are Absent before the reports are built
    await markMissedClassesAbsent();
  }

  const { period, settings, rows } = await planReports(kind, periodStart, { studentId, force });
  const toSend = rows.filter((r) => r.action === "send");
  const skipped = rows.filter((r) => r.action === "skip");

  if (dryRun) {
    return {
      runId: null,
      period,
      sent: toSend.length,
      skipped: skipped.length,
      failed: 0,
      details: rows.map((r) => ({
        studentId: r.studentId,
        name: r.name,
        result: r.action === "send" ? "would send" : "skipped",
        reason: r.reason,
      })),
    };
  }

  const run = await prisma.reportRun.create({
    data: {
      kind,
      periodStart: utcMidnight(period.start),
      trigger,
      startedById: by?.id ?? null,
      startedBy: by?.name ?? null,
    },
  });

  try {
    const built = await pool(toSend, 4, async (r) => ({
      row: r,
      email: await buildReportEmail(r.studentId, kind, period.start, settings.opening, settings.closing),
    }));
    const ready = built.filter((b): b is { row: PlanRow; email: NonNullable<typeof b.email> } => !!b.email);
    const outgoing: OutgoingEmail[] = ready.map((b) => ({ to: b.row.recipients, ...b.email }));
    const results = await sendBatchEmails(outgoing);

    await prisma.reportEmail.createMany({
      data: ready.map((b, i) => ({
        studentId: b.row.studentId,
        kind,
        periodStart: utcMidnight(period.start),
        recipients: b.row.recipients,
        status: results[i].ok ? "SENT" : "FAILED",
        error: results[i].error,
        runId: run.id,
        sentById: by?.id ?? null,
      })),
    });

    const sentIds = new Set(ready.filter((_, i) => results[i].ok).map((b) => b.row.studentId));
    const errorOf = new Map(ready.map((b, i) => [b.row.studentId, results[i].error]));
    const details = rows.map((r) => ({
      studentId: r.studentId,
      name: r.name,
      result: (r.action === "skip" ? "skipped" : sentIds.has(r.studentId) ? "sent" : "failed") as "sent" | "skipped" | "failed",
      reason: r.action === "skip" ? r.reason : sentIds.has(r.studentId) ? null : errorOf.get(r.studentId) ?? "Report could not be built",
    }));
    const sent = details.filter((d) => d.result === "sent").length;
    const failed = details.filter((d) => d.result === "failed").length;

    await prisma.reportRun.update({
      where: { id: run.id },
      data: { status: "DONE", sent, skipped: skipped.length, failed, details, finishedAt: new Date() },
    });
    return { runId: run.id, period, sent, skipped: skipped.length, failed, details };
  } catch (e) {
    await prisma.reportRun.update({
      where: { id: run.id },
      data: { status: "FAILED", finishedAt: new Date(), details: { error: e instanceof Error ? e.message : String(e) } },
    });
    throw e;
  }
}

// The scheduled part of the daily cron: today's due reports, if auto-send is on
export async function runScheduledReports(today: string = todayPkt()) {
  const settings = await getReportSettings();
  const due = dueToday(today);
  if (!settings.autoSend || due.length === 0) return { due, ran: [] as RunResult[] };
  const ran: RunResult[] = [];
  for (const kind of due) {
    ran.push(await runReports({ kind, periodStart: lastFinishedPeriod(kind, today).start, trigger: "scheduled", by: null }));
  }
  return { due, ran };
}
