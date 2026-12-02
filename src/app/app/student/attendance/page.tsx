import { getStudentViewer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/dashboard/page-header";
import { CheckCircle2, XCircle, Clock, ClipboardCheck, TrendingUp } from "lucide-react";
import { StatTiles } from "@/components/admin/stat-tiles";
import { Empty, ReportCard, StatusPill } from "@/components/admin/student-report";
import { formatTime12h } from "@/lib/timezones";
import { ensureAutoAbsent } from "@/lib/auto-absent";

export const dynamic = "force-dynamic";

const percent = (part: number, whole: number) => Math.round((part / whole) * 100);
// `date` is the PKT calendar day stored at 00:00 UTC
const utcDay = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  d.toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

export default async function StudentAttendance() {
  const viewer = await getStudentViewer();
  // Classes unmarked for 24 hours are marked Absent first (src/lib/auto-absent.ts)
  await ensureAutoAbsent();
  if (!viewer) return null;

  // What teachers mark after each booked class (BookingAttendance), the same
  // records the admin's student report reads. The older Attendance table is
  // no longer written to, so this page used to show 0 forever.
  const records = await prisma.bookingAttendance.findMany({
    where: { studentId: viewer.id },
    orderBy: { date: "desc" },
    take: 100,
    select: {
      id: true,
      status: true,
      date: true,
      bookingSlot: {
        select: {
          startTime: true,
          duration: true,
          teacher: { select: { name: true } },
          enrollment: { select: { course: { select: { name: true } } } },
        },
      },
    },
  });

  const total = records.length;
  const present = records.filter((r) => r.status === "PRESENT").length;
  const late = records.filter((r) => r.status === "LATE").length;
  const absent = records.filter((r) => r.status === "ABSENT").length;
  // As on the admin's report: late counts as attended
  const overall = total === 0 ? null : percent(present + late, total);

  const tally = [
    { key: "present", label: "Present", icon: CheckCircle2, bar: "bg-emerald-500", count: present },
    { key: "late", label: "Late", icon: Clock, bar: "bg-amber-500", count: late },
    { key: "absent", label: "Absent", icon: XCircle, bar: "bg-destructive", count: absent },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title="Attendance"
        description={
          total === 0
            ? "Your attendance records will appear here once your teacher marks them"
            : `${total} ${total === 1 ? "class" : "classes"} marked · ${overall}% attended`
        }
      />

      {/* The admin's stat tiles: the first is the hero (navy, gold in dark mode) */}
      <StatTiles
        stats={[
          { icon: TrendingUp, label: "Overall", value: overall === null ? "—" : `${overall}%` },
          { icon: CheckCircle2, label: "Present", value: String(present) },
          { icon: Clock, label: "Late", value: String(late) },
          { icon: XCircle, label: "Absent", value: String(absent) },
        ]}
      />

      {/* The attendance card of the admin's student report */}
      <ReportCard
        title="Attendance records"
        count={total}
        action={
          total > 0 && <span className="text-[12px] leading-[16px] text-muted-foreground">Late counts as attended</span>
        }
      >
        {overall === null ? (
          <Empty icon={ClipboardCheck}>No classes marked yet. Your teacher marks attendance after each class.</Empty>
        ) : (
          <div className="grid gap-[16px] px-[20px] pb-[20px] md:grid-cols-[280px_minmax(0,1fr)]">
            {/* The rate, one bar split three ways, and the three counts */}
            <div className="adm-tile self-start rounded-xl border-[1px] border-border bg-background/60 p-[16px]">
              <p className="text-[34px] font-bold leading-[40px] tabular-nums">{overall}%</p>
              <p className="text-[12.5px] leading-[18px] text-muted-foreground">
                attended, of {total} {total === 1 ? "class" : "classes"} marked
              </p>
              <div className="mt-[14px] flex h-2.5 gap-[2px] overflow-hidden rounded-full bg-muted">
                {tally.map(
                  (t) =>
                    t.count > 0 && (
                      <div key={t.key} className={t.bar} style={{ width: `${(t.count / total) * 100}%` }} />
                    )
                )}
              </div>
              <ul className="mt-[14px] space-y-[10px]">
                {tally.map((t) => (
                  <li key={t.key} className="flex items-center gap-[10px]">
                    <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-lg text-white ${t.bar}`}>
                      <t.icon className="h-3.5 w-3.5" />
                    </span>
                    <span className="flex-1 text-[13px] leading-[18px]">{t.label}</span>
                    <span className="text-[14px] font-bold leading-[18px] tabular-nums">{t.count}</span>
                    <span className="w-[40px] text-right text-[12px] leading-[18px] text-muted-foreground tabular-nums">
                      {percent(t.count, total)}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Every marked class, newest first */}
            <div className="min-w-0">
              <p className="mb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">
                Your classes
              </p>
              <ul className="adm-rows divide-y divide-border overflow-hidden rounded-xl border-[1px] border-border">
                {records.map((r, i) => (
                  <li
                    key={r.id}
                    className="flex items-center gap-[12px] px-[14px] py-[10px] stagger-item"
                    style={{ animationDelay: `${Math.min(i * 20, 300)}ms` }}
                  >
                    <span className="adm-icon grid h-11 w-11 shrink-0 place-content-center rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 text-center text-primary">
                      <span className="block text-[15px] font-bold leading-[17px]">{utcDay(r.date, { day: "numeric" })}</span>
                      <span className="block text-[10px] font-semibold uppercase leading-[12px]">
                        {utcDay(r.date, { month: "short" })}
                      </span>
                    </span>
                    {/* Phones: the status moves under the course name */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13.5px] font-semibold leading-[19px]">
                        {r.bookingSlot.enrollment.course.name}
                      </p>
                      <div className="mt-[2px] flex min-w-0 items-center gap-[8px] sm:mt-[0px]">
                        <StatusPill status={r.status} className="inline-flex sm:hidden" />
                        <p className="min-w-0 truncate text-[12px] leading-[17px] text-muted-foreground">
                          {utcDay(r.date, { weekday: "short" })} · {formatTime12h(r.bookingSlot.startTime)} PKT
                          · {r.bookingSlot.duration} min · with {r.bookingSlot.teacher.name}
                        </p>
                      </div>
                    </div>
                    <StatusPill status={r.status} className="hidden sm:inline-flex" />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </ReportCard>
    </div>
  );
}
