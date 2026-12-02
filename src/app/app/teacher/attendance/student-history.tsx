"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle, Clock, ClipboardCheck, Download, Percent } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { FilterSelect, type FilterOption } from "@/components/admin/filter-select";
import { formatSlotRange } from "@/lib/shifts";
import { downloadCsv, safeFilename } from "@/lib/csv";
import { AttendanceStats } from "./attendance-stats";

export type StudentHistoryRow = {
  id: string;
  date: string; // ISO
  startTime: string; // HH:MM PKT
  courseName: string;
  status: "PRESENT" | "ABSENT" | "LATE";
  auto: boolean; // Absent marked by the system after 24 hours
  markedAt: string; // ISO
};

type Student = { id: string; name: string };

const pillBtn =
  "adm-badge inline-flex items-center gap-[6px] rounded-full px-[14px] py-[8px] text-[13px] font-semibold leading-[20px] text-primary transition-[filter,box-shadow] disabled:pointer-events-none disabled:opacity-50";

const fmtDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
const fmtMarked = (iso: string) =>
  new Date(iso).toLocaleString("en-US", {
    timeZone: "Asia/Karachi",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

// One student's full attendance with this teacher: a toolbar (back to the
// day view, another student, CSV), the student with their counts, then every
// marked class. Admin look: glass cards, navy pills, a table that turns into
// a list on phones.
export function StudentHistoryView({
  students,
  selectedStudentId,
  studentName,
  studentImage,
  rows,
}: {
  students: Student[];
  selectedStudentId: string;
  studentName: string;
  studentImage: string | null;
  rows: StudentHistoryRow[];
}) {
  const router = useRouter();

  function pickStudent(id: string) {
    if (!id) router.push("/app/teacher/attendance");
    else router.push(`/app/teacher/attendance?student=${id}`);
  }

  function exportCsv() {
    if (rows.length === 0) return;
    downloadCsv(
      `attendance-${safeFilename(studentName)}.csv`,
      ["Date", "Class Time (PKT)", "Course", "Status", "Marked At (PKT)"],
      rows.map((r) => [
        new Date(r.date).toLocaleDateString("en-US", {
          timeZone: "UTC",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }),
        formatSlotRange(r.startTime),
        r.courseName,
        r.status,
        new Date(r.markedAt).toLocaleString("en-US", {
          timeZone: "Asia/Karachi",
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          hour12: true,
        }),
      ])
    );
  }

  const present = rows.filter((r) => r.status === "PRESENT").length;
  const late = rows.filter((r) => r.status === "LATE").length;
  const absent = rows.filter((r) => r.status === "ABSENT").length;
  const total = rows.length;
  const attendancePct = total === 0 ? 0 : Math.round(((present + late) / total) * 100);

  const studentOptions: FilterOption<string>[] = [
    { value: "", label: "All students (daily view)" },
    ...students.map((s) => ({ value: s.id, label: s.name })),
  ];

  return (
    <div className="space-y-5">
      {/* relative z-[5]: the student menu opens over the cards below */}
      <div className="adm-glass relative z-[5] flex flex-wrap items-center gap-[10px] rounded-2xl border-[1px] border-border bg-card px-[16px] py-[14px] sm:px-[20px]">
        <button
          onClick={() => pickStudent("")}
          className="adm-tile inline-flex items-center gap-[8px] rounded-full border-[1px] border-border bg-background px-[14px] py-[8px] text-[13px] font-semibold leading-[20px] text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Daily view
        </button>
        <div className="flex-1" />
        <FilterSelect label="Student" value={selectedStudentId} onChange={pickStudent} options={studentOptions} />
        <button
          onClick={exportCsv}
          disabled={rows.length === 0}
          title={`Download ${studentName}'s attendance as CSV`}
          className={pillBtn}
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {/* The student */}
      <div className="adm-glass flex flex-wrap items-center gap-[14px] rounded-2xl border-[1px] border-border bg-card px-[20px] py-[18px]">
        <Avatar name={studentName} src={studentImage} size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[18px] font-bold leading-[24px]">{studentName}</h2>
          <p className="mt-[2px] text-[12.5px] leading-[18px] text-muted-foreground">
            {total} class {total === 1 ? "record" : "records"} with you
          </p>
        </div>
      </div>

      <AttendanceStats
        items={[
          { label: "Attendance", value: `${attendancePct}%`, icon: Percent },
          { label: "Present", value: present, icon: CheckCircle2, tone: "present" },
          { label: "Late", value: late, icon: Clock, tone: "late" },
          { label: "Absent", value: absent, icon: XCircle, tone: "absent" },
        ]}
      />

      <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
        <div className="px-[20px] py-[14px]">
          <h2 className="text-[15px] font-bold leading-[20px]">Class records</h2>
          <p className="text-[12px] leading-[16px] text-muted-foreground">Newest first · times in PKT</p>
        </div>

        {rows.length === 0 ? (
          <div className="adm-rows border-t border-border px-[20px] py-[40px] text-center">
            <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
              <ClipboardCheck className="h-6 w-6" />
            </div>
            <p className="mt-[12px] text-[14px] font-semibold leading-[20px]">No attendance records yet</p>
            <p className="mx-auto mt-[4px] max-w-md text-[12.5px] leading-[18px] text-muted-foreground">
              When you mark a class for {studentName}, it will appear here.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto border-t border-border md:block">
              <table className="w-full min-w-[640px]">
                <thead>
                  <tr className="border-b border-border text-left text-[11px] uppercase tracking-[0.06em] text-muted-foreground">
                    <th className="px-[20px] py-[12px] font-semibold">Date</th>
                    <th className="px-[20px] py-[12px] font-semibold">Class</th>
                    <th className="px-[20px] py-[12px] font-semibold">Course</th>
                    <th className="px-[20px] py-[12px] font-semibold">Status</th>
                    <th className="px-[20px] py-[12px] font-semibold">Marked at</th>
                  </tr>
                </thead>
                <tbody className="adm-rows divide-y divide-border">
                  {rows.map((r) => (
                    <tr key={r.id} className="align-middle text-[13px] transition-colors hover:bg-muted/30">
                      <td className="whitespace-nowrap px-[20px] py-[12px] font-semibold">{fmtDay(r.date)}</td>
                      <td className="whitespace-nowrap px-[20px] py-[12px]">
                        {formatSlotRange(r.startTime)} <span className="text-[10px] font-semibold text-muted-foreground">PKT</span>
                      </td>
                      <td className="px-[20px] py-[12px]">{r.courseName}</td>
                      <td className="px-[20px] py-[12px]">
                        <StatusPill status={r.status} />
                      </td>
                      <td className="whitespace-nowrap px-[20px] py-[12px] text-muted-foreground">
                        {r.auto ? "Automatically, after 24 hours" : fmtMarked(r.markedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Phones: one block per class instead of a sideways-scrolling table */}
            <ul className="adm-rows divide-y divide-border border-t border-border md:hidden">
              {rows.map((r) => (
                <li key={r.id} className="space-y-[6px] px-[16px] py-[12px]">
                  <div className="flex items-center justify-between gap-[8px]">
                    <p className="text-[13px] font-semibold leading-[18px]">{fmtDay(r.date)}</p>
                    <StatusPill status={r.status} />
                  </div>
                  <p className="text-[12px] leading-[17px] text-muted-foreground">
                    {formatSlotRange(r.startTime)} PKT · {r.courseName}
                  </p>
                  <p className="text-[11px] leading-[15px] text-muted-foreground">{r.auto ? "Marked absent automatically after 24 hours" : `Marked ${fmtMarked(r.markedAt)}`}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}

function StatusPill({ status }: { status: "PRESENT" | "ABSENT" | "LATE" }) {
  if (status === "PRESENT")
    return (
      <span className="inline-flex items-center gap-[4px] rounded-full bg-emerald-500/15 px-[10px] py-[2px] text-[11px] font-bold leading-[16px] text-emerald-700">
        <CheckCircle2 className="h-3 w-3" /> Present
      </span>
    );
  if (status === "LATE")
    return (
      <span className="inline-flex items-center gap-[4px] rounded-full bg-amber-500/15 px-[10px] py-[2px] text-[11px] font-bold leading-[16px] text-amber-700">
        <Clock className="h-3 w-3" /> Late
      </span>
    );
  return (
    <span className="inline-flex items-center gap-[4px] rounded-full bg-rose-500/15 px-[10px] py-[2px] text-[11px] font-bold leading-[16px] text-rose-600">
      <XCircle className="h-3 w-3" /> Absent
    </span>
  );
}
