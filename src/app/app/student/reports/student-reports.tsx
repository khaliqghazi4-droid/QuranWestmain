"use client";

import * as React from "react";
import { AlertCircle, Printer, RefreshCw } from "lucide-react";
import { PeriodReport } from "@/components/admin/period-report";
import { PeriodNav, ReportTabs, usePeriodReport } from "@/components/admin/period-report-controls";
import type { PeriodKind } from "@/lib/report-period";
import { StudentReportsShell } from "./shell";

const TABS: { value: PeriodKind; label: string }[] = [
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
  { value: "year", label: "Yearly" },
];

// Reloads every minute while the page is open, and when the student comes
// back to the tab, so a teacher's update shows without a refresh
const REFRESH_MS = 60_000;

// The student's report screen: a toolbar (tabs, the period, Print), then the
// report. Printing shows the report alone (globals.css, .adm-report).
export function StudentReports({ studentId }: { studentId: string }) {
  const [kind, setKind] = React.useState<PeriodKind>("week");
  const [picked, setPicked] = React.useState<Record<PeriodKind, string | null>>({ week: null, month: null, year: null });
  const { report, latest, error } = usePeriodReport(studentId, kind, picked[kind], { refreshMs: REFRESH_MS });

  return (
    <div className="space-y-[20px]">
      {/* relative z-[5]: the period menu opens over the report below */}
      <div className="adm-glass relative z-[5] flex flex-wrap items-center gap-x-[12px] gap-y-[10px] rounded-2xl border-[1px] border-border bg-card px-[16px] py-[12px] sm:px-[20px] print:hidden">
        <ReportTabs tabs={TABS} value={kind} onChange={setKind} />
        <PeriodNav
          kind={kind}
          latest={latest}
          date={picked[kind]}
          onPick={(start) => setPicked((p) => ({ ...p, [kind]: start }))}
          className="lg:ml-auto"
        />
        <button
          onClick={() => window.print()}
          disabled={!report}
          className="inline-flex shrink-0 items-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[16px] py-[8px] text-[13px] font-semibold leading-[18px] text-primary-foreground shadow-md transition-shadow hover:shadow-lg disabled:opacity-50"
        >
          <Printer className="h-4 w-4" />
          <span className="sm:hidden">Print</span>
          <span className="hidden sm:inline">Print / Save as PDF</span>
        </button>
        <p className="flex w-full items-center gap-[6px] text-[11.5px] leading-[16px] text-muted-foreground">
          <RefreshCw className="h-3 w-3 shrink-0" />
          Updates on its own when your teacher marks a class or adds a note.
        </p>
      </div>

      {error ? (
        <div className="flex items-start gap-[12px] rounded-2xl border-[1px] border-destructive/30 bg-destructive/10 p-[16px] text-[13px] leading-[19px] text-destructive">
          <AlertCircle className="mt-[1px] h-4 w-4 shrink-0" />
          <div>
            <p className="font-semibold">Couldn&apos;t load your report</p>
            <p className="mt-[2px] opacity-80">{error}</p>
          </div>
        </div>
      ) : report ? (
        <PeriodReport data={report} />
      ) : (
        <StudentReportsShell withToolbar={false} />
      )}
    </div>
  );
}
