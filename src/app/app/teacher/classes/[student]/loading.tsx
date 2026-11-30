import { BackToClasses, StudentClassesShell } from "@/app/app/admin/classes/[student]/shell";

// A student's schedule while it loads (without this the Classes cards'
// skeleton would show)
export default function TeacherStudentClassesLoading() {
  return (
    <div className="space-y-6">
      <BackToClasses href="/app/teacher/classes" />
      <StudentClassesShell />
    </div>
  );
}
