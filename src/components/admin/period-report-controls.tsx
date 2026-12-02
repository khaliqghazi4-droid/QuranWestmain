"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { FilterSelect } from "@/components/admin/filter-select";
import type { PeriodReportData } from "@/lib/period-report";
import type { PeriodKind } from "@/lib/report-period";

// The parts of a Weekly / Monthly / Yearly report screen, shared by the
// staff report pop-up and the student's Reports page: loading the report,
// and the arrows and dropdown that pick the period.

// The report of `kind` for the period holding `date` (the current one when
// null). With refreshMs it reloads quietly on that interval while the tab is
// visible, and whenever the tab comes back into view, so what a teacher
// records shows up without a page reload.
export function usePeriodReport(
  studentId: string,
  kind: PeriodKind | null,
  date: string | null,
  { refreshMs }: { refreshMs?: number } = {}
) {
  const key = kind ? `${kind}|${date ?? ""}` : "";
  const [state, setState] = React.useState<{ key: string; data: PeriodReportData } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [tick, setTick] = React.useState(0);

  React.useEffect(() => {
    if (!kind) return;
    let cancelled = false;
    fetch(`/api/students/${studentId}/period-report?kind=${kind}${date ? `&date=${date}` : ""}`, { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        if (d.error) setError(d.error);
        else {
          setError(null);
          setState({ key, data: d });
        }
      })
      .catch(() => {
        if (!cancelled) setError("Failed to load the report");
      });
    return () => {
      cancelled = true;
    };
  }, [studentId, kind, date, key, tick]);

  React.useEffect(() => {
    if (!refreshMs || !kind) return;
    const again = () => document.visibilityState === "visible" && setTick((t) => t + 1);
    const timer = window.setInterval(again, refreshMs);
    document.addEventListener("visibilitychange", again);
    window.addEventListener("focus", again);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("focus", again);
    };
  }, [refreshMs, kind]);

  // `latest`: the last report loaded, of any period (keeps the dropdown
  // steady while the next one loads). `error` only while there is no report
  // to show: a failed quiet refresh leaves the loaded one on screen.
  const report = state?.key === key ? state.data : null;
  return { report, latest: state?.data ?? null, error: report ? null : error };
}

const roundBtn =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full border-[1px] border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:pointer-events-none disabled:opacity-40";

// Previous / the dropdown of the student's periods (newest first: the top
// one is the current period) / next
export function PeriodNav({
  kind,
  latest,
  date,
  onPick,
  className = "",
}: {
  kind: PeriodKind;
  latest: PeriodReportData | null;
  date: string | null;
  onPick: (start: string) => void;
  className?: string;
}) {
  if (!latest || latest.period.kind !== kind || latest.periods.length === 0) return null;
  const periods = latest.periods;
  const at = Math.max(
    0,
    periods.findIndex((p) => p.start === (date ?? latest.period.start))
  );
  return (
    <div className={`flex min-w-0 items-center gap-[6px] ${className}`}>
      {/* Older periods are further down the list */}
      <button
        type="button"
        onClick={() => onPick(periods[at + 1].start)}
        disabled={at >= periods.length - 1}
        aria-label="Previous"
        title="Previous"
        className={roundBtn}
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <FilterSelect
        label={kind === "week" ? "Week" : kind === "month" ? "Month" : "Year"}
        value={periods[at].start}
        onChange={onPick}
        options={periods.map((p) => ({ value: p.start, label: p.label }))}
      />
      <button
        type="button"
        onClick={() => onPick(periods[at - 1].start)}
        disabled={at <= 0}
        aria-label="Next"
        title="Next"
        className={roundBtn}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

// The Weekly / Monthly / Yearly (and, in the staff pop-up, Overall) tabs
export function ReportTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (t: T) => void;
}) {
  return (
    <div role="tablist" className="adm-seg inline-flex rounded-full bg-muted p-[3px]">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          role="tab"
          aria-selected={value === t.value}
          onClick={() => onChange(t.value)}
          className={`rounded-full px-[11px] py-[6px] text-[13px] font-semibold leading-[18px] transition-all sm:px-[14px] ${
            value === t.value
              ? "adm-badge bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}
