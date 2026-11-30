import * as React from "react";

type Tone = "present" | "late" | "absent";

export type AttendanceStat = {
  label: string;
  value: number | string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: Tone;
};

// The colour sits on the number only; the tiles stay the admin glass, so the
// counts read in both themes (the old washed-out colour boxes did not)
const valueTone: Record<Tone, string> = {
  present: "text-emerald-600",
  late: "text-amber-600",
  absent: "text-rose-600",
};

// Counts as one strip, as on the admin's Teacher Attendance page: 2 across on
// phones, all in a row from sm up
export function AttendanceStats({ items }: { items: AttendanceStat[] }) {
  const cols = items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4";
  return (
    <div className={`adm-glass grid grid-cols-2 overflow-hidden rounded-2xl border-[1px] border-border bg-card ${cols}`}>
      {items.map((s, i) => (
        <div
          key={s.label}
          className={`flex items-center gap-[10px] px-[14px] py-[14px] sm:gap-[12px] sm:px-[20px] ${
            i % 2 === 1 ? "border-l border-border" : ""
          } ${i >= 2 ? "border-t border-border sm:border-t-0" : ""} ${i >= 2 ? "sm:border-l" : ""}`}
        >
          <span className="adm-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary sm:h-10 sm:w-10">
            <s.icon className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <p className={`text-[20px] font-bold leading-[26px] ${s.tone ? valueTone[s.tone] : ""}`}>{s.value}</p>
            <p className="text-[12.5px] leading-[17px] text-muted-foreground">{s.label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
