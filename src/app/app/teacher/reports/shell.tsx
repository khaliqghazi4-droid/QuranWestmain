import { PageHeader } from "@/components/dashboard/page-header";

// The page's header; its placeholder is the admin Reports page's skeleton
// (same tiles, card and rows), shown by page.tsx's Suspense and loading.tsx
export { ReportsShell as TeacherReportsShell } from "@/app/app/admin/reports/shell";

export function TeacherReportsHeader() {
  return (
    <PageHeader
      title="Student Progress Reports"
      description="Open a student's Report for their weekly report, built from your attendance, class records, hifz and targets"
    />
  );
}
