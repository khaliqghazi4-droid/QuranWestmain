"use client";

import * as React from "react";
import { BookMarked, Layers } from "lucide-react";

type View = "surah" | "juz";

// The Quran Reader's browse card: the 114 surahs, or the 30 juz (para).
// Both lists come rendered from the server; this only picks which one shows.
// The list kept, and the card last opened, ride in the address
// (?view=juz&at=5), so coming back from a juz or a surah (its Back link, or
// the browser's Back) shows the same list, scrolled to that card.
export function BrowseSwitch({
  surahs,
  juz,
  initialView,
  at,
}: {
  surahs: React.ReactNode;
  juz: React.ReactNode;
  initialView?: string;
  at?: string;
}) {
  const [view, setView] = React.useState<View>(initialView === "juz" ? "juz" : "surah");

  // Back from a juz or a surah: its card, centred, with a short glow
  React.useEffect(() => {
    const n = Number(at);
    if (!Number.isInteger(n) || n < 1) return;
    let glow: number | undefined;
    // after the route has settled its own scroll
    const timer = window.setTimeout(() => {
      const card = document.getElementById(`${view}-card-${n}`);
      if (!card) return;
      card.scrollIntoView({ block: "center" });
      card.style.boxShadow = "0 0 0 2px hsl(var(--primary)), 0 16px 36px -14px hsl(var(--primary) / 0.55)";
      glow = window.setTimeout(() => {
        card.style.boxShadow = "";
      }, 2200);
    }, 80);
    return () => {
      window.clearTimeout(timer);
      if (glow) window.clearTimeout(glow);
    };
    // only on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The address carries the list in view (and the card being opened)
  function remember(next: View, card?: string) {
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", next);
      if (card) url.searchParams.set("at", card);
      else url.searchParams.delete("at");
      window.history.replaceState(window.history.state, "", url);
    } catch {}
  }

  function choose(next: View) {
    setView(next);
    remember(next);
  }

  const options = [
    { key: "surah" as const, label: "By Surah", icon: BookMarked },
    { key: "juz" as const, label: "By Juz (Para)", icon: Layers },
  ];

  return (
    <div
      className="space-y-4"
      // opening a card: this page's address now points back to it, for the
      // browser's Back button
      onClickCapture={(e) => {
        const card = (e.target as HTMLElement).closest<HTMLElement>("[data-at]");
        if (card?.dataset.at) remember(view, card.dataset.at);
      }}
    >
      <div className="grid grid-cols-2 gap-1 rounded-full border border-border bg-muted/50 p-1 sm:inline-grid">
        {options.map((o) => {
          const active = view === o.key;
          const Icon = o.icon;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => choose(o.key)}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold transition-all ${
                active
                  ? "bg-gradient-to-r from-primary to-accent text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {o.label}
            </button>
          );
        })}
      </div>
      <div className={view === "surah" ? "" : "hidden"}>{surahs}</div>
      <div className={view === "juz" ? "" : "hidden"}>{juz}</div>
    </div>
  );
}
