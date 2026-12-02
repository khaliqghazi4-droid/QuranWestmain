"use client";

import * as React from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  Mail,
  MailCheck,
  MailX,
  Pencil,
  RotateCcw,
  Save,
  Send,
  Settings,
  SkipForward,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { FilterSelect } from "@/components/admin/filter-select";
import { StatTiles } from "@/components/admin/stat-tiles";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { AdminModal, MODAL_FIELD, MODAL_LABEL, ModalError, ModalSubmit } from "@/components/admin/modal-frame";
import { ReportTabs } from "@/components/admin/period-report-controls";
import { periodOf } from "@/lib/report-period";
import type { PlanRow } from "@/lib/report-emails";
import { ReportEmailsShell } from "./shell";

type Kind = "week" | "month";
type Settings = {
  autoSend: boolean;
  skipEmpty: boolean;
  includeParents: boolean;
  opening: string | null;
  closing: string | null;
};
type Run = {
  id: string;
  kind: string;
  periodStart: string;
  trigger: string;
  startedBy: string | null;
  status: string;
  sent: number;
  skipped: number;
  failed: number;
  details: unknown;
  startedAt: string;
};
type Data = {
  period: { kind: Kind; start: string; end: string; label: string };
  periods: { start: string; label: string }[];
  settings: Settings;
  setup: { configured: boolean; from: string; testAddress: boolean };
  rows: PlanRow[];
  runs: Run[];
};
type Summary = {
  dry: boolean;
  label: string;
  sent: number;
  skipped: number;
  failed: number;
  details: { name: string; result: string; reason: string | null }[];
};

const TABS: { value: Kind; label: string }[] = [
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];

// Sizes written out: Bootstrap's .text-sm/.text-xs have no line height
const outlineBtn =
  "inline-flex items-center justify-center gap-[6px] whitespace-nowrap rounded-full border-[1px] border-border bg-background/70 px-[14px] py-[8px] text-[13px] font-semibold leading-[18px] transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50";
const primaryBtn =
  "inline-flex items-center justify-center gap-[6px] whitespace-nowrap rounded-full bg-gradient-to-r from-primary to-accent px-[16px] py-[9px] text-[13px] font-semibold leading-[18px] text-primary-foreground shadow-md transition-shadow hover:shadow-lg disabled:opacity-50";
const roundBtn =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full border-[1px] border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:pointer-events-none disabled:opacity-40";

const fmtWhen = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

