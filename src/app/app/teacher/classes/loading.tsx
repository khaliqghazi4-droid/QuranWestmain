import { ClassesShell } from "@/app/app/admin/classes/shell";
import { TeacherClassesHeader } from "./shell";

export default function TeacherClassesLoading() {
  return (
    <div className="space-y-6">
      <TeacherClassesHeader />
      <ClassesShell />
    </div>
  );
}
