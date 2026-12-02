import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdminSession } from "@/lib/auth";
import { isYmd } from "@/lib/report-period";
import { buildReportEmail, getReportSettings, planReports } from "@/lib/report-emails";

export const dynamic = "force-dynamic";

// GET /api/admin/report-emails/preview?kind=week|month&date=YYYY-MM-DD&studentId=…
// The email exactly as it would go: subject, recipients, HTML
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminSession(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind") === "month" ? "month" : "week";
  const date = searchParams.get("date");
  const studentId = searchParams.get("studentId");
  if (!isYmd(date) || !studentId) {
    return NextResponse.json({ error: "date and studentId are required" }, { status: 400 });
  }

  const [settings, plan] = await Promise.all([getReportSettings(), planReports(kind, date, { studentId, force: true })]);
  // Images from this server, so the preview shows them before they are deployed
  const email = await buildReportEmail(studentId, kind, date, settings.opening, settings.closing, new URL(req.url).origin);
  if (!email) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ ...email, recipients: plan.rows[0]?.recipients ?? [] });
}