// The admin's Report Emails page
export function ReportEmailsManager() {
  const [kind, setKind] = React.useState<Kind>("week");
  const [picked, setPicked] = React.useState<Record<Kind, string | null>>({ week: null, month: null });
  const [data, setData] = React.useState<Data | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [reload, setReload] = React.useState(0);
  const [summary, setSummary] = React.useState<Summary | null>(null);
  const [confirm, setConfirm] = React.useState<{ row: PlanRow | null } | null>(null);
  const [sending, setSending] = React.useState(false);
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [dryRunning, setDryRunning] = React.useState(false);
  const [preview, setPreview] = React.useState<PlanRow | null>(null);
  const [editEmails, setEditEmails] = React.useState<PlanRow | null>(null);
  const [settingsOpen, setSettingsOpen] = React.useState(false);

  const date = picked[kind];
  React.useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    fetch(`/api/admin/report-emails?kind=${kind}${date ? `&date=${date}` : ""}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? "Couldn't load");
        return d as Data;
      })
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setLoadError(e.message));
    return () => {
      cancelled = true;
    };
  }, [kind, date, reload]);

  const shown = data && data.period.kind === kind ? data : null;
  if (!shown) {
    return loadError ? <Banner tone="red" icon={AlertTriangle} title="Couldn't load report emails">{loadError}</Banner> : <ReportEmailsShell />;
  }

  const period = shown.period;
  const at = Math.max(0, shown.periods.findIndex((p) => p.start === period.start));
  const toSend = shown.rows.filter((r) => r.action === "send");
  const alreadySent = shown.rows.filter((r) => r.sent).length;
  const pick = (start: string) => setPicked((p) => ({ ...p, [kind]: start }));
  const refresh = () => setReload((n) => n + 1);

  async function send(opts: { studentId?: string; force?: boolean; dryRun?: boolean }) {
    const res = await fetch("/api/admin/report-emails/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, date: period.start, ...opts }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    if (!res?.ok) throw new Error(d?.error ?? "Sending failed. Check your connection and try again.");
    return d as { sent: number; skipped: number; failed: number; details: Summary["details"] };
  }

  async function dryRun() {
    setDryRunning(true);
    try {
      const d = await send({ dryRun: true });
      setSummary({ dry: true, label: period.label, ...d });
    } catch (e) {
      setSummary({ dry: true, label: period.label, sent: 0, skipped: 0, failed: 1, details: [{ name: "Dry run", result: "failed", reason: (e as Error).message }] });
    }
    setDryRunning(false);
  }

  async function confirmSend() {
    if (!confirm) return;
    setSending(true);
    setSendError(null);
    try {
      const row = confirm.row;
      const d = await send(row ? { studentId: row.studentId, force: !!row.sent } : {});
      setSummary({ dry: false, label: period.label, ...d });
      setConfirm(null);
      refresh();
    } catch (e) {
      setSendError((e as Error).message);
    }
    setSending(false);
  }

  const kindWord = kind === "week" ? "weekly" : "monthly";

  return (
    <div className="space-y-6">
      {(!shown.setup.configured || shown.setup.testAddress) && (
        <Banner tone="amber" icon={AlertTriangle} title={shown.setup.configured ? "Emails can't reach parents yet" : "Email isn't set up"}>
          {shown.setup.configured ? (
            <>
              Emails go out from Resend&apos;s test address ({shown.setup.from}), which only delivers to the Resend account
              owner. Verify quranwest.com in Resend and set EMAIL_FROM (for example reports@quranwest.com) to reach
              students and parents.
            </>
          ) : (
            <>RESEND_API_KEY is missing, so no email can be sent. Add it to the environment variables.</>
          )}
        </Banner>
      )}

      {/* relative z-[5]: the period menu opens over the cards below */}
      <div className="adm-glass relative z-[5] rounded-2xl border-[1px] border-border bg-card px-[16px] py-[14px] sm:px-[20px]">
        <div className="flex flex-wrap items-center gap-x-[12px] gap-y-[10px]">
          <ReportTabs tabs={TABS} value={kind} onChange={(k) => { setKind(k); setSummary(null); }} />
          <div className="flex min-w-0 items-center gap-[6px]">
            {/* Older periods are further down the list */}
            <button type="button" onClick={() => pick(shown.periods[at + 1].start)} disabled={at >= shown.periods.length - 1} aria-label="Previous" title="Previous" className={roundBtn}>
              <ChevronLeft className="h-4 w-4" />
            </button>
            <FilterSelect label={kind === "week" ? "Week" : "Month"} value={period.start} onChange={pick} options={shown.periods.map((p) => ({ value: p.start, label: p.label }))} />
            <button type="button" onClick={() => pick(shown.periods[at - 1].start)} disabled={at <= 0} aria-label="Next" title="Next" className={roundBtn}>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          {/* Phones: the three buttons share a row */}
          <div className="grid w-full grid-cols-[auto_1fr_1fr] gap-[8px] lg:ml-auto lg:flex lg:w-auto">
            <button type="button" onClick={() => setSettingsOpen(true)} aria-label="Settings" title="Settings" className={roundBtn}>
              <Settings className="h-4 w-4" />
            </button>
            <button type="button" onClick={dryRun} disabled={dryRunning} className={outlineBtn} title="See who would get it, without sending">
              <Eye className="h-4 w-4" /> {dryRunning ? "Checking…" : "Dry run"}
            </button>
            <button type="button" onClick={() => { setSendError(null); setConfirm({ row: null }); }} disabled={toSend.length === 0} className={primaryBtn}>
              <Send className="h-4 w-4" /> Send all ({toSend.length})
            </button>
          </div>
        </div>
        <p className="mt-[10px] text-[12px] leading-[17px] text-muted-foreground">
          Automatic sending is{" "}
          <b className={shown.settings.autoSend ? "text-emerald-600" : "text-rose-600"}>{shown.settings.autoSend ? "on" : "off"}</b>:
          weekly reports every Monday and monthly reports on the 1st, at 8 PM PKT, for the period just ended. A report already sent is never sent twice unless you resend it.
        </p>
      </div>

      <StatTiles
        stats={[
          { icon: Users, label: "Students", value: String(shown.rows.length) },
          { icon: Send, label: "Will send", value: String(toSend.length) },
          { icon: MailCheck, label: "Already sent", value: String(alreadySent) },
          { icon: SkipForward, label: "Skipped", value: String(shown.rows.length - toSend.length - alreadySent) },
        ]}
      />

      {summary && <SummaryCard summary={summary} onClose={() => setSummary(null)} />}

      {/* The students: where their report goes and what happens to it */}
      <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
        <div className="flex items-center justify-between gap-[12px] border-b border-border px-[16px] py-[14px] sm:px-[20px]">
          <div className="min-w-0">
            <h2 className="text-[15px] font-bold leading-[20px]">Students</h2>
            <p className="text-[11.5px] leading-[16px] text-muted-foreground">
              The {kindWord} report for {period.label}
            </p>
          </div>
        </div>
        {shown.rows.length === 0 ? (
          <p className="px-[20px] py-[40px] text-center text-[13px] leading-[18px] text-muted-foreground">
            No active students were enrolled in this {kind}.
          </p>
        ) : (
          <ul className="adm-rows divide-y divide-border">
            {shown.rows.map((r) => (
              <li key={r.studentId} className="flex flex-wrap items-center gap-x-[16px] gap-y-[10px] px-[16px] py-[14px] sm:px-[20px]">
                <div className="flex min-w-0 flex-1 basis-[220px] items-center gap-[12px]">
                  <Avatar name={r.name} src={r.image} size={36} />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold leading-[20px]">{r.name}</p>
                    <div className="mt-[3px] flex flex-wrap items-center gap-[6px]">
                      <EmailChip email={r.email} label="Student" />
                      {r.parentEmails.map((p) => (
                        <EmailChip key={p} email={p} label="Parent" muted={!shown.settings.includeParents} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex min-w-0 basis-[200px] items-center">
                  <StatusPill row={r} />
                </div>
                <div className="flex items-center gap-[6px] max-sm:w-full">
                  <button type="button" onClick={() => setPreview(r)} aria-label={`Preview ${r.name}'s email`} title="Preview the email" className={roundBtn}>
                    <Eye className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => setEditEmails(r)} aria-label={`Parent emails for ${r.name}`} title="Parent emails" className={roundBtn}>
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSendError(null); setConfirm({ row: r }); }}
                    disabled={r.recipients.length === 0}
                    className={`${outlineBtn} max-sm:flex-1`}
                    title={r.sent ? "Send this report again" : "Send this report now"}
                  >
                    {r.sent ? <RotateCcw className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                    {r.sent ? "Resend" : "Send"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <RecentRuns runs={shown.runs} />

      {confirm && (
        <ConfirmDialog
          title={confirm.row ? (confirm.row.sent ? `Resend ${confirm.row.name}'s report?` : `Send ${confirm.row.name}'s report?`) : `Send ${toSend.length} ${kindWord} reports?`}
          confirmLabel={confirm.row ? (confirm.row.sent ? "Resend" : "Send") : "Send all"}
          icon={Send}
          tone="primary"
          busy={sending}
          error={sendError}
          onConfirm={confirmSend}
          onCancel={() => setConfirm(null)}
        >
          {confirm.row ? (
            <>
              The {kindWord} report for {period.label} goes to {confirm.row.recipients.join(", ")}.
              {confirm.row.sent && " They already had it once; this sends it again with the latest records."} Emails can&apos;t be unsent.
            </>
          ) : (
            <>
              The {kindWord} report for {period.label} goes to {toSend.length} {toSend.length === 1 ? "family" : "families"}. Students who already had
              it, have no email or had nothing recorded are skipped. Emails can&apos;t be unsent.
            </>
          )}
        </ConfirmDialog>
      )}

      {preview && <PreviewModal row={preview} kind={kind} date={period.start} onClose={() => setPreview(null)} />}
      {editEmails && <ParentEmailsModal row={editEmails} onClose={() => setEditEmails(null)} onSaved={refresh} />}
      {settingsOpen && <SettingsModal settings={shown.settings} onClose={() => setSettingsOpen(false)} onSaved={refresh} />}
    </div>
  );
}

