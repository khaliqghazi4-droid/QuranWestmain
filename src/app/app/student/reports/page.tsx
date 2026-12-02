import { getStudentViewer } from "@/lib/auth";
import { StudentReportsHeader } from "./shell";
import { StudentReports } from "./student-reports";

// Always fresh: the report is what teachers record, and it should show the
// moment they save it
export const dynamic = "force-dynamic";

// The student's own Weekly / Monthly / Yearly reports: the same report their
// teacher and the admin see (loadPeriodReport), loaded in the browser and
// refreshed on its own
export default async function StudentReportsPage() {
  const viewer = await getStudentViewer();
  if (!viewer) return null;
  return (
    <div className="space-y-6">
      <StudentReportsHeader />
      <StudentReports studentId={viewer.id} />
    </div>
  );
}
