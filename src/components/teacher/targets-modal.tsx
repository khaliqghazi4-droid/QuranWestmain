"use client";

import * as React from "react";
import { CalendarDays, CheckCircle2, Clock, Loader2, Plus, Target, Trash2, XCircle, type LucideIcon } from "lucide-react";
import {
  AdminModal,
  MODAL_FIELD,
  MODAL_LABEL,
  ModalError,
  ModalSecondary,
  ModalSubmit,
} from "@/components/admin/modal-frame";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import type { TargetJson, TargetStatusValue } from "@/lib/targets";

const STATUS: { value: TargetStatusValue; label: string; icon: LucideIcon; on: string }[] = [
  { value: "PENDING", label: "Pending", icon: Clock, on: "border-amber-500 bg-amber-500 text-white" },
  { value: "COMPLETED", label: "Completed", icon: CheckCircle2, on: "border-emerald-500 bg-emerald-500 text-white" },
  { value: "NOT_COMPLETED", label: "Not done", icon: XCircle, on: "border-rose-500 bg-rose-500 text-white" },
];

const fmtDay = (ymd: string) =>
  new Date(`${ymd}T00:00:00.000Z`).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

// A student's targets ("Memorise Surah Yaseen by the 15th"): add one at the
// top, then each target with Pending / Completed / Not done. The weekly report
// shows them, with "New this week" and what was completed that week. A teacher
// changes only the targets they set; others' show who set them.
export function TargetsModal({
  studentId,
  studentName,
  onClose,
}: {
  studentId: string;
  studentName: string;
  onClose: () => void;
}) {
  const [targets, setTargets] = React.useState<TargetJson[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState("");
  const [detail, setDetail] = React.useState("");
  const [dueDate, setDueDate] = React.useState("");
  const [adding, setAdding] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState<string | null>(null); // target id
  const [toDelete, setToDelete] = React.useState<TargetJson | null>(null);
  const [deleting, setDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/students/${studentId}/targets`)
      .then(async (res) => {
        const d = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(d.error ?? "Couldn't load targets");
        return d.targets as TargetJson[];
      })
      .then((t) => !cancelled && setTargets(t))
      .catch((e: Error) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !toDelete && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, toDelete]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      setError("Give the target a title");
      return;
    }
    setAdding(true);
    setError(null);
    const res = await fetch(`/api/students/${studentId}/targets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, detail, dueDate: dueDate || null }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setAdding(false);
    if (!res?.ok) {
      setError(d?.error ?? "Couldn't add the target");
      return;
    }
    setTargets((t) => [d.target as TargetJson, ...(t ?? [])]);
    setTitle("");
    setDetail("");
    setDueDate("");
  }

  async function setStatus(t: TargetJson, status: TargetStatusValue) {
    if (t.status === status) return;
    setSaving(t.id);
    setError(null);
    const res = await fetch(`/api/targets/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setSaving(null);
    if (!res?.ok) {
      setError(d?.error ?? "Couldn't update the target");
      return;
    }
    setTargets((list) => list?.map((x) => (x.id === t.id ? (d.target as TargetJson) : x)) ?? null);
  }

  async function remove() {
    if (!toDelete) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await fetch(`/api/targets/${toDelete.id}`, { method: "DELETE" }).catch(() => null);
    setDeleting(false);
    if (!res?.ok) {
      const d = await res?.json().catch(() => ({}));
      setDeleteError(d?.error ?? "Couldn't delete the target");
      return;
    }
    setTargets((list) => list?.filter((x) => x.id !== toDelete.id) ?? null);
    setToDelete(null);
  }

  // Open ones first, newest first within each
  const sorted = (targets ?? []).slice().sort((a, b) => {
    const open = (t: TargetJson) => (t.status === "PENDING" ? 0 : 1);
    return open(a) - open(b) || b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <>
      <AdminModal
        icon={Target}
        title="Targets"
        sub={studentName}
        onClose={onClose}
        onSubmit={add}
        closeOnBackdrop={false}
        maxWidth="max-w-[600px]"
        cancel={<ModalSecondary onClick={onClose}>Close</ModalSecondary>}
        footer={
          <ModalSubmit busy={adding} icon={Plus}>
            Add target
          </ModalSubmit>
        }
      >
        <div className="space-y-[12px]">
          <div>
            <label htmlFor="target-title" className={MODAL_LABEL}>
              New target
            </label>
            <input
              id="target-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={160}
              placeholder="e.g. Memorise Surah Yaseen"
              className={MODAL_FIELD}
            />
          </div>
          <div className="grid gap-[12px] sm:grid-cols-[minmax(0,1fr)_170px]">
            <div>
              <label htmlFor="target-detail" className={MODAL_LABEL}>
                Detail <span className="font-normal">(optional)</span>
              </label>
              <input
                id="target-detail"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                maxLength={1000}
                placeholder="How, or how much"
                className={MODAL_FIELD}
              />
            </div>
            <div>
              <label htmlFor="target-due" className={MODAL_LABEL}>
                Due date <span className="font-normal">(optional)</span>
              </label>
              <input
                id="target-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className={MODAL_FIELD}
              />
            </div>
          </div>
          {error && <ModalError>{error}</ModalError>}
        </div>

        <div className="border-t border-border pt-[16px]">
          <p className="mb-[10px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">
            {targets ? `${targets.length} ${targets.length === 1 ? "target" : "targets"}` : "Targets"}
          </p>
          {loadError ? (
            <ModalError>{loadError}</ModalError>
          ) : !targets ? (
            <div className="grid place-items-center py-[28px]">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : sorted.length === 0 ? (
            <p className="rounded-xl border-[1px] border-dashed border-border px-[14px] py-[14px] text-[13px] leading-[18px] text-muted-foreground">
              No targets yet. Add one above: it shows in the weekly report until it is completed.
            </p>
          ) : (
            <ul className="space-y-[10px]">
              {sorted.map((t) => (
                <li key={t.id} className="adm-tile rounded-xl border-[1px] border-border bg-background/60 px-[14px] py-[12px]">
                  <div className="flex items-start gap-[10px]">
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[14px] font-semibold leading-[20px]">{t.title}</p>
                      {t.detail && (
                        <p className="mt-[2px] break-words text-[12.5px] leading-[18px] text-muted-foreground">{t.detail}</p>
                      )}
                      <p className="mt-[4px] flex flex-wrap items-center gap-x-[10px] gap-y-[2px] text-[12px] leading-[17px] text-muted-foreground">
                        {t.dueDate && (
                          <span className="inline-flex items-center gap-[4px]">
                            <CalendarDays className="h-3.5 w-3.5" /> Due {fmtDay(t.dueDate)}
                          </span>
                        )}
                        {!t.canEdit && t.setByName && <span>Set by {t.setByName}</span>}
                      </p>
                    </div>
                    {t.canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setToDelete(t);
                        }}
                        aria-label={`Delete target ${t.title}`}
                        title="Delete target"
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-rose-500/10 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="mt-[10px] grid grid-cols-3 gap-[6px]">
                    {STATUS.map((s) => {
                      const on = t.status === s.value;
                      return (
                        <button
                          key={s.value}
                          type="button"
                          disabled={!t.canEdit || saving === t.id}
                          aria-pressed={on}
                          onClick={() => setStatus(t, s.value)}
                          className={`inline-flex items-center justify-center gap-[5px] rounded-full border-[1px] px-[8px] py-[6px] text-[12px] font-bold leading-[16px] transition-all disabled:cursor-default ${
                            on
                              ? `${s.on} shadow-sm`
                              : "border-border bg-background text-muted-foreground enabled:hover:border-primary/40 enabled:hover:text-foreground disabled:opacity-50"
                          }`}
                        >
                          {saving === t.id && !on ? null : <s.icon className="h-3.5 w-3.5 shrink-0" />}
                          {s.label}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </AdminModal>

      {toDelete && (
        <ConfirmDialog
          title="Delete this target?"
          busy={deleting}
          error={deleteError}
          onConfirm={remove}
          onCancel={() => setToDelete(null)}
        >
          &ldquo;{toDelete.title}&rdquo; will be removed from {studentName}&apos;s targets and weekly reports.
        </ConfirmDialog>
      )}
    </>
  );
}