function Banner({ tone, icon: Icon, title, children }: { tone: "amber" | "red"; icon: LucideIcon; title: string; children: React.ReactNode }) {
  const color = tone === "amber" ? "border-amber-500/40 bg-amber-500/10 text-amber-700" : "border-destructive/30 bg-destructive/10 text-destructive";
  return (
    <div className={`flex items-start gap-[12px] rounded-2xl border-[1px] p-[16px] text-[13px] leading-[19px] ${color}`}>
      <Icon className="mt-[1px] h-4 w-4 shrink-0" />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="mt-[2px] opacity-90">{children}</p>
      </div>
    </div>
  );
}

function EmailChip({ email, label, muted = false }: { email: string; label: string; muted?: boolean }) {
  return (
    <span
      title={muted ? "Parent emails are turned off in Settings" : `${label} email`}
      className={`inline-flex max-w-full items-center gap-[4px] rounded-full bg-primary/10 px-[8px] py-[1px] text-[11.5px] font-semibold leading-[17px] text-primary ${muted ? "line-through opacity-60" : ""}`}
    >
      <span className="shrink-0 font-normal opacity-75">{label}:</span>
      <span className="truncate">{email}</span>
    </span>
  );
}

function StatusPill({ row }: { row: PlanRow }) {
  const base = "inline-flex max-w-full items-center gap-[5px] rounded-full px-[10px] py-[3px] text-[12px] font-semibold leading-[17px]";
  if (row.action === "send") {
    return (
      <span className={`${base} bg-primary/10 text-primary`}>
        <Send className="h-3.5 w-3.5 shrink-0" /> Will send
      </span>
    );
  }
  if (row.sent) {
    return (
      <span className={`${base} bg-emerald-500/10 text-emerald-600`}>
        <MailCheck className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 sm:truncate">
          Sent {fmtWhen(row.sent.at)} · {row.sent.by}
        </span>
      </span>
    );
  }
  return (
    <span className={`${base} bg-muted text-muted-foreground`}>
      <MailX className="h-3.5 w-3.5 shrink-0" />
      <span className="min-w-0 sm:truncate">Skipped: {row.reason}</span>
    </span>
  );
}

