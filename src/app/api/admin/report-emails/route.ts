import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { emailSetup } from "@/lib/email";
import { isYmd, listPeriods, todayPkt } from "@/lib/report-period";
import { lastFinishedPeriod, planReports, type EmailKind } from "@/lib/report-emails";

export const dynamic = "force-dynamic";

// GET /api/admin/report-emails?kind=week|month&date=YYYY-MM-DD
// The Report Emails page: the period (last week / last month by default),
// the periods to pick from, who gets the report and who is skipped and why,
// the settings, whether sending is set up, and the recent sends.
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminSession(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const kind: EmailKind = searchParams.get("kind") === "month" ? "month" : "week";
  const date = searchParams.get("date");
  const today = todayPkt();
  const start = isYmd(date) && date <= today ? date : lastFinishedPeriod(kind, today).start;

  const [{ period, settings, rows }, runs, first] = await Promise.all([
    planReports(kind, start),
    prisma.reportRun.findMany({
      orderBy: { startedAt: "desc" },
      take: 12,
      select: {
        id: true,
        kind: true,
        periodStart: true,
        trigger: true,
        startedBy: true,
        status: true,
        sent: true,
        skipped: true,
        failed: true,
        details: true,
        startedAt: true,
      },
    }),
    // The periods to list: from the first enrolment to now
    prisma.enrollment.findFirst({ orderBy: { startedAt: "asc" }, select: { startedAt: true } }),
  ]);
  const firstDay = first ? todayPkt(first.startedAt) : today;

  return NextResponse.json({
    period,
    periods: listPeriods(kind, firstDay < today ? firstDay : today, today).map((p) => ({ start: p.start, label: p.label })),
    settings,
    setup: emailSetup(),
    rows,
    runs,
  });
}
