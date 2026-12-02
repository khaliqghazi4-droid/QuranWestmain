"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Trash2,
  ClipboardCheck,
  CircleDashed,
  Download,
  NotebookPen,
  Bot,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ClassRecordModal } from "@/components/teacher/class-record-modal";
import { FilterSelect, type FilterOption } from "@/components/admin/filter-select";
import { formatSlotRange } from "@/lib/shifts";
import { downloadCsv } from "@/lib/csv";
import { AttendanceStats } from "./attendance-stats";

export type AttendanceRow = {
  bookingSlotId: string;
  studentId: string;
  studentName: string;
  studentImage: string | null;
  courseName: string;
  startTime: string;
  status: "PRESENT" | "ABSENT" | "LATE" | null;
  // Absent marked by the system: nobody marked the class within 24 hours
  auto: boolean;
  // a class record (lesson, homework, comment…) is saved for this day
  hasRecord: boolean;
};

type StudentRef = { id: string; name: string };

// Round icon buttons and pills of the admin toolbars. Sizes written out:
// Bootstrap's .text-sm/.text-xs have no line height.
const roundBtn =
  "adm-tile grid h-[38px] w-[38px] shrink-0 place-items-center rounded-full border-[1px] border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary";
const pillBtn =
  "adm-badge inline-flex items-center gap-[6px] rounded-full px-[14px] py-[8px] text-[13px] font-semibold leading-[20px] text-primary transition-[filter,box-shadow] disabled:pointer-events-none disabled:opacity-50";

