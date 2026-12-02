"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AlertCircle, ArrowUpRight, FileText, Loader2, Mail, Printer, X } from "lucide-react";
import { ReportAction, StudentReport, type StudentReportData } from "@/components/admin/student-report";
import { PeriodReport } from "@/components/admin/period-report";
import { PeriodNav, ReportTabs, usePeriodReport } from "@/components/admin/period-report-controls";
import type { PeriodKind } from "@/lib/report-period";

type Tab = PeriodKind | "overall";

const TABS: { value: Tab; label: string }[] = [
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
  { value: "overall", label: "Overall" },
];
const TITLE: Record<Tab, string> = {
  week: "Weekly progress report",
  month: "Monthly progress report",
  year: "Yearly progress report",
  overall: "Student progress report",
};

// A student's report in a pop-up, opened by the Reports page's "Report"
// button. Tabs: Weekly, Monthly and Yearly (one period, from what teachers
// recorded; a dropdown of the student's periods since they were enrolled,
// and arrows, pick an earlier one) and Overall (the same report as the
// student's own page). Portalled into the dashboard shell, so printing shows
// the open report alone (globals.css, .adm-report) rather than the Reports
// page behind it; the shell keeps .admin-brand, so the admin colours apply.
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
  const [tab, setTab] = React.useState<Tab>(isTeacher ? "week" : "overall");
  const [data, setData] = React.useState<StudentReportData | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  // The period picked on each tab (its first day); null: the current one
  const [picked, setPicked] = React.useState<Record<PeriodKind, string | null>>({ week: null, month: null, year: null });
  const kind = tab === "overall" ? null : tab;
  const pickedDate = kind ? picked[kind] : null;
  const period = usePeriodReport(studentId, kind, pickedDate);

  // The Overall tab loads when first opened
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
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const ready = tab === "overall" ? !!data : !!period.report;
  const shownError = tab === "overall" ? error : period.error;
  const name = data?.student.name ?? period.latest?.student.name;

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
                <h2 className="truncate text-[15px] font-bold leading-[20px]">{TITLE[tab]}</h2>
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

            {/* The tabs; on Weekly / Monthly / Yearly, the period beside them */}
            <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[8px] border-t border-border px-[16px] py-[10px] sm:px-[24px]">
              <ReportTabs tabs={TABS} value={tab} onChange={setTab} />
              {kind && (
                <PeriodNav
                  kind={kind}
                  latest={period.latest}
                  date={pickedDate}
                  onPick={(start) => setPicked((p) => ({ ...p, [kind]: start }))}
                  className="sm:ml-auto"
                />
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
            ) : kind && period.report ? (
              <PeriodReport data={period.report} />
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
