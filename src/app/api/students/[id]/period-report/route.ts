import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadPeriodReport } from "@/lib/period-report";
import { isPeriodKind, isYmd } from "@/lib/report-period";
import { staffCanSeeStudent } from "@/lib/teacher-students";
import { ensureAutoAbsent } from "@/lib/auto-absent";

export const dynamic = "force-dynamic";

// GET /api/students/[id]/period-report?kind=week|month|year&date=YYYY-MM-DD
// The student's report for the week, month or year that day falls in (the
// current one when left out), with the list of their periods for the
// dropdown. Admins see any student, teachers the students they teach, and a
// student their own (their Reports page and dashboard card).
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ownReport = session.user.role === "STUDENT" && session.user.id === params.id;
  if (!ownReport && !(await staffCanSeeStudent(session.user, params.id))) {
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const kind = searchParams.get("kind");
  const date = searchParams.get("date");

  // Classes unmarked for 24 hours count as Absent before the report reads them
  await ensureAutoAbsent();
  const report = await loadPeriodReport(params.id, isPeriodKind(kind) ? kind : "week", isYmd(date) ? date : null);
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(report);
}
