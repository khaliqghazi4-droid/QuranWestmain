"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { BookOpen, Loader2, Search, Trophy, X } from "lucide-react";
import { SURAHS } from "@/lib/surahs";

type Status = "LEARNING" | "MEMORIZED";
type Filter = "all" | "MEMORIZED" | "LEARNING";

// Teacher (or admin) pop-up to mark a student's hifz surah by surah:
// not started · learning · memorized. Each click saves at once; a failed
// save puts the surah back and says so.
export function HifzModal({
  studentId,
  studentName,
  onClose,
}: {
  studentId: string;
  studentName: string;
  onClose: () => void;
}) {
  const [status, setStatus] = React.useState<Map<number, Status> | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState<Set<number>>(new Set());
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [query, setQuery] = React.useState("");
  const [filter, setFilter] = React.useState<Filter>("all");
  const [mounted, setMounted] = React.useState(false);

  React.useEffect(() => setMounted(true), []);

  React.useEffect(() => {
    let cancelled = false;
    fetch(`/api/students/${studentId}/hifz`)
      .then(async (res) => {
        if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Couldn't load");
        return res.json() as Promise<{ surahs: { surah: number; status: Status }[] }>;
      })
      .then((data) => {
        if (!cancelled) setStatus(new Map(data.surahs.map((s) => [s.surah, s.status])));
      })
      .catch((e: Error) => {
        if (!cancelled) setLoadError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [studentId]);

  // Escape closes
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function setSurah(surah: number, next: Status | null) {
    if (!status) return;
    const before = status.get(surah) ?? null;
    if (before === next) return;
    setSaveError(null);
    setStatus((m) => {
      const copy = new Map(m);
      if (next) copy.set(surah, next);
      else copy.delete(surah);
      return copy;
    });
    setSaving((s) => new Set(s).add(surah));
    try {
      const res = await fetch(`/api/students/${studentId}/hifz`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ surah, status: next }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Couldn't save");
    } catch (e) {
      setStatus((m) => {
        const copy = new Map(m);
        if (before) copy.set(surah, before);
        else copy.delete(surah);
        return copy;
      });
      setSaveError(`${SURAHS[surah - 1].name}: ${(e as Error).message}`);
    } finally {
      setSaving((s) => {
        const copy = new Set(s);
        copy.delete(surah);
        return copy;
      });
    }
  }

  const memorized = status ? Array.from(status.values()).filter((s) => s === "MEMORIZED").length : 0;
  const learning = status ? Array.from(status.values()).filter((s) => s === "LEARNING").length : 0;
  const q = query.trim().toLowerCase();
  const rows = SURAHS.map((s, i) => ({ n: i + 1, ...s, st: status?.get(i + 1) ?? null })).filter(
    (r) =>
      (filter === "all" || r.st === filter) &&
      (!q || r.name.toLowerCase().includes(q) || String(r.n) === q)
  );

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: SURAHS.length },
    { key: "MEMORIZED", label: "Memorized", count: memorized },
    { key: "LEARNING", label: "Learning", count: learning },
  ];

  if (!mounted) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-[16px] backdrop-blur-sm"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Hifz of ${studentName}`}
        className="adm-modal flex max-h-[90vh] w-full max-w-[640px] flex-col overflow-hidden rounded-2xl border-[1px] border-border bg-card shadow-2xl animate-fade-in"
      >
        {/* Header */}
        <div className="flex items-start gap-[12px] border-b border-border px-[20px] py-[16px]">
          <span className="adm-icon grid h-[40px] w-[40px] shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-primary-foreground">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[16px] font-bold leading-[22px]">Hifz · {studentName}</h2>
            <p className="text-[12px] leading-[18px] text-muted-foreground">
              {status ? (
                <>
                  <span className="font-bold text-foreground">{memorized}</span> of 114 surahs memorized
                  {learning > 0 && <> · {learning} learning</>}
                </>
              ) : (
                "Loading…"
              )}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search + filters */}
        <div className="flex flex-wrap items-center gap-[8px] border-b border-border px-[20px] py-[12px]">
          <div className="relative min-w-[180px] flex-1">
            <Search className="pointer-events-none absolute left-[12px] top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search surah name or number"
              className="w-full rounded-full border-[1px] border-border bg-background py-[7px] pl-[36px] pr-[12px] text-[13px] leading-[18px] focus:border-primary focus:outline-none"
            />
          </div>
          <div className="flex gap-[4px]">
            {filters.map((f) => (
              <button
                key={f.key}
                onClick={() => setFilter(f.key)}
                className={`rounded-full px-[12px] py-[6px] text-[12px] font-semibold leading-[16px] transition-colors ${
                  filter === f.key
                    ? "bg-gradient-to-r from-primary to-accent text-primary-foreground"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label} <span className="opacity-[0.8]">{f.count}</span>
              </button>
            ))}
          </div>
        </div>

        {saveError && (
          <p className="mx-[20px] mt-[10px] rounded-lg bg-destructive/10 px-[12px] py-[8px] text-[12px] leading-[17px] text-destructive">
            {saveError}
          </p>
        )}

        {/* The list */}
        <div className="scroller min-h-[200px] flex-1 overflow-y-auto px-[12px] py-[8px]">
          {loadError ? (
            <p className="px-[8px] py-[24px] text-center text-[13px] leading-[19px] text-destructive">{loadError}</p>
          ) : !status ? (
            <div className="grid place-items-center py-[40px] text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : rows.length === 0 ? (
            <p className="px-[8px] py-[24px] text-center text-[13px] leading-[19px] text-muted-foreground">
              No surahs here
            </p>
          ) : (
            <ul className="divide-y divide-border">
              {rows.map((r) => (
                // Phones: the three buttons go under the name, full width
                <li key={r.n} className="flex flex-wrap items-center gap-x-[12px] gap-y-[8px] px-[8px] py-[8px] sm:flex-nowrap">
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[13px] font-bold leading-[16px] tabular-nums ${
                      r.st === "MEMORIZED"
                        ? "adm-icon bg-gradient-to-br from-primary to-accent text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {r.n}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] font-semibold leading-[19px]">{r.name}</p>
                    <p className="text-[11.5px] leading-[16px] text-muted-foreground">{r.verses} ayat</p>
                  </div>
                  {saving.has(r.n) && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-muted-foreground" />}
                  <div className="ml-[48px] flex w-[calc(100%-48px)] shrink-0 overflow-hidden rounded-full border-[1px] border-border text-[11.5px] font-semibold leading-[16px] sm:ml-0 sm:w-auto">
                    {(
                      [
                        { v: null, label: "Not started" },
                        { v: "LEARNING", label: "Learning" },
                        { v: "MEMORIZED", label: "Memorized" },
                      ] as const
                    ).map((o) => {
                      const on = r.st === o.v;
                      return (
                        <button
                          key={o.label}
                          onClick={() => setSurah(r.n, o.v)}
                          aria-pressed={on}
                          className={`inline-flex flex-1 items-center justify-center gap-[4px] px-[10px] py-[5px] transition-colors sm:flex-none ${
                            on
                              ? o.v === "MEMORIZED"
                                ? "bg-emerald-500/15 text-emerald-700"
                                : o.v === "LEARNING"
                                  ? "bg-amber-500/15 text-amber-700"
                                  : "bg-muted text-foreground"
                              : "text-muted-foreground hover:bg-muted/60"
                          }`}
                        >
                          {o.v === "MEMORIZED" && on && <Trophy className="h-3 w-3" />}
                          {o.label}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-center justify-between gap-[12px] border-t border-border px-[20px] py-[12px]">
          <p className="text-[11.5px] leading-[16px] text-muted-foreground">Changes save as you click</p>
          <button
            onClick={onClose}
            className="rounded-full bg-gradient-to-r from-primary to-accent px-[18px] py-[8px] text-[13px] font-semibold leading-[18px] text-primary-foreground shadow-md"
          >
            Done
          </button>
        </div>
      </div>
    </div>,
    document.querySelector(".admin-dashboard") ?? document.body
  );
}
