import { PageHeader } from "@/components/dashboard/page-header";
import { Bone, SkeletonCard, SkeletonTable } from "@/components/dashboard/skeleton";
import { StatTilesSkeleton } from "@/components/admin/stat-tiles";

// The page's header and its placeholder: loading.tsx while navigating here,
// and the Report Emails screen while its first data loads

export function ReportEmailsHeader() {
  return (
    <PageHeader
      title="Report Emails"
      description="Weekly and monthly progress reports, emailed to students and their parents"
    />
  );
}

// The toolbar, four tiles, then the students table
export function ReportEmailsShell() {
  return (
    <div className="space-y-6">
      <SkeletonCard>
        <div className="flex flex-wrap items-center gap-[12px] px-[16px] py-[14px] sm:px-[20px]">
          <Bone className="h-9 w-[170px] rounded-full" />
          <Bone className="h-9 w-[220px] rounded-full" />
          <div className="flex gap-[8px] lg:ml-auto">
            <Bone className="h-9 w-24 rounded-full" />
            <Bone className="h-9 w-28 rounded-full" />
          </div>
          <Bone className="h-3 w-full max-w-[420px]" />
        </div>
      </SkeletonCard>
      <StatTilesSkeleton labels={["Students", "Will send", "Already sent", "Skipped"]} />
      <SkeletonTable title="Students" columns={["Student", "Sends to", "Status", ""]} first="person" rows={5} />
    </div>
  );
}
