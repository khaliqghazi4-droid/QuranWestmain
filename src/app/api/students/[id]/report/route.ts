import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdminSession } from "@/lib/auth";
import { loadStudentReport } from "@/lib/student-report";
import { teachesStudent } from "@/lib/teacher-students";

// GET /api/students/[id]/report
// One student's report for the Reports page's pop-up: the same data as the
// admin's student page (StudentReportData). Admins see any student; a teacher
// sees the students they teach, without the phone number (their My Students
// page doesn't show it either).
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const isAdmin = isAdminSession(session);
  const user = session?.user;
  const isTeacher = user?.role === "TEACHER";
  if (!isAdmin && !isTeacher) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (isTeacher && !(await teachesStudent(user!.id, params.id))) {
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  }

  const report = await loadStudentReport(params.id);
  if (!report) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (isTeacher) report.student.phone = null;
  return NextResponse.json(report);
}
