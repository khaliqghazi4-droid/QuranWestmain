import { PageHeader } from "@/components/dashboard/page-header";
import { WEEKS_AHEAD } from "@/app/app/admin/classes/shell";

// The teacher's Classes page header; page.tsx shows it over its Suspense,
// loading.tsx while navigating here. The cards and the schedule pages are the
// admin's (class-students.tsx, classes-board.tsx) with teacher options.
export function TeacherClassesHeader() {
  return (
    <PageHeader
      title="My Classes"
      description={`Your students with classes in the next ${WEEKS_AHEAD} weeks, A–Z. Open a student to see their schedule (Pakistan time, PKT)`}
    />
  );
}