// After a send or a dry run: the counts, and who was skipped or failed and why
function SummaryCard({ summary, onClose }: { summary: Summary; onClose: () => void }) {
  const notes = summary.details.filter((d) => d.result === "skipped" || d.result === "failed");
  return (
    <div className="adm-glass rounded-2xl border-[1px] border-border bg-card p-[16px] sm:p-[20px]">
      <div className="flex items-start gap-[12px]">
        <span className="adm-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
          {summary.dry ? <Eye className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-bold leading-[20px]">
            {summary.dry ? `Dry run for ${summary.label}: nothing was sent` : `Sent for ${summary.label}`}
          </p>
          <p className="mt-[2px] text-[13px] leading-[19px] text-muted-foreground">
            <b className="text-emerald-600">{summary.sent}</b> {summary.dry ? "would be sent" : "sent"} ·{" "}
            <b>{summary.skipped}</b> skipped
            {summary.failed > 0 && (
              <>
                {" "}· <b className="text-rose-600">{summary.failed}</b> failed
              </>
            )}
          </p>
          {notes.length > 0 && (
            <ul className="mt-[10px] space-y-[4px]">
              {notes.map((d, i) => (
                <li key={i} className="text-[12.5px] leading-[18px]">
                  <span className="font-semibold">{d.name}</span>
                  <span className={d.result === "failed" ? "text-rose-600" : "text-muted-foreground"}>
                    {" "}· {d.result === "failed" ? "failed" : "skipped"}: {d.reason}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function RecentRuns({ runs }: { runs: Run[] }) {
  const who = (r: Run) =>
    r.trigger === "scheduled" ? "Scheduled send" : r.trigger === "single" ? `One student, by ${r.startedBy ?? "an admin"}` : `Send all, by ${r.startedBy ?? "an admin"}`;
  const firstError = (r: Run) => {
    const list = Array.isArray(r.details) ? (r.details as { result?: string; reason?: string | null }[]) : [];
    return list.find((d) => d.result === "failed")?.reason ?? null;
  };
  return (
    <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card">
      <div className="flex items-center gap-[10px] border-b border-border px-[16px] py-[14px] sm:px-[20px]">
        <History className="h-4 w-4 text-primary" />
        <h2 className="text-[15px] font-bold leading-[20px]">Recent sends</h2>
      </div>
      {runs.length === 0 ? (
        <p className="px-[20px] py-[28px] text-center text-[13px] leading-[18px] text-muted-foreground">Nothing has been sent yet.</p>
      ) : (
        <ul className="adm-rows divide-y divide-border">
          {runs.map((r) => {
            const label = periodOf(r.kind === "month" ? "month" : "week", r.periodStart.slice(0, 10)).label;
            const err = firstError(r);
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-x-[16px] gap-y-[4px] px-[16px] py-[12px] sm:px-[20px]">
                <div className="min-w-0 flex-1 basis-[240px]">
                  <p className="text-[13.5px] font-semibold leading-[19px]">
                    {r.kind === "month" ? "Monthly" : "Weekly"} · {label}
                  </p>
                  <p className="text-[12px] leading-[17px] text-muted-foreground">
                    {fmtWhen(r.startedAt)} PKT · {who(r)}
                    {r.status === "RUNNING" && " · sending…"}
                    {r.status === "FAILED" && " · stopped with an error"}
                  </p>
                  {err && <p className="text-[12px] leading-[17px] text-rose-600">{err}</p>}
                </div>
                <p className="text-[12.5px] leading-[18px] text-muted-foreground">
                  <b className="text-emerald-600">{r.sent}</b> sent · <b>{r.skipped}</b> skipped
                  {r.failed > 0 && (
                    <>
                      {" "}· <b className="text-rose-600">{r.failed}</b> failed
                    </>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// The email as it will go, in a frame
function PreviewModal({ row, kind, date, onClose }: { row: PlanRow; kind: Kind; date: string; onClose: () => void }) {
  const [email, setEmail] = React.useState<{ subject: string; html: string; recipients: string[] } | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    fetch(`/api/admin/report-emails/preview?kind=${kind}&date=${date}&studentId=${row.studentId}`, { cache: "no-store" })
      .then(async (r) => {
        const d = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(d.error ?? "Couldn't build the email");
        setEmail(d);
      })
      .catch((e: Error) => setError(e.message));
  }, [kind, date, row.studentId]);

  return (
    <AdminModal
      icon={Mail}
      title="Email preview"
      sub={row.name}
      onClose={onClose}
      onSubmit={(e) => {
        e.preventDefault();
        onClose();
      }}
      maxWidth="max-w-[760px]"
      footer={null}
      cancel={
        <button type="button" onClick={onClose} className={outlineBtn}>
          Close
        </button>
      }
    >
      {error ? (
        <ModalError>{error}</ModalError>
      ) : !email ? (
        <p className="py-[40px] text-center text-[13px] leading-[18px] text-muted-foreground">Building the email…</p>
      ) : (
        <>
          <dl className="space-y-[4px] text-[13px] leading-[19px]">
            <div className="flex gap-[8px]">
              <dt className="w-[60px] shrink-0 font-normal text-muted-foreground">To</dt>
              <dd className="mb-[0px] min-w-0 break-words font-semibold">{email.recipients.join(", ") || "Nobody (no email on file)"}</dd>
            </div>
            <div className="flex gap-[8px]">
              <dt className="w-[60px] shrink-0 font-normal text-muted-foreground">Subject</dt>
              <dd className="mb-[0px] min-w-0 break-words font-semibold">{email.subject}</dd>
            </div>
          </dl>
          <iframe title="Email preview" srcDoc={email.html} sandbox="" className="h-[60vh] w-full rounded-xl border-[1px] border-border bg-white" />
        </>
      )}
    </AdminModal>
  );
}

function ParentEmailsModal({ row, onClose, onSaved }: { row: PlanRow; onClose: () => void; onSaved: () => void }) {
  const [emails, setEmails] = React.useState<string[]>([row.parentEmails[0] ?? "", row.parentEmails[1] ?? ""]);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/admin/students/${row.studentId}/parent-emails`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ emails: emails.filter((x) => x.trim()) }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) {
      setError(d?.error ?? "Couldn't save");
      return;
    }
    onSaved();
    onClose();
  }

  return (
    <AdminModal
      icon={Mail}
      title="Parent emails"
      sub={row.name}
      onClose={onClose}
      onSubmit={save}
      footer={
        <ModalSubmit busy={busy} icon={Save}>
          Save
        </ModalSubmit>
      }
    >
      <p className="text-[12.5px] leading-[18px] text-muted-foreground">
        The student&apos;s own email ({row.email}) always gets the report. Add up to two parent or guardian emails to send it to as well.
      </p>
      {[0, 1].map((i) => (
        <div key={i}>
          <label htmlFor={`parent-email-${i}`} className={MODAL_LABEL}>
            Parent email {i + 1} <span className="font-normal">(optional)</span>
          </label>
          <input
            id={`parent-email-${i}`}
            type="email"
            value={emails[i]}
            onChange={(e) => setEmails((list) => list.map((x, j) => (j === i ? e.target.value : x)))}
            placeholder="parent@example.com"
            className={MODAL_FIELD}
          />
        </div>
      ))}
      {error && <ModalError>{error}</ModalError>}
    </AdminModal>
  );
}

function SettingsModal({ settings, onClose, onSaved }: { settings: Settings; onClose: () => void; onSaved: () => void }) {
  const [s, setS] = React.useState(settings);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/admin/report-emails/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...s, opening: s.opening ?? "", closing: s.closing ?? "" }),
    }).catch(() => null);
    const d = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) {
      setError(d?.error ?? "Couldn't save");
      return;
    }
    onSaved();
    onClose();
  }

  const toggles: { key: "autoSend" | "skipEmpty" | "includeParents"; label: string; hint: string }[] = [
    { key: "autoSend", label: "Send automatically", hint: "Weekly reports on Monday and monthly reports on the 1st, at 8 PM PKT. Sending by hand works either way." },
    { key: "skipEmpty", label: "Skip students with nothing recorded", hint: "No email when nothing at all was recorded for them in the period. Sending one student by hand always sends." },
    { key: "includeParents", label: "Also send to parent emails", hint: "As well as the student's own email." },
  ];

  return (
    <AdminModal
      icon={Settings}
      title="Report email settings"
      sub="For the weekly and monthly emails"
      onClose={onClose}
      onSubmit={save}
      closeOnBackdrop={false}
      maxWidth="max-w-[580px]"
      footer={
        <ModalSubmit busy={busy} icon={Save}>
          Save settings
        </ModalSubmit>
      }
    >
      {toggles.map((t) => (
        <div key={t.key} className="flex items-start justify-between gap-[14px]">
          <div className="min-w-0">
            <p className="text-[13.5px] font-semibold leading-[19px]">{t.label}</p>
            <p className="mt-[2px] text-[12px] leading-[17px] text-muted-foreground">{t.hint}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={s[t.key]}
            aria-label={t.label}
            onClick={() => setS((x) => ({ ...x, [t.key]: !x[t.key] }))}
            className={`relative mt-[2px] h-[24px] w-[42px] shrink-0 rounded-full transition-colors ${s[t.key] ? "bg-gradient-to-r from-primary to-accent" : "bg-muted ring-1 ring-border"}`}
          >
            <span className={`absolute top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow transition-[left] ${s[t.key] ? "left-[21px]" : "left-[3px]"}`} />
          </button>
        </div>
      ))}
      {(["opening", "closing"] as const).map((k) => (
        <div key={k}>
          <label htmlFor={`setting-${k}`} className={MODAL_LABEL}>
            {k === "opening" ? "Opening paragraph" : "Closing paragraph"}
          </label>
          <textarea
            id={`setting-${k}`}
            value={s[k] ?? ""}
            onChange={(e) => setS((x) => ({ ...x, [k]: e.target.value }))}
            rows={3}
            maxLength={1000}
            placeholder={
              k === "opening"
                ? "Here is {student}'s progress for {period}, put together from what their teachers recorded in class."
                : "If you would like to talk about anything in this report, just reply to this email and our team will get back to you."
            }
            className={`${MODAL_FIELD} resize-y`}
          />
        </div>
      ))}
      <p className="text-[12px] leading-[17px] text-muted-foreground">
        Leave a paragraph empty for the wording shown. {"{student}"} becomes the student&apos;s name and {"{period}"} the week or month.
      </p>
      {error && <ModalError>{error}</ModalError>}
    </AdminModal>
  );
}
