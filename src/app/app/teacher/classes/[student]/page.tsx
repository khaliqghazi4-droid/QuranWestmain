import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { AlertCircle } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { ClassesBoard } from "@/app/app/admin/classes/classes-board";
import { findStudent } from "@/app/app/admin/classes/find-student";
import { loadUpcomingClasses } from "@/app/app/admin/classes/load-classes";
import { WEEKS_AHEAD } from "@/app/app/admin/classes/shell";
import { BackToClasses, StudentClassesShell } from "@/app/app/admin/classes/[student]/shell";
import { StudentCard } from "@/app/app/admin/classes/[student]/student-card";

// Times are relative to "now", so this page is never cached
export const dynamic = "force-dynamic";

// One of the teacher's students: their card and timetable, then their
// upcoming classes with this teacher, grouped by day, each with Start Class.
// Same parts as the admin's student schedule page.
export default function TeacherStudentClassesPage({ params }: { params: { student: string } }) {
  return (
    <div className="space-y-6">
      <BackToClasses href="/app/teacher/classes" />
      <Suspense fallback={<StudentClassesShell />}>
        <StudentClassesData studentKey={params.student} />
      </Suspense>
    </div>
  );
}

async function StudentClassesData({ studentKey }: { studentKey: string }) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const now = Date.now();
  let student: Awaited<ReturnType<typeof findStudent>>;
  let classes: Awaited<ReturnType<typeof loadUpcomingClasses>>;
  try {
    [student, classes] = await Promise.all([
      findStudent(studentKey),
      loadUpcomingClasses(now, studentKey, session.user.id),
    ]);
  } catch (e) {
    console.error("[teacher/classes/student] load failed", e);
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Couldn&apos;t load this student&apos;s classes</p>
          <p className="mt-0.5 text-xs opacity-80">Refresh the page in a moment.</p>
        </div>
      </div>
    );
  }
  // Only the teacher's own students: one with no classes with them is not shown
  if (!student || classes.length === 0) notFound();

  return (
    <div className="space-y-6">
      <StudentCard studentKey={studentKey} student={student} classes={classes} viewer="teacher" />
      <ClassesBoard classes={classes} generatedAt={now} weeksAhead={WEEKS_AHEAD} oneStudent viewer="teacher" />
    </div>
  );
}
