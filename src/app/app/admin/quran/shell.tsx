import { Bone, SkeletonCard } from "@/components/dashboard/skeleton";

// The Quran Reader's placeholders while it loads (loading.tsx): the same
// reader the student and teacher have (components/quran)

// The list: the tab row, the Verse of the Day banner, the Surah / Juz switch
// and the cards
export function QuranListShell() {
  return (
    <div className="space-y-6">
      <SkeletonCard className="inline-flex flex-wrap gap-[4px] p-[6px]">
        {[120, 136, 116, 120].map((w, i) => (
          <div key={i} style={{ width: w }}>
            <Bone className="h-9 rounded-xl" />
          </div>
        ))}
      </SkeletonCard>
      <div className="space-y-[6px]">
        <div className="text-[24px] font-bold leading-[32px]">Quran Reader</div>
        <Bone className="h-3.5 w-72 max-w-full" />
      </div>
      <div className="h-[220px] animate-pulse rounded-3xl bg-gradient-to-br from-primary via-accent to-primary opacity-80" />
      <SkeletonCard className="space-y-[16px] p-[24px]">
        <Bone className="h-11 w-full rounded-full sm:w-[300px]" />
        <div className="space-y-[6px]">
          <Bone className="h-5 w-44" />
          <Bone className="h-3 w-56 max-w-full" />
        </div>
        <QuranCards />
      </SkeletonCard>
    </div>
  );
}

// A surah or a juz: the back link and pager, the banner, then verse cards
export function QuranReadShell() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-[8px]">
        <Bone className="h-4 w-36" />
        <div className="flex gap-[8px]">
          <Bone className="h-8 w-28 rounded-full" />
          <Bone className="h-8 w-24 rounded-full" />
        </div>
      </div>
      <div className="h-[230px] animate-pulse rounded-3xl bg-gradient-to-br from-primary via-accent to-primary opacity-80" />
      {Array.from({ length: 3 }).map((_, i) => (
        <SkeletonCard key={i} className="space-y-[16px] p-[24px]">
          <div className="flex items-center justify-between">
            <Bone className="h-10 w-10 rounded-full" />
            <Bone className="h-8 w-8 rounded-full" />
          </div>
          <div className="flex justify-end">
            <Bone className="h-8 w-3/4" />
          </div>
          <Bone className="h-4 w-2/3" />
        </SkeletonCard>
      ))}
    </div>
  );
}

function QuranCards() {
  return (
    <div className="grid gap-[12px] sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 9 }).map((_, i) => (
        <div key={i} className="flex items-center gap-[16px] rounded-xl border-[1px] border-border bg-background p-[16px]">
          <Bone className="h-12 w-12 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-[8px]">
            <div className="flex justify-between gap-[8px]">
              <Bone className="h-3.5 w-24" />
              <Bone className="h-4 w-14" />
            </div>
            <Bone className="h-3 w-32 max-w-full" />
          </div>
        </div>
      ))}
    </div>
  );
}
