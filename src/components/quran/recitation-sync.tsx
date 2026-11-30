"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

// Follow-along for the Surah Reader: which verse, and which word, is being
// recited right now. The audio players set them (the chapter player from its
// verse and word timings, a verse's own player when it starts — its own
// recording has no word timings, so it lights the verse only). Each VerseCard
// watches the verse: the one being recited is scrolled to the middle of the
// screen and lit up. The word lives in a small store of its own, so a new word
// (a few times a second) re-renders only the verse it is in, not every verse.
type WordStore = {
  get: () => { verse: number | null; word: number | null };
  set: (verse: number | null, word: number | null) => void;
  subscribe: (listener: () => void) => () => void;
};

type Recitation = {
  active: number | null;
  setActive: (verse: number | null) => void;
  words: WordStore;
};

const RecitationContext = React.createContext<Recitation | null>(null);

function createWordStore(): WordStore {
  let state = { verse: null as number | null, word: null as number | null };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(verse, word) {
      if (state.verse === verse && state.word === word) return;
      state = { verse, word };
      listeners.forEach((l) => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function RecitationProvider({ children }: { children: React.ReactNode }) {
  const [active, setActiveState] = React.useState<number | null>(null);
  const [words] = React.useState(createWordStore);
  const setActive = React.useCallback(
    (verse: number | null) => {
      setActiveState(verse);
      // a new verse starts with no word lit until its first word's time
      if (words.get().verse !== verse) words.set(verse, null);
    },
    [words]
  );
  const value = React.useMemo(() => ({ active, setActive, words }), [active, setActive, words]);
  return <RecitationContext.Provider value={value}>{children}</RecitationContext.Provider>;
}

// null outside a RecitationProvider: the players then just play
export function useRecitation() {
  return React.useContext(RecitationContext);
}

const noStore = { subscribe: () => () => {}, get: () => null };

// The word being recited in this verse (its position), or null
function useActiveWord(verse: number) {
  const ctx = useRecitation();
  const store = ctx?.words;
  return React.useSyncExternalStore(
    store?.subscribe ?? noStore.subscribe,
    () => {
      const s = store?.get();
      return s && s.verse === verse ? s.word : null;
    },
    () => null
  );
}

export function VerseCard({
  verse,
  className,
  style,
  children,
}: {
  verse: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const ctx = useRecitation();
  const ref = React.useRef<HTMLDivElement | null>(null);
  const isActive = ctx?.active === verse;

  // Bring the verse being recited to the middle of the screen
  React.useEffect(() => {
    if (!isActive || !ref.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    ref.current.scrollIntoView({ block: "center", behavior: reduce ? "auto" : "smooth" });
  }, [isActive]);

  return (
    <div
      ref={ref}
      data-verse={verse}
      aria-current={isActive ? "true" : undefined}
      className={cn(
        className,
        "transition-[box-shadow,background-image] duration-300",
        // the Arabic in the theme colour (navy in light, gold in dark)
        isActive && "[&_p[dir=rtl]]:text-primary"
      )}
      // Inline, so the card keeps its own solid background under the tint and
      // the outline isn't flattened by the theme's border rules
      style={
        isActive
          ? {
              ...style,
              backgroundImage: "linear-gradient(hsl(var(--primary) / 0.08), hsl(var(--primary) / 0.08))",
              boxShadow: "0 0 0 2px hsl(var(--primary)), 0 16px 36px -14px hsl(var(--primary) / 0.55)",
            }
          : style
      }
    >
      {children}
    </div>
  );
}

// Arabic-Indic digits: in the Uthmanic Hafs font they draw the verse-end
// ornament with the number inside, as in the printed Mushaf
export function arabicNumber(n: number) {
  return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

// A verse's Arabic, word by word, so the word being recited can be lit, and
// the verse-end ornament with its number. In the Uthmanic Hafs font
// (.quran-text). Falls back to the plain text when the words didn't come.
export function VerseText({
  verse,
  text,
  words,
  end,
  className,
  style,
}: {
  verse: number;
  text: string;
  words?: { position: number; text: string }[];
  // the verse-end mark's text (the number in Arabic-Indic digits)
  end?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const word = useActiveWord(verse);
  const endMark = (
    <>
      {" "}
      <span className="quran-end select-none" aria-label={`end of verse ${verse}`}>
        {end ?? arabicNumber(verse)}
      </span>
    </>
  );
  if (!words?.length) {
    return (
      <p dir="rtl" className={cn("quran-text", className)} style={style}>
        {text}
        {endMark}
      </p>
    );
  }
  return (
    <p dir="rtl" className={cn("quran-text", className)} style={style}>
      {words.map((w, i) => (
        <React.Fragment key={w.position}>
          {i > 0 && " "}
          <span
            data-word={w.position}
            className={cn(
              "rounded-lg transition-colors duration-150",
              w.position === word && "is-lit [box-decoration-break:clone] [-webkit-box-decoration-break:clone]"
            )}
            // Inline, so no theme text rule can recolour it: the theme colour
            // behind, its own ink on top (white on navy, dark on gold), and a
            // little room round the word without moving the line
            style={
              w.position === word
                ? {
                    backgroundColor: "hsl(var(--primary))",
                    color: "hsl(var(--primary-foreground))",
                    boxShadow: "0 0 0 4px hsl(var(--primary))",
                  }
                : undefined
            }
          >
            {w.text}
          </span>
        </React.Fragment>
      ))}
      {endMark}
    </p>
  );
}
