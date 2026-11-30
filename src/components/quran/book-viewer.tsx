"use client";

import * as React from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, BookOpen } from "lucide-react";
import { FormSelect, type FormOption } from "@/components/admin/form-select";
import { cn } from "@/lib/utils";

// A book read page by page from one image per page: the full Mushaf and the
// Norani Qaida both use it. Two facing pages on a wide screen (odd page on
// the right, as Arabic/Urdu books open), one page on a phone, jump menus,
// a page box, arrow keys / swipe, a full-screen mode, and it reopens on the
// page this reader left off at.

export type BookJump = {
  label: string;
  width: number;
  options: FormOption[];
  // which option the page on show belongs to
  valueFor: (page: number) => string;
  // the page an option opens
  pageFor: (value: string) => number;
};

export function BookViewer({
  total,
  src,
  ratio,
  padded = false,
  storeKey,
  alt,
  heading,
  jumps,
  focus,
  onFocusChange,
}: {
  total: number;
  src: (page: number) => string;
  // page width / height
  ratio: number;
  // inset the image on its paper (transparent page scans)
  padded?: boolean;
  storeKey: string;
  alt: string;
  heading: (page: number) => { title: string; sub: string };
  jumps: BookJump[];
  focus: boolean;
  onFocusChange: (on: boolean) => void;
}) {
  const wide = useWide();
  const [page, setPage] = React.useState(1);
  const [draft, setDraft] = React.useState("1");
  const touchX = React.useRef<number | null>(null);

  const clamp = React.useCallback((p: number) => Math.min(total, Math.max(1, Math.round(p) || 1)), [total]);

  // Open where this reader left off last time
  React.useEffect(() => {
    try {
      const saved = Number(window.localStorage.getItem(storeKey));
      if (saved >= 1 && saved <= total) setPage(saved);
    } catch {}
  }, [storeKey, total]);

  React.useEffect(() => {
    setDraft(String(page));
    try {
      window.localStorage.setItem(storeKey, String(page));
    } catch {}
  }, [page, storeKey]);

  // On a wide screen two facing pages show at once; a spread starts at the
  // odd page.
  const first = wide ? (page % 2 === 0 ? page - 1 : page) : page;
  const shown = wide ? [first, first + 1].filter((p) => p <= total) : [first];
  const step = wide ? 2 : 1;

  const go = React.useCallback((p: number) => setPage(clamp(p)), [clamp]);
  const next = React.useCallback(
    () => setPage((p) => clamp((wide && p % 2 === 0 ? p - 1 : p) + step)),
    [wide, step, clamp]
  );
  const prev = React.useCallback(
    () => setPage((p) => clamp((wide && p % 2 === 0 ? p - 1 : p) - step)),
    [wide, step, clamp]
  );

  // Warm the cache for the pages either side
  React.useEffect(() => {
    for (const p of [first - 2, first - 1, first + step, first + step + 1]) {
      if (p >= 1 && p <= total) new Image().src = src(p);
    }
  }, [first, step, total, src]);

  // These books turn leftwards: the left arrow is the next page
  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowLeft") next();
      else if (e.key === "ArrowRight") prev();
      else if (e.key === "Escape" && focus) onFocusChange(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, focus, onFocusChange]);

  const head = heading(first);
  const inputId = `${storeKey}-page`;

  const navBtn =
    "inline-flex items-center justify-center gap-[6px] rounded-full border-[1px] border-border bg-card px-[14px] py-[8px] text-[13px] leading-[18px] font-semibold text-foreground transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-40";

  return (
    <div
      className={cn(
        "flex flex-col overflow-hidden border-[1px] border-border bg-card",
        focus ? "fixed inset-0 z-[60] rounded-none" : "rounded-2xl"
      )}
    >
      {/* Toolbar: where you are + jump controls */}
      <div className="flex flex-wrap items-center gap-[10px] border-b-[1px] border-border bg-muted/30 px-[14px] py-[10px]">
        <div className="flex min-w-0 items-center gap-[8px]">
          <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary to-accent text-primary-foreground">
            <BookOpen className="h-[15px] w-[15px]" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[14px] leading-[18px] font-bold">{head.title}</p>
            <p className="text-[12px] leading-[16px] text-muted-foreground">
              {head.sub ? `${head.sub} · ` : ""}Page {shown.join("–")} of {total}
            </p>
          </div>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-[8px]">
          {jumps.map((j) => (
            <div key={j.label} style={{ width: j.width }}>
              <FormSelect
                compact
                label={j.label}
                value={j.valueFor(first)}
                onChange={(v) => go(j.pageFor(v))}
                options={j.options}
              />
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go(Number(draft));
            }}
            className="flex items-center gap-[6px]"
          >
            <label htmlFor={inputId} className="text-[12px] leading-[16px] text-muted-foreground">
              Page
            </label>
            <input
              id={inputId}
              inputMode="numeric"
              value={draft}
              onChange={(e) => setDraft(e.target.value.replace(/\D/g, "").slice(0, 3))}
              onBlur={() => go(Number(draft))}
              className="adm-field w-[58px] rounded-lg border-[1px] border-border bg-background px-[8px] py-[6px] text-center text-[13px] leading-[18px] focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </form>
          <button
            type="button"
            onClick={() => onFocusChange(!focus)}
            className={navBtn}
            aria-label={focus ? "Exit full screen" : "Read full screen"}
          >
            {focus ? <Minimize2 className="h-[15px] w-[15px]" /> : <Maximize2 className="h-[15px] w-[15px]" />}
            <span className="hidden sm:inline">{focus ? "Exit" : "Full screen"}</span>
          </button>
        </div>
      </div>

      {/* The page(s) */}
      <div
        className={cn(
          "relative flex flex-1 items-center justify-center bg-[#efe6d2] px-[10px] py-[16px] dark:bg-[#1c1a16] sm:px-[20px]",
          focus && "min-h-0"
        )}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touchX.current === null) return;
          const dx = e.changedTouches[0].clientX - touchX.current;
          touchX.current = null;
          // drag the page rightwards to turn forward, as in an Arabic book
          if (dx > 50) next();
          else if (dx < -50) prev();
        }}
      >
        <div dir="rtl" className={cn("flex justify-center gap-[2px]", focus ? "h-full" : "w-full")}>
          {shown.map((p) => (
            <BookPage
              key={p}
              page={p}
              url={src(p)}
              alt={`${alt} page ${p}`}
              ratio={ratio}
              padded={padded}
              focus={focus}
              spread={shown.length > 1}
            />
          ))}
        </div>
      </div>

      {/* Turn controls: next sits on the left, as the book reads */}
      <div className="flex items-center justify-between gap-[10px] border-t-[1px] border-border px-[14px] py-[10px]">
        <button type="button" onClick={next} disabled={shown[shown.length - 1] >= total} className={navBtn}>
          <ChevronLeft className="h-[16px] w-[16px]" /> Next
        </button>
        <span className="text-[12px] leading-[16px] text-muted-foreground">
          {shown.join(" – ")} / {total}
        </span>
        <button type="button" onClick={prev} disabled={first <= 1} className={navBtn}>
          Previous <ChevronRight className="h-[16px] w-[16px]" />
        </button>
      </div>
    </div>
  );
}

