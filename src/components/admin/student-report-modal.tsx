"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  ArrowUpRight,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  FileText,
  Loader2,
  Mail,
  Printer,
  X,
} from "lucide-react";
import { ReportAction, StudentReport, type StudentReportData } from "@/components/admin/student-report";
import { WeeklyReport } from "@/components/admin/weekly-report";
import type { WeeklyReportData } from "@/lib/weekly-report";
import { addDaysYmd, mondayOf, thisWeekMonday, weekRangeLabel } from "@/lib/report-week";

type Tab = "overall" | "weekly";

// A student's report in a pop-up, opened by the Reports page's "Report"
// button. Two tabs: Overall (the same report as the student's own page) and
// Weekly (one week, Monday to Sunday, from what teachers recorded; arrows
// and a date box pick the week). Portalled into the dashboard shell, so
// printing shows the open report alone (globals.css, .adm-report) rather
// than the Reports page behind it; the shell keeps .admin-brand, so the
// admin colours still apply.
export function StudentReportModal({
  studentId,
  onClose,
  viewer = "admin",
}: {
  studentId: string;
  onClose: () => void;
  // teacher: their own Reports page, so links stay inside the teacher panel
  viewer?: "admin" | "teacher";
}) {
  const isTeacher = viewer === "teacher";
  // Teachers come here for the weekly report; the admin's pop-up opens as before
  const [tab, setTab] = React.useState<Tab>(isTeacher ? "weekly" : "overall");
  const [data, setData] = React.useState<StudentReportData | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [week, setWeek] = React.useState(() => thisWeekMonday());
  const [weekly, setWeekly] = React.useState<{ week: string; data: WeeklyReportData } | null>(null);
  const [weeklyError, setWeeklyError] = React.useState<string | null>(null);
  const currentWeek = thisWeekMonday();

  // Each tab loads when first opened
  React.useEffect(() => {
    if (tab !== "overall" || data || error) return;
    fetch(`/api/students/${studentId}/report`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setError(d.error);
        else setData(d);
      })
      .catch(() => setError("Failed to load report"));
  }, [studentId, tab, data, error]);

  React.useEffect(() => {
    if (tab !== "weekly") return;
    let cancelled = false;
    setWeeklyError(null);
    fetch(`/api/students/${studentId}/weekly-report?week=${week}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.error) setWeeklyError(d.error);
        else setWeekly({ week, data: d });
      })
      .catch(() => !cancelled && setWeeklyError("Failed to load the weekly report"));
    return () => {
      cancelled = true;
    };
  }, [studentId, tab, week]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const weeklyReady = weekly?.week === week ? weekly.data : null;
  const ready = tab === "overall" ? !!data : !!weeklyReady;
  const shownError = tab === "overall" ? error : weeklyError;
  const name = data?.student.name ?? weekly?.data.student.name;

  const tabBtn = (t: Tab, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === t}
      onClick={() => setTab(t)}
      className={`rounded-full px-[14px] py-[6px] text-[13px] font-semibold leading-[18px] transition-all ${
        tab === t
          ? "adm-badge bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-sm"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );
  const roundBtn =
    "grid h-8 w-8 shrink-0 place-items-center rounded-full border-[1px] border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:pointer-events-none disabled:opacity-40";

  // The overlay scrolls itself, so the page behind needs no lock
  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/50 backdrop-blur-sm animate-fade-in print:static print:overflow-visible print:bg-transparent print:backdrop-blur-none"
      onClick={onClose}
    >
      <div className="flex min-h-full items-start justify-center p-[12px] sm:p-[24px] print:block print:p-0">
        <div
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label="Student progress report"
          className="w-full max-w-[1180px] rounded-3xl border-[1px] border-border bg-background text-foreground shadow-2xl print:max-w-none print:rounded-none print:border-0 print:bg-transparent print:shadow-none"
        >
          <div className="sticky top-0 z-10 rounded-t-3xl border-b border-border bg-card print:hidden">
            <div className="flex items-center gap-[12px] px-[16px] py-[12px] sm:px-[24px]">
              <span className="adm-icon hidden h-9 w-9 shrink-0 place-items-center rounded-xl sm:grid bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
                <FileText className="h-[17px] w-[17px]" />
              </span>
              <div className="mr-auto min-w-0">
                <h2 className="truncate text-[15px] font-bold leading-[20px]">
                  {tab === "weekly" ? "Weekly progress report" : "Student progress report"}
                </h2>
                <p className="truncate text-[12px] leading-[16px] text-muted-foreground">{name ?? "Loading…"}</p>
              </div>
              <button
                onClick={() => window.print()}
                disabled={!ready}
                className="inline-flex shrink-0 items-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[16px] py-[8px] text-[13px] font-semibold leading-[18px] text-primary-foreground shadow-md transition-shadow hover:shadow-lg disabled:opacity-50"
              >
                <Printer className="h-4 w-4" />
                <span className="sm:hidden">Print</span>
                <span className="hidden sm:inline">Print / Save as PDF</span>
              </button>
              <button
                onClick={onClose}
                aria-label="Close"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* The two tabs; on Weekly, the week and arrows beside them */}
            <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[8px] border-t border-border px-[16px] py-[10px] sm:px-[24px]">
              <div role="tablist" className="adm-seg inline-flex rounded-full bg-muted p-[3px]">
                {tabBtn("weekly", "Weekly")}
                {tabBtn("overall", "Overall")}
              </div>
              {tab === "weekly" && (
                <div className="flex min-w-0 flex-wrap items-center gap-[6px] sm:ml-auto">
                  <button
                    type="button"
                    onClick={() => setWeek(addDaysYmd(week, -7))}
                    aria-label="Previous week"
                    title="Previous week"
                    className={roundBtn}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <label className="relative inline-flex cursor-pointer items-center gap-[6px] rounded-full border-[1px] border-border bg-background px-[12px] py-[5px] text-[13px] font-semibold leading-[18px]">
                    <CalendarRange className="h-3.5 w-3.5 text-primary" />
                    {weekRangeLabel(week)}
                    {/* The whole pill opens the date picker; any day picks its week */}
                    <input
                      type="date"
                      value={week}
                      onChange={(e) => e.target.value && setWeek(mondayOf(e.target.value))}
                      aria-label="Pick a week"
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-[0]"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setWeek(addDaysYmd(week, 7))}
                    disabled={week >= currentWeek}
                    aria-label="Next week"
                    title="Next week"
                    className={roundBtn}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                  {week !== currentWeek && (
                    <button
                      type="button"
                      onClick={() => setWeek(currentWeek)}
                      className="rounded-full px-[10px] py-[5px] text-[12.5px] font-semibold leading-[18px] text-primary hover:underline"
                    >
                      This week
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="p-[12px] sm:p-[24px] print:p-0">
            {shownError ? (
              <div className="flex items-start gap-[12px] rounded-2xl border-[1px] border-destructive/30 bg-destructive/10 p-[16px] text-[13px] leading-[19px] text-destructive">
                <AlertCircle className="mt-[1px] h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Couldn&apos;t load this report</p>
                  <p className="mt-[2px] opacity-80">{shownError}</p>
                </div>
              </div>
            ) : !ready ? (
              <div className="grid place-items-center py-[80px] text-center">
                <Loader2 className="h-7 w-7 animate-spin text-primary" />
                <p className="mt-[10px] text-[13px] leading-[18px] text-muted-foreground">Loading report…</p>
              </div>
            ) : tab === "weekly" ? (
              <WeeklyReport data={weeklyReady!} />
            ) : (
              <StudentReport
                data={data!}
                scheduleHref={isTeacher ? `/app/teacher/classes/${data!.student.id}` : undefined}
                actions={
                  <>
                    <ReportAction href={`mailto:${data!.student.email}`} icon={Mail}>
                      Email
                    </ReportAction>
                    {isTeacher ? (
                      <ReportAction href="/app/teacher/students" icon={ArrowUpRight} primary>
                        My Students
                      </ReportAction>
                    ) : (
                      <ReportAction href={`/app/admin/students/${data!.student.id}`} icon={ArrowUpRight} primary>
                        Full profile
                      </ReportAction>
                    )}
                  </>
                }
              />
            )}
          </div>
        </div>
      </div>
    </div>,
    document.querySelector(".admin-dashboard") ?? document.body
  );
}
