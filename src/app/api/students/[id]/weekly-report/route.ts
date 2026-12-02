import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { loadWeeklyReport } from "@/lib/weekly-report";
import { isYmd, mondayOf, thisWeekMonday } from "@/lib/report-week";
import { staffCanSeeStudent } from "@/lib/teacher-students";

export const dynamic = "force-dynamic";

// GET /api/students/[id]/weekly-report?week=YYYY-MM-DD
// The student's weekly report for the week that day falls in (this week when
// left out). Admins see any student, teachers the students they teach.
export async function GET(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await staffCanSeeStudent(session.user, params.id))) {
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  }

  const week = new URL(req.url).searchParams.get("week");
  const monday = isYmd(week) ? mondayOf(week) : thisWeekMonday();

  const report = await loadWeeklyReport(params.id, monday);
  if (!report) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(report);
}
