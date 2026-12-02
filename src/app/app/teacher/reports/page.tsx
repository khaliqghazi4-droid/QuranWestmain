import { Suspense } from "react";
import { unstable_cache } from "next/cache";
import { getServerSession } from "next-auth";
import { prisma } from "@/lib/prisma";
import { ACTIVE_STUDENT, authOptions } from "@/lib/auth";
import { taughtBy } from "@/lib/teacher-students";
import { ProgressReports } from "@/app/app/admin/reports/progress-reports";
import { TeacherReportsHeader, TeacherReportsShell } from "./shell";
import { ensureAutoAbsent } from "@/lib/auto-absent";

// The admin's Reports page, narrowed to the students this teacher teaches
// (the same check as their hifz marks and the report pop-up's API). The
// report itself builds from what the teacher records: attendance on each
// booked class, course progress and hifz on My Students, lessons.
const getTeacherReportsData = unstable_cache(
  async (teacherId: string) => {
    const students = await prisma.user.findMany({
      where: { ...ACTIVE_STUDENT, studentEnrollments: { some: taughtBy(teacherId) } },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        studentEnrollments: {
          select: {
            id: true,
            progress: true,
            course: { select: { id: true, name: true } },
            teacher: { select: { name: true } },
          },
          orderBy: { startedAt: "asc" },
        },
        bookingAttendance: { select: { status: true } },
      },
      orderBy: { name: "asc" },
    });
    const lessonCompletions = await prisma.lessonCompletion.groupBy({
      by: ["studentId"],
      where: { studentId: { in: students.map((s) => s.id) } },
      _count: { id: true },
    });
    return { students, lessonCompletions };
  },
  ["teacher-reports-v1"],
  { revalidate: 30 }
);

export const dynamic = "force-dynamic";

export default function TeacherReportsPage() {
  return (
    <div className="space-y-6">
      <TeacherReportsHeader />
      <Suspense fallback={<TeacherReportsShell />}>
        <ReportsData />
      </Suspense>
    </div>
  );
}

// A late student still came to class
const attended = (status: string) => status === "PRESENT" || status === "LATE";

async function ReportsData() {
  // Classes unmarked for 24 hours are marked Absent first (src/lib/auto-absent.ts)
  await ensureAutoAbsent();
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const { students, lessonCompletions } = await getTeacherReportsData(session.user.id);
  const completionsByStudent = new Map(lessonCompletions.map((lc) => [lc.studentId, lc._count.id]));

  const enrollments = students.flatMap((s) => s.studentEnrollments);
  const marks = students.flatMap((s) => s.bookingAttendance);
  const percent = (part: number, whole: number) => Math.round((part / whole) * 100);

  return (
    <ProgressReports
      viewer="teacher"
      students={students.map((s) => ({
        id: s.id,
        name: s.name,
        email: s.email,
        image: s.image,
        avgProgress: s.studentEnrollments.length
          ? Math.round(s.studentEnrollments.reduce((sum, e) => sum + e.progress, 0) / s.studentEnrollments.length)
          : 0,
        attendancePct: s.bookingAttendance.length
          ? percent(s.bookingAttendance.filter((a) => attended(a.status)).length, s.bookingAttendance.length)
          : null,
        classesMarked: s.bookingAttendance.length,
        lessonsCompleted: completionsByStudent.get(s.id) ?? 0,
        enrollments: s.studentEnrollments.map((e) => ({
          id: e.id,
          courseId: e.course.id,
          courseName: e.course.name,
          teacherName: e.teacher?.name ?? null,
          progress: e.progress,
        })),
      }))}
      stats={{
        students: students.length,
        avgProgress: enrollments.length
          ? Math.round(enrollments.reduce((sum, e) => sum + e.progress, 0) / enrollments.length)
          : 0,
        attendancePct: marks.length ? percent(marks.filter((a) => attended(a.status)).length, marks.length) : null,
        completed: enrollments.filter((e) => e.progress >= 100).length,
      }}
    />
  );
}
