import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import * as React from "react";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  Clock,
  LogIn,
  LogOut,
  AlertTriangle,
  TrendingUp,
  CalendarClock,
} from "lucide-react";
import { pktDayMidnightUTC } from "@/lib/pkt-day";
import {
  workdayMetrics,
  shiftLabel,
  fmtDurationHM,
  fmtMinutes,
  fmtPKT,
  fmtUK,
  type ShiftKind,
} from "@/lib/workday-metrics";
import { TeacherWorkdayCard } from "@/components/teacher/workday-card";

export const dynamic = "force-dynamic";

const DAYS_TO_SHOW = 30;

function fmtDate(d: Date) {
  return d.toLocaleDateString("en-US", {
    timeZone: "UTC",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

export default async function TeacherMyWorkdayPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  const teacherId = session.user.id;
  const today = pktDayMidnightUTC();
  const since = new Date(today.getTime() - (DAYS_TO_SHOW - 1) * 24 * 60 * 60 * 1000);

  const [me, records] = await Promise.all([
    prisma.user.findUnique({ where: { id: teacherId }, select: { shift: true } }),
    prisma.teacherAttendance.findMany({
      where: { teacherId, date: { gte: since, lte: today } },
      orderBy: { date: "desc" },
    }),
  ]);

  const shift = (me?.shift as ShiftKind) ?? null;
  const todayRecord = records.find((r) => r.date.getTime() === today.getTime()) ?? null;
  const todayMetrics = workdayMetrics(todayRecord, today, shift);

  const workdayInitial = {
    signedIn: !!todayRecord,
    signedOut: !!todayRecord?.signOutAt,
    signInAt: todayRecord?.signInAt.toISOString() ?? null,
    signOutAt: todayRecord?.signOutAt?.toISOString() ?? null,
  };

  const todayLabel = today.toLocaleDateString("en-US", {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Today's four figures, shown as one strip like the admin's stat strips
  const todayStats: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    value: string;
    sub: string;
    tone?: "late" | "overtime";
  }[] = [
    {
      label: "Check In",
      icon: LogIn,
      value: todayRecord ? `${fmtPKT(todayRecord.signInAt)} PKT` : "—",
      sub: todayRecord ? `${fmtUK(todayRecord.signInAt)} UK` : "Not signed in yet",
    },
    {
      label: "Check Out",
      icon: LogOut,
      value: todayRecord?.signOutAt ? `${fmtPKT(todayRecord.signOutAt)} PKT` : "—",
      sub: todayRecord?.signOutAt ? `${fmtUK(todayRecord.signOutAt)} UK` : todayRecord ? "Still working" : "—",
    },
    {
      label: "Late",
      icon: AlertTriangle,
      value: fmtMinutes(todayMetrics.lateMin),
      sub: !todayRecord ? "—" : todayMetrics.lateMin > 0 ? "After the shift start" : "On time",
      tone: todayMetrics.lateMin > 0 ? "late" : undefined,
    },
    {
      label: "Overtime",
      icon: TrendingUp,
      value: fmtMinutes(todayMetrics.overtimeMin),
      sub: "Past the shift end",
      tone: todayMetrics.overtimeMin > 0 ? "overtime" : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="My Workday" description={`Office hours: ${shiftLabel(shift)}`} />

      {/* Sign in / out first, as on the dashboard */}
      <TeacherWorkdayCard initial={workdayInitial} />

      {/* Today */}
      <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
        <div className="flex items-center gap-[10px] px-[20px] py-[14px]">
          <span className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <Clock className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold leading-[20px]">Today</h2>
            <p className="text-[12px] leading-[16px] text-muted-foreground">{todayLabel}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
          {todayStats.map((s, i) => (
            <div
              key={s.label}
              className={`flex items-center gap-[10px] px-[14px] py-[16px] sm:gap-[12px] sm:px-[20px] ${
                i % 2 === 1 ? "border-l border-border" : ""
              } ${i >= 2 ? "border-t border-border sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}
            >
              <span className="adm-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary sm:h-10 sm:w-10">
                <s.icon className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <p
                  className={`whitespace-nowrap text-[16px] font-bold leading-[22px] sm:text-[18px] sm:leading-[24px] ${
                    s.tone === "late" ? "text-amber-600" : s.tone === "overtime" ? "text-emerald-600" : ""
                  }`}
                >
                  {s.value}
                </p>
                <p className="text-[12px] leading-[16px] text-muted-foreground">{s.label}</p>
                <p className="truncate text-[11px] leading-[15px] text-muted-foreground">{s.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent records */}
      <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
        <div className="flex items-center gap-[10px] px-[20px] py-[14px]">
          <span className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <CalendarClock className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-[15px] font-bold leading-[20px]">Recent Records</h2>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              Last {DAYS_TO_SHOW} PKT days · {records.length} {records.length === 1 ? "record" : "records"}
            </p>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="adm-rows border-t border-border px-[20px] py-[40px] text-center text-[13px] text-muted-foreground">
            No attendance recorded yet.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto border-t border-border md:block">
              <table className="w-full min-w-[720px]">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                    <th className="px-[20px] py-[12px] font-semibold">Date</th>
                    <th className="px-[20px] py-[12px] font-semibold">Check In</th>
                    <th className="px-[20px] py-[12px] font-semibold">Check Out</th>
                    <th className="px-[20px] py-[12px] font-semibold">Hours</th>
                    <th className="px-[20px] py-[12px] font-semibold">Late</th>
                    <th className="px-[20px] py-[12px] font-semibold">Overtime</th>
                    <th className="px-[20px] py-[12px] font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="adm-rows divide-y divide-border">
                  {records.map((r) => {
                    const m = workdayMetrics(r, r.date, shift);
                    return (
                      <tr key={r.id} className="align-middle text-[13px] transition-colors hover:bg-muted/30">
                        <td className="whitespace-nowrap px-[20px] py-[12px] font-semibold tabular-nums">{fmtDate(r.date)}</td>
                        <td className="px-[20px] py-[12px]">
                          <TimeCell at={r.signInAt} />
                        </td>
                        <td className="px-[20px] py-[12px]">
                          {r.signOutAt ? <TimeCell at={r.signOutAt} /> : <span className="text-muted-foreground">—</span>}
                        </td>
                        <td className="px-[20px] py-[12px] font-bold">{m.workedMs > 0 ? fmtDurationHM(m.workedMs) : "—"}</td>
                        <td className="px-[20px] py-[12px]">
                          {m.lateMin > 0 ? (
                            <span className="font-semibold text-amber-600">{fmtMinutes(m.lateMin)}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-[20px] py-[12px]">
                          {m.overtimeMin > 0 ? (
                            <span className="font-semibold text-emerald-600">{fmtMinutes(m.overtimeMin)}</span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="px-[20px] py-[12px]">
                          <StatusBadge status={m.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Phones: one block per day instead of a sideways-scrolling table */}
            <ul className="adm-rows divide-y divide-border border-t border-border md:hidden">
              {records.map((r) => {
                const m = workdayMetrics(r, r.date, shift);
                return (
                  <li key={r.id} className="space-y-[8px] px-[16px] py-[14px]">
                    <div className="flex items-center justify-between gap-[8px]">
                      <p className="text-[13px] font-semibold tabular-nums">{fmtDate(r.date)}</p>
                      <StatusBadge status={m.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-[8px] text-[12px]">
                      <div>
                        <span className="block text-[11px] text-muted-foreground">Check in</span>
                        <TimeCell at={r.signInAt} />
                      </div>
                      <div>
                        <span className="block text-[11px] text-muted-foreground">Check out</span>
                        {r.signOutAt ? <TimeCell at={r.signOutAt} /> : <span className="text-muted-foreground">—</span>}
                      </div>
                    </div>
                    <p className="text-[12px] text-muted-foreground">
                      <span className="font-bold text-foreground">{m.workedMs > 0 ? fmtDurationHM(m.workedMs) : "—"}</span> worked
                      {m.lateMin > 0 && <span className="font-semibold text-amber-600"> · {fmtMinutes(m.lateMin)} late</span>}
                      {m.overtimeMin > 0 && (
                        <span className="font-semibold text-emerald-600"> · {fmtMinutes(m.overtimeMin)} overtime</span>
                      )}
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

// A time in PKT, with the same moment in UK time under it
function TimeCell({ at }: { at: Date }) {
  return (
    <div>
      <div className="font-bold">
        {fmtPKT(at)} <span className="text-[10px] font-semibold text-muted-foreground">PKT</span>
      </div>
      <div className="text-[11px] text-muted-foreground">{fmtUK(at)} UK</div>
    </div>
  );
}

function StatusBadge({ status }: { status: "On Time" | "Late" | "Working" | "Absent" }) {
  const map = {
    "On Time": "bg-emerald-500/15 text-emerald-700",
    Late: "bg-amber-500/15 text-amber-700",
    Working: "bg-primary/10 text-primary",
    Absent: "bg-destructive/15 text-destructive",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-[10px] py-[2px] text-[11px] font-bold ${map[status]}`}>
      {status}
    </span>
  );
}
