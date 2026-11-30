"use client";

import * as React from "react";
import { Play, Pause, Loader2, Volume2 } from "lucide-react";
import type { VerseTiming } from "@/lib/quran-api";
import { useRecitation } from "./recitation-sync";

// Only one recitation plays at a time: starting one pauses the other (the
// dashboard's surah player in quran-audio.tsx takes part too)
export const ACTIVE_AUDIO: { current: HTMLAudioElement | null } = { current: null };

// A hidden <audio> with its state, following along as it plays: a verse's
// own audio lights that verse; a chapter's lights the verse and word its time
// falls in (see recitation-sync). Shared by the small verse buttons and the
// surah's floating player.
function useRecitationAudio({ verse, timings }: { verse?: number; timings?: VerseTiming[] }) {
  const ref = React.useRef<HTMLAudioElement | null>(null);
  const recitation = useRecitation();
  // Read inside the audio listeners, which are attached once
  const follow = React.useRef({ recitation, verse, timings, last: null as number | null });
  follow.current.recitation = recitation;
  follow.current.verse = verse;
  follow.current.timings = timings;
  const [playing, setPlaying] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [time, setTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [muted, setMutedState] = React.useState(false);
  const [volume, setVolumeState] = React.useState(1);

  React.useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const onPlay = () => {
      if (ACTIVE_AUDIO.current && ACTIVE_AUDIO.current !== a) {
        ACTIVE_AUDIO.current.pause();
      }
      ACTIVE_AUDIO.current = a;
      setPlaying(true);
      // a verse's audio lights its verse at once; the chapter's picks up its
      // place from the time (it may resume mid-surah)
      const f = follow.current;
      if (f.verse) f.recitation?.setActive(f.verse);
      else onTime();
    };
    const onTime = () => {
      setTime(a.currentTime);
      const f = follow.current;
      if (!f.timings?.length || !f.recitation) return;
      const ms = a.currentTime * 1000;
      const hit = f.timings.find((t) => ms >= t.from && ms < t.to);
      if (!hit) return;
      if (hit.verse !== f.last) {
        f.last = hit.verse;
        f.recitation.setActive(hit.verse);
      }
      // the word: kept lit through the short gaps between words
      const word = hit.words.find(([, from, to]) => ms >= from && ms < to);
      if (word) f.recitation.words.set(hit.verse, word[0]);
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      follow.current.last = null;
      follow.current.recitation?.setActive(null);
    };
    const onWait = () => setLoading(true);
    const onCanPlay = () => setLoading(false);
    const onMeta = () => setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    const onVolume = () => {
      setMutedState(a.muted);
      setVolumeState(a.volume);
    };
    const onError = () => {
      setLoading(false);
      setError(true);
    };
    const events: [string, () => void][] = [
      ["play", onPlay],
      ["pause", onPause],
      ["ended", onEnded],
      ["waiting", onWait],
      ["canplay", onCanPlay],
      ["playing", onCanPlay],
      ["loadedmetadata", onMeta],
      ["durationchange", onMeta],
      ["volumechange", onVolume],
      ["error", onError],
      ["timeupdate", onTime],
    ];
    for (const [e, fn] of events) a.addEventListener(e, fn);
    return () => {
      for (const [e, fn] of events) a.removeEventListener(e, fn);
      if (ACTIVE_AUDIO.current === a) {
        a.pause();
        ACTIVE_AUDIO.current = null;
      }
    };
  }, []);

  const toggle = React.useCallback(() => {
    const a = ref.current;
    if (!a) return;
    setError(false);
    if (a.paused) {
      const p = a.play();
      if (p?.catch) p.catch(() => setError(true));
    } else {
      a.pause();
    }
  }, []);

  const seek = React.useCallback((seconds: number) => {
    const a = ref.current;
    if (!a) return;
    a.currentTime = Math.max(0, seconds);
    setTime(a.currentTime);
  }, []);

  const setMuted = React.useCallback((m: boolean) => {
    if (ref.current) ref.current.muted = m;
  }, []);

  // 0–1; moving it up from silence also unmutes
  const setVolume = React.useCallback((v: number) => {
    const a = ref.current;
    if (!a) return;
    a.volume = Math.min(1, Math.max(0, v));
    a.muted = v === 0;
  }, []);

  return { ref, playing, loading, error, time, duration, muted, volume, toggle, seek, setMuted, setVolume };
}

// The small Play/Pause for one verse
export function AudioPlayer({
  src,
  label,
  variant = "primary",
  verse,
  timings,
}: {
  src: string;
  label?: string;
  variant?: "primary" | "ghost";
  // A single verse's audio: that verse is followed (centred, lit) while it plays
  verse?: number;
  // A whole chapter's audio: where each verse sits, to follow along verse by verse
  timings?: VerseTiming[];
}) {
  const p = useRecitationAudio({ verse, timings });

  const baseCls =
    variant === "primary"
      ? "inline-flex items-center gap-2 rounded-full bg-[hsl(var(--gold))] px-5 py-2 text-sm font-bold text-[hsl(220_32%_10%)] shadow-md hover:shadow-lg transition-all disabled:opacity-60"
      : "grid h-8 w-8 place-items-center rounded-full hover:bg-muted text-muted-foreground";

  return (
    <>
      {/* preload="none" so we don't fetch every audio on page load */}
      <audio ref={p.ref} src={src} preload="none" />
      <button
        type="button"
        onClick={p.toggle}
        disabled={p.loading}
        className={baseCls}
        title={p.error ? "Audio failed to load" : p.playing ? "Pause" : "Play"}
      >
        {p.loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : p.playing ? (
          <Pause className={variant === "primary" ? "h-4 w-4 fill-current" : "h-3.5 w-3.5"} />
        ) : variant === "primary" ? (
          <Play className="h-4 w-4 fill-current" />
        ) : (
          <Volume2 className="h-3.5 w-3.5" />
        )}
        {label}
      </button>
    </>
  );
}
