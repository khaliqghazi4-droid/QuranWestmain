import { PageHeader } from "@/components/dashboard/page-header";
import { Bone, SkeletonAvatar, SkeletonCard } from "@/components/dashboard/skeleton";

// The page's header and its placeholder: loading.tsx while navigating here,
// and the Reports screen while the first report loads

export function StudentReportsHeader() {
  return (
    <PageHeader
      title="My Reports"
      description="Your weekly, monthly and yearly progress, from what your teachers record after each class"
    />
  );
}

// The toolbar (tabs, period), then the report's header card and two cards
export function StudentReportsShell({ withToolbar = true }: { withToolbar?: boolean }) {
  return (
    <div className="space-y-[20px]">
      {withToolbar && (
        <SkeletonCard>
          <div className="flex flex-wrap items-center gap-[12px] px-[16px] py-[12px] sm:px-[20px]">
            <Bone className="h-9 w-[230px] rounded-full" />
            <Bone className="h-9 w-[200px] rounded-full sm:ml-auto" />
          </div>
        </SkeletonCard>
      )}
      <SkeletonCard>
        <div className="flex items-center gap-[16px] px-[20px] py-[18px]">
          <SkeletonAvatar size={64} />
          <div className="min-w-0 flex-1 space-y-[8px]">
            <Bone className="h-3 w-40 max-w-full" />
            <Bone className="h-5 w-48 max-w-full" />
            <Bone className="h-5 w-64 max-w-full rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-[12px] border-t border-border px-[16px] py-[14px] sm:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-[10px]">
              <Bone className="h-9 w-9 rounded-xl" />
              <div className="space-y-[6px]">
                <Bone className="h-4 w-10" />
                <Bone className="h-3 w-16" />
              </div>
            </div>
          ))}
        </div>
      </SkeletonCard>
      <div className="grid gap-[20px] lg:grid-cols-2">
        {[0, 1].map((c) => (
          <SkeletonCard key={c}>
            <div className="space-y-[12px] p-[20px]">
              <Bone className="h-4 w-28" />
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="flex items-center gap-[12px]">
                  <Bone className="h-11 w-11 rounded-lg" />
                  <div className="min-w-0 flex-1 space-y-[6px]">
                    <Bone className="h-3.5 w-40 max-w-full" />
                    <Bone className="h-3 w-28 max-w-full" />
                  </div>
                </div>
              ))}
            </div>
          </SkeletonCard>
        ))}
      </div>
    </div>
  );
}
