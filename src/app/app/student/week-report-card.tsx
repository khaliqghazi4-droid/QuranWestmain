import Link from "next/link";
import { ClipboardCheck, MessageSquareText, NotebookPen, Target, CalendarCheck } from "lucide-react";
import { loadPeriodReport } from "@/lib/period-report";
import { ensureAutoAbsent } from "@/lib/auto-absent";

// The student dashboard's look at this week's report: the period, four
// figures and the latest teacher comment, with a link to the full report
// (Reports). Admin card style, as "Your Courses" below it.
// Sizes written out: Bootstrap's .text-sm/.text-xs have no line height.

const INK = { green: "text-emerald-600", amber: "text-amber-600", red: "text-rose-600", muted: "text-muted-foreground" };
const toneOf = (pct: number | null, green: number, amber: number) =>
  pct === null ? INK.muted : pct >= green ? INK.green : pct >= amber ? INK.amber : INK.red;

export async function WeekReportCard({ studentId }: { studentId: string }) {
  await ensureAutoAbsent();
  const r = await loadPeriodReport(studentId, "week", null);
  if (!r) return null;

  const held = r.classes.filter((c) => c.status !== "UPCOMING").length;
  const latestComment = [...r.classes].reverse().find((c) => c.record?.comment);
  const targetsPct = r.targetsDone.total ? Math.round((r.targetsDone.done / r.targetsDone.total) * 100) : null;
  const figures = [
    {
      icon: ClipboardCheck,
      label: "Attendance",
      value: r.attendance.pct === null ? "0%" : `${r.attendance.pct}%`,
      ink: toneOf(r.attendance.pct, 90, 75),
    },
    {
      icon: NotebookPen,
      label: "Homework done",
      value: r.homework.pct === null ? "0%" : `${r.homework.pct}%`,
      ink: toneOf(r.homework.pct, 80, 50),
    },
    {
      icon: Target,
      label: "Targets done",
      value: r.targetsDone.total ? `${r.targetsDone.done}/${r.targetsDone.total}` : "0/0",
      ink: toneOf(targetsPct, 80, 50),
    },
    {
      icon: CalendarCheck,
      label: "Classes so far",
      value: `${held}/${r.classes.length}`,
      ink: INK.muted,
    },
  ];

  return (
    <div className="adm-glass rounded-xl border border-border bg-card p-3">
      <div className="mb-3 flex items-center justify-between gap-[8px]">
        <div className="min-w-0">
          <h2 className="text-[14px] font-bold leading-[20px]">This week&apos;s report</h2>
          <p className="mt-0.5 truncate text-[11px] leading-[15px] text-muted-foreground">{r.period.label}</p>
        </div>
        <Link
          href="/app/student/reports"
          className="adm-badge shrink-0 rounded-full px-[10px] py-[4px] text-[11px] font-semibold leading-[16px] text-primary transition-[filter,box-shadow] hover:text-accent"
        >
          View full report
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {figures.map((f) => (
          <div key={f.label} className="adm-tile flex items-center gap-[10px] rounded-lg border border-border bg-background p-2.5">
            <span className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <f.icon className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className={`text-[15px] font-bold leading-[19px] tabular-nums ${f.ink}`}>{f.value}</p>
              <p className="text-[10.5px] leading-[14px] text-muted-foreground">{f.label}</p>
            </div>
          </div>
        ))}
      </div>

      {latestComment && (
        <div className="adm-tile mt-2 flex items-start gap-[10px] rounded-lg border border-border bg-background p-2.5">
          <span className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <MessageSquareText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="text-[10.5px] leading-[14px] text-muted-foreground">
              {latestComment.teacherName} ·{" "}
              {new Date(latestComment.date).toLocaleDateString("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" })}
            </p>
            <p className="mt-[2px] line-clamp-2 text-[12.5px] leading-[18px]">{latestComment.record!.comment}</p>
          </div>
        </div>
      )}
    </div>
  );
}