function useWide() {
  const [wide, setWide] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return wide;
}

function BookPage({
  page,
  url,
  alt,
  ratio,
  padded,
  focus,
  spread,
}: {
  page: number;
  url: string;
  alt: string;
  ratio: number;
  padded: boolean;
  focus: boolean;
  spread: boolean;
}) {
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");

  return (
    <div
      className={cn(
        "relative overflow-hidden bg-[#fbf7ec] shadow-[0_10px_30px_-12px_rgb(60_40_10/0.45)] dark:bg-[#f3ecda]",
        focus ? "h-full max-w-full" : spread ? "w-1/2" : "w-full"
      )}
      style={{
        aspectRatio: String(ratio),
        // fit a page to the window's height (never smaller than readable)
        maxWidth: focus
          ? undefined
          : `min(${spread ? 520 : 560}px, max(340px, calc((100vh - 210px) * ${ratio})))`,
      }}
    >
      {state !== "ready" && (
        <div className="absolute inset-0 grid place-items-center">
          {state === "loading" ? (
            <div className="h-[28px] w-[28px] animate-spin rounded-full border-[3px] border-[#c9b98f] border-t-transparent" />
          ) : (
            <p dir="ltr" className="px-[16px] text-center text-[13px] leading-[18px] text-[#6b5a35]">
              Page {page} could not load. Check your connection and try again.
            </p>
          )}
        </div>
      )}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={alt}
        onLoad={() => setState("ready")}
        onError={() => setState("error")}
        className={cn(
          "absolute inset-0 h-full w-full object-contain transition-opacity duration-200",
          padded && "p-[4%]",
          state === "ready" ? "opacity-100" : "[opacity:0]"
        )}
      />
    </div>
  );
}