// The teacher's daily attendance: a toolbar (day, date picker, a student's
// history, CSV), the day's counts as one strip, then a row per class with
// Present / Late / Absent. Admin look: glass cards, navy pills, gradient icons.
export function AttendanceBoard({
  date,
  rows,
  students,
}: {
  date: string;
  rows: AttendanceRow[];
  students: StudentRef[];
}) {
  const router = useRouter();

  function changeDate(next: string) {
    if (next) router.push(`/app/teacher/attendance?date=${next}`);
  }
  function shiftDate(days: number) {
    const d = new Date(`${date}T00:00:00.000Z`);
    d.setUTCDate(d.getUTCDate() + days);
    changeDate(d.toISOString().slice(0, 10));
  }
  function pickStudent(id: string) {
    if (id) router.push(`/app/teacher/attendance?student=${id}`);
  }

  function exportCsv() {
    if (rows.length === 0) return;
    downloadCsv(
      `attendance-${date}.csv`,
      ["Date", "Student", "Class Time (PKT)", "Course", "Status"],
      rows.map((r) => [date, r.studentName, formatSlotRange(r.startTime), r.courseName, r.status ?? "Unmarked"])
    );
  }

  const dateLabel = new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const present = rows.filter((r) => r.status === "PRESENT").length;
  const absent = rows.filter((r) => r.status === "ABSENT").length;
  const late = rows.filter((r) => r.status === "LATE").length;
  const unmarked = rows.filter((r) => !r.status).length;

  const studentOptions: FilterOption<string>[] = [
    { value: "", label: students.length === 0 ? "No students yet" : "Student history" },
    ...students.map((s) => ({ value: s.id, label: s.name })),
  ];

  return (
    <div className="space-y-5">
      {/* relative z-[5]: the student menu opens over the cards below */}
      <div className="adm-glass relative z-[5] flex flex-wrap items-center gap-[10px] rounded-2xl border-[1px] border-border bg-card px-[16px] py-[14px] sm:px-[20px]">
        <div className="flex min-w-0 flex-1 items-center gap-[10px]">
          <span className="adm-icon grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
            <CalendarDays className="h-[18px] w-[18px]" />
          </span>
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-bold leading-[20px]">{dateLabel}</h2>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              {rows.length} {rows.length === 1 ? "class" : "classes"} · PKT calendar day
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-[8px]">
          <button onClick={() => shiftDate(-1)} className={roundBtn} aria-label="Previous day" title="Previous day">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <input
            type="date"
            value={date}
            onChange={(e) => changeDate(e.target.value)}
            aria-label="Pick a day"
            className="adm-field h-[38px] rounded-full border-[1px] border-border bg-background px-[14px] text-[13px] leading-[20px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
          <button onClick={() => shiftDate(1)} className={roundBtn} aria-label="Next day" title="Next day">
            <ChevronRight className="h-4 w-4" />
          </button>
          {students.length > 0 && (
            <FilterSelect label="Student" value="" onChange={pickStudent} options={studentOptions} />
          )}
          <button
            onClick={exportCsv}
            disabled={rows.length === 0}
            title="Download this day's marks as CSV"
            className={pillBtn}
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {rows.length > 0 && (
        <AttendanceStats
          items={[
            { label: "Present", value: present, icon: CheckCircle2, tone: "present" },
            { label: "Late", value: late, icon: Clock, tone: "late" },
            { label: "Absent", value: absent, icon: XCircle, tone: "absent" },
            { label: "Unmarked", value: unmarked, icon: CircleDashed },
          ]}
        />
      )}

      {rows.length === 0 ? (
        <div className="adm-glass rounded-2xl border-[1px] border-dashed border-border bg-card/50 p-[48px] text-center">
          <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <p className="mt-[12px] text-[14px] font-semibold leading-[20px]">No classes on this day</p>
          <p className="mt-[4px] text-[12.5px] leading-[18px] text-muted-foreground">
            You have no booked classes scheduled for {dateLabel}.
          </p>
        </div>
      ) : (
        <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
          <ul className="adm-rows divide-y divide-border">
            {rows.map((r) => (
              <Row key={r.bookingSlotId} row={r} date={date} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Row({ row, date }: { row: AttendanceRow; date: string }) {
  const router = useRouter();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [recordOpen, setRecordOpen] = React.useState(false);
  const attended = row.status === "PRESENT" || row.status === "LATE";

  async function mark(status: "PRESENT" | "ABSENT" | "LATE") {
    setError(null);
    setBusy(status);
    const res = await fetch("/api/booking-attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingSlotId: row.bookingSlotId, date, status }),
    });
    setBusy(null);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Failed");
      return;
    }
    router.refresh();
  }

  async function clear() {
    setError(null);
    setBusy("clear");
    const res = await fetch(`/api/booking-attendance?bookingSlotId=${row.bookingSlotId}&date=${date}`, {
      method: "DELETE",
    });
    setBusy(null);
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Failed");
      return;
    }
    router.refresh();
  }

  return (
    <li className="flex flex-wrap items-center gap-[12px] px-[16px] py-[14px] sm:px-[20px]">
      <Avatar name={row.studentName} src={row.studentImage} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px] font-semibold leading-[20px]">{row.studentName}</p>
        <p className="text-[12px] leading-[17px] text-muted-foreground">
          {formatSlotRange(row.startTime)} PKT · {row.courseName}
        </p>
        {row.auto && row.status === "ABSENT" && (
          <p className="mt-[4px] inline-flex items-center gap-[5px] rounded-full bg-muted px-[9px] py-[2px] text-[11.5px] font-semibold leading-[16px] text-muted-foreground">
            <Bot className="h-3.5 w-3.5 shrink-0" /> Auto absent: not marked within 24 hours
          </p>
        )}
        {/* The class record for the weekly report: only once the student came */}
        {attended && (
          <button
            type="button"
            onClick={() => setRecordOpen(true)}
            title={row.hasRecord ? "Edit what you noted about this class" : "Note the lesson, homework and a comment"}
            className={`mt-[6px] inline-flex items-center gap-[6px] rounded-full border-[1px] px-[10px] py-[4px] text-[12px] font-semibold leading-[16px] transition-colors ${
              row.hasRecord
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 hover:border-emerald-500/60"
                : "border-primary/25 bg-primary/5 text-primary hover:border-primary/50"
            }`}
          >
            {row.hasRecord ? <CheckCircle2 className="h-3.5 w-3.5" /> : <NotebookPen className="h-3.5 w-3.5" />}
            {row.hasRecord ? "Class record saved · Edit" : "Add class record"}
          </button>
        )}
        {error && <p className="mt-[2px] text-[11px] text-destructive">{error}</p>}
      </div>
      {recordOpen && (
        <ClassRecordModal
          bookingSlotId={row.bookingSlotId}
          date={date}
          studentName={row.studentName}
          courseName={row.courseName}
          onClose={() => setRecordOpen(false)}
          onSaved={() => router.refresh()}
        />
      )}
      <div className="flex items-center gap-[6px]">
        <MarkBtn
          label="Present"
          icon={CheckCircle2}
          active={row.status === "PRESENT"}
          activeClass="bg-emerald-500 text-white border-emerald-500"
          onClick={() => mark("PRESENT")}
          busy={busy === "PRESENT"}
        />
        <MarkBtn
          label="Late"
          icon={Clock}
          active={row.status === "LATE"}
          activeClass="bg-amber-500 text-white border-amber-500"
          onClick={() => mark("LATE")}
          busy={busy === "LATE"}
        />
        <MarkBtn
          label="Absent"
          icon={XCircle}
          active={row.status === "ABSENT"}
          activeClass="bg-rose-500 text-white border-rose-500"
          onClick={() => mark("ABSENT")}
          busy={busy === "ABSENT"}
        />
        {row.status && (
          <button
            onClick={clear}
            disabled={busy === "clear"}
            title="Clear mark"
            aria-label="Clear mark"
            className="grid h-8 w-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-600 disabled:opacity-50"
          >
            {busy === "clear" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </li>
  );
}

function MarkBtn({
  label,
  icon: Icon,
  active,
  activeClass,
  onClick,
  busy,
}: {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  activeClass: string;
  onClick: () => void;
  busy: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={busy}
      aria-pressed={active}
      className={`inline-flex items-center gap-[5px] rounded-full border-[1px] px-[12px] py-[6px] text-[12px] font-bold leading-[16px] transition-all disabled:opacity-60 ${
        active
          ? `${activeClass} shadow-sm`
          : "adm-tile border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground"
      }`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
      {label}
    </button>
  );
}
