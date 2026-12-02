"use client";

import * as React from "react";
import { CheckCircle2, CircleSlash, Loader2, NotebookPen, Save, XCircle, type LucideIcon } from "lucide-react";
import { AdminModal, MODAL_FIELD, MODAL_LABEL, ModalError, ModalSubmit } from "@/components/admin/modal-frame";

type Homework = "DONE" | "NOT_DONE" | null;

type RecordFields = {
  lessonCovered: string;
  homeworkStatus: Homework;
  homeworkSet: string;
  revision: string;
  comment: string;
};

const EMPTY: RecordFields = { lessonCovered: "", homeworkStatus: null, homeworkSet: "", revision: "", comment: "" };

// Choice buttons, as in the admin's course form
const CHOICE =
  "inline-flex items-center justify-center gap-[6px] rounded-xl border-[1px] px-[10px] py-[9px] text-[13px] font-semibold leading-[18px] transition-all";
const CHOICE_ON = "adm-badge border-transparent bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md";
const CHOICE_OFF = "border-border bg-background text-muted-foreground hover:border-primary/40 hover:text-foreground";

const HOMEWORK: { value: Homework; label: string; icon: LucideIcon }[] = [
  { value: "DONE", label: "Done", icon: CheckCircle2 },
  { value: "NOT_DONE", label: "Not done", icon: XCircle },
  { value: null, label: "None due", icon: CircleSlash },
];

// The teacher's notes on one class (a booked class on one day), opened from
// the Attendance page once the class is marked Present or Late. What goes in
// here is what the weekly report shows the parents. Saving with every box
// empty removes the record.
export function ClassRecordModal({
  bookingSlotId,
  date,
  studentName,
  courseName,
  onClose,
  onSaved,
}: {
  bookingSlotId: string;
  date: string; // "YYYY-MM-DD"
  studentName: string;
  courseName: string;
  onClose: () => void;
  onSaved: (hasRecord: boolean) => void;
}) {
  const [fields, setFields] = React.useState<RecordFields | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/class-records?bookingSlotId=${encodeURIComponent(bookingSlotId)}&date=${date}`)
      .then(async (res) => {
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error ?? "Couldn't load the record");
        return d as { record: Partial<Record<keyof RecordFields, string | null>> | null };
      })
      .then(({ record }) => {
        if (cancelled) return;
        setFields(
          record
            ? {
                lessonCovered: record.lessonCovered ?? "",
                homeworkStatus: (record.homeworkStatus as Homework) ?? null,
                homeworkSet: record.homeworkSet ?? "",
                revision: record.revision ?? "",
                comment: record.comment ?? "",
              }
            : EMPTY
        );
      })
      .catch((e: Error) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
  }, [bookingSlotId, date]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onClose]);

  const set = <K extends keyof RecordFields>(key: K, value: RecordFields[K]) =>
    setFields((f) => (f ? { ...f, [key]: value } : f));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!fields) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/class-records", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingSlotId, date, ...fields }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) {
      setError(d?.error ?? "Couldn't save. Check your connection and try again.");
      return;
    }
    onSaved(!!d.record);
    onClose();
  }

  const dayLabel = new Date(`${date}T00:00:00.000Z`).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const textBox = (key: "lessonCovered" | "homeworkSet" | "revision" | "comment", label: string, hint: string, rows = 2) => (
    <div>
      <label htmlFor={`cr-${key}`} className={MODAL_LABEL}>
        {label}
      </label>
      <textarea
        id={`cr-${key}`}
        value={fields?.[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
        rows={rows}
        maxLength={2000}
        placeholder={hint}
        className={`${MODAL_FIELD} resize-y`}
      />
    </div>
  );

  return (
    <AdminModal
      icon={NotebookPen}
      title="Class record"
      sub={`${studentName} · ${courseName} · ${dayLabel}`}
      onClose={() => !busy && onClose()}
      onSubmit={save}
      closeOnBackdrop={false}
      maxWidth="max-w-[580px]"
      footer={
        <ModalSubmit busy={busy} icon={Save}>
          Save record
        </ModalSubmit>
      }
    >
      {loadError ? (
        <ModalError>{loadError}</ModalError>
      ) : !fields ? (
        <div className="grid place-items-center py-[48px]">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <p className="text-[12.5px] leading-[18px] text-muted-foreground">
            This goes into the student&apos;s weekly report for the parents. Fill in what applies and leave the rest
            empty.
          </p>
          {textBox("lessonCovered", "Lesson taught (sabaq)", "e.g. Surah Al-Mulk, ayat 1–10 · Qaida page 12")}
          <div>
            <span className={MODAL_LABEL}>Homework from the last class</span>
            <div className="grid grid-cols-3 gap-[8px]">
              {HOMEWORK.map((h) => {
                const on = fields.homeworkStatus === h.value;
                return (
                  <button
                    key={h.label}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set("homeworkStatus", h.value)}
                    className={`${CHOICE} ${on ? CHOICE_ON : CHOICE_OFF}`}
                  >
                    <h.icon className="hidden h-4 w-4 sm:block" />
                    {h.label}
                  </button>
                );
              })}
            </div>
          </div>
          {textBox("homeworkSet", "Homework for the next class", "What the student should practise or learn")}
          {textBox("revision", "Points to go over at home", "Mistakes to practise, e.g. makharij of ض, madd lengths")}
          {textBox("comment", "Comment", "How the class went, for the parents", 3)}
          {error && <ModalError>{error}</ModalError>}
        </>
      )}
    </AdminModal>
  );
}
