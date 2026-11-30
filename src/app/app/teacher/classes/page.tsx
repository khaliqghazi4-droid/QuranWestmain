import { Suspense } from "react";
import { getServerSession } from "next-auth";
import { AlertCircle } from "lucide-react";
import { authOptions } from "@/lib/auth";
import { ClassStudents } from "@/app/app/admin/classes/class-students";
import { loadUpcomingClasses } from "@/app/app/admin/classes/load-classes";
import { ClassesShell, WEEKS_AHEAD } from "@/app/app/admin/classes/shell";
import { TeacherClassesHeader } from "./shell";

// Times are relative to "now", so this page is never cached
export const dynamic = "force-dynamic";

// As on the admin's Classes page: one card per student with upcoming classes
// (only this teacher's), A–Z; a card opens that student's schedule
// (classes/[student]) with a Start Class on every class. The old single list
// is ClassesFilterableList in components/teacher, kept unused.
export default function TeacherClassesPage() {
  return (
    <div className="space-y-6">
      <TeacherClassesHeader />
      <Suspense fallback={<ClassesShell />}>
        <ClassesData />
      </Suspense>
    </div>
  );
}

async function ClassesData() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) return null;

  const now = Date.now();
  try {
    const classes = await loadUpcomingClasses(now, undefined, session.user.id);
    return (
      <ClassStudents
        classes={classes}
        generatedAt={now}
        weeksAhead={WEEKS_AHEAD}
        basePath="/app/teacher/classes"
        showTeacher={false}
      />
    );
  } catch (e) {
    console.error("[teacher/classes] load failed", e);
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-destructive/30 bg-destructive/10 p-4 text-sm text-destructive">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
        <div>
          <p className="font-semibold">Couldn&apos;t load your classes</p>
          <p className="mt-0.5 text-xs opacity-80">Refresh the page in a moment.</p>
        </div>
      </div>
    );
  }
}
