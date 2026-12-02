"use client";

import * as React from "react";
import Link from "next/link";
import { Play, Pause, Loader2, Volume1, Volume2, VolumeX, X } from "lucide-react";
import type { VerseTiming } from "@/lib/quran-api";
import { ACTIVE_AUDIO } from "./audio-player";
import { useRecitation } from "./recitation-sync";

// The surah recitation player for the whole dashboard. It lives in the
// dashboard shell, not on the surah page, so a recitation keeps playing while
// the reader moves to other pages, with the floating controls along. A surah
// page offers its recitation (the controls show it, ready to play) and
// follows the audio when it is that surah that plays: the verse and word
// being recited are centred and lit (FollowChapterAudio).

export type ChapterTrack = {
  surahId: number;
  name: string;
  // the surah page, to go back to it from another page
  href: string;
  url: string;
  timings: VerseTiming[];
  // each verse's words (index = word position - 1), so the controls can show
  // the word being recited while the reader is on another page
  words: Record<number, string[]>;
  // A juz plays a stretch of a surah's recitation and goes on to the next
  // surah of the juz: where its stretch starts and ends in the file (none:
  // the whole file), the juz (so the juz page owns every surah of it), and the
  // surah after it. `key` tells it apart from the whole surah (same file).
  key?: string;
  group?: string;
  startMs?: number;
  endMs?: number;
  next?: ChapterTrack;
};

// A track's identity: the same file can be the whole surah or part of a juz
export const trackKey = (t: ChapterTrack) => t.key ?? t.url;

// Two tracks are "home" to the same page: the same juz, or the same track
function sameHome(a: ChapterTrack | null | undefined, b: ChapterTrack | null | undefined) {
  if (!a || !b) return false;
  if (a.group || b.group) return a.group === b.group;
  return trackKey(a) === trackKey(b);
}

// The stretch of the file a track plays, in seconds (end null: to the file's end)
function span(t: ChapterTrack) {
  return { start: (t.startMs ?? 0) / 1000, end: t.endMs != null ? t.endMs / 1000 : null };
}

// The chapter recitations start at verse 1, without the Bismillah (only
// Al-Fatihah has it, as its verse 1). So the player recites it first, in the
// same reciter's voice (Alafasy's 1:1), whenever a surah is played from its
// start: every surah but Al-Fatihah and At-Tawbah (which has none).
const BISMILLAH_URL = "https://verses.quran.com/Alafasy/mp3/001001.mp3";
const opensWithBismillah = (t: ChapterTrack) => t.surahId !== 1 && t.surahId !== 9 && !t.startMs;

// A track of the chain that starts at `head`, by key
export function findInChain(head: ChapterTrack | null | undefined, key: string) {
  for (let t = head; t; t = t.next) if (trackKey(t) === key) return t;
  return null;
}

// Where a recitation is at a time: the verse, and the word if one is sounding
// (kept through the short gaps between words by the caller)
function placeAt(t: ChapterTrack, seconds: number) {
  const ms = seconds * 1000;
  const hit = t.timings.find((x) => ms >= x.from && ms < x.to);
  if (!hit) return null;
  const word = hit.words.find(([, from, to]) => ms >= from && ms < to);
  return { verse: hit.verse, word: word ? word[0] : null };
}

type QuranAudio = {
  // the surah loaded into the player (playing or paused), if any
  track: ChapterTrack | null;
  // the surah the page on screen offers, if any
  offer: ChapterTrack | null;
  setOffer: (t: ChapterTrack) => void;
  // clears the offer only if it is still this one (the next page may have set its own)
  clearOffer: (key: string) => void;
  play: (t: ChapterTrack) => void;
  toggle: () => void;
  stop: () => void;
  seek: (seconds: number) => void;
  setMuted: (m: boolean) => void;
  setVolume: (v: number) => void;
  playing: boolean;
  // the Bismillah before the surah is being recited
  intro: boolean;
  loading: boolean;
  error: boolean;
  time: number;
  duration: number;
  muted: boolean;
  volume: number;
};

const QuranAudioContext = React.createContext<QuranAudio | null>(null);

export function useQuranAudio() {
  return React.useContext(QuranAudioContext);
}

const lastVerseEnd = (t: ChapterTrack) =>
  t.endMs != null ? t.endMs / 1000 : t.timings.length ? Math.max(...t.timings.map((x) => x.to)) / 1000 : 0;

export function QuranAudioProvider({
  suspend = false,
  children,
}: {
  // the class room: the recitation pauses there and its controls hide
  suspend?: boolean;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLAudioElement | null>(null);
  const [track, setTrack] = React.useState<ChapterTrack | null>(null);
  const [offer, setOfferState] = React.useState<ChapterTrack | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState(false);
  const [time, setTime] = React.useState(0);
  const [duration, setDuration] = React.useState(0);
  const [muted, setMutedState] = React.useState(false);
  const [volume, setVolumeState] = React.useState(1);
  // For the audio's own events: the track loaded, a start to jump to once the
  // file can seek, and what to do when a juz's stretch of a surah is done
  const trackRef = React.useRef<ChapterTrack | null>(null);
  const pendingSeek = React.useRef<number | null>(null);
  const advanceRef = React.useRef<() => void>(() => {});
  // the file in the <audio> (the Bismillah's or the surah's), and whether it
  // is the Bismillah before the surah
  const srcRef = React.useRef<string | null>(null);
  const introRef = React.useRef(false);
  const beginMainRef = React.useRef<(seekTo?: number) => void>(() => {});
  const [intro, setIntroState] = React.useState(false);
  trackRef.current = track;

  const setIntro = React.useCallback((on: boolean) => {
    introRef.current = on;
    setIntroState(on);
  }, []);

  const load = React.useCallback((url: string) => {
    const a = ref.current;
    if (!a) return;
    a.src = url;
    srcRef.current = url;
  }, []);

  React.useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const onPlay = () => {
      if (ACTIVE_AUDIO.current && ACTIVE_AUDIO.current !== a) ACTIVE_AUDIO.current.pause();
      ACTIVE_AUDIO.current = a;
      setPlaying(true);
    };
    const onPause = () => setPlaying(false);
    const onEnded = () => {
      setPlaying(false);
      // the Bismillah is done: the surah itself
      if (introRef.current) beginMainRef.current();
      else if (trackRef.current?.next) advanceRef.current();
    };
    const onTime = () => {
      // the Bismillah's own clock isn't the surah's
      if (introRef.current) return;
      setTime(a.currentTime);
      // a juz's stretch of the surah is done: on to the juz's next surah
      const t = trackRef.current;
      if (t?.endMs != null && !a.paused && a.currentTime * 1000 >= t.endMs) advanceRef.current();
    };
    const onWait = () => setLoading(true);
    const onReady = () => setLoading(false);
    const onMeta = () => {
      if (introRef.current) return;
      setDuration(Number.isFinite(a.duration) ? a.duration : 0);
      if (pendingSeek.current != null) {
        a.currentTime = pendingSeek.current;
        pendingSeek.current = null;
      }
    };
    const onVolume = () => {
      setMutedState(a.muted);
      setVolumeState(a.volume);
    };
    const onError = () => {
      setLoading(false);
      // no Bismillah to be had: straight on to the surah
      if (introRef.current) beginMainRef.current();
      else if (a.getAttribute("src")) setError(true);
    };
    const events: [string, () => void][] = [
      ["play", onPlay],
      ["pause", onPause],
      ["ended", onEnded],
      ["timeupdate", onTime],
      ["waiting", onWait],
      ["canplay", onReady],
      ["playing", onReady],
      ["loadedmetadata", onMeta],
      ["durationchange", onMeta],
      ["volumechange", onVolume],
      ["error", onError],
    ];
    for (const [e, fn] of events) a.addEventListener(e, fn);
    return () => {
      for (const [e, fn] of events) a.removeEventListener(e, fn);
    };
  }, []);

  // Entering the class room pauses the recitation
  React.useEffect(() => {
    if (suspend) ref.current?.pause();
  }, [suspend]);

  const start = React.useCallback(() => {
    const a = ref.current;
    if (!a) return;
    setError(false);
    const p = a.play();
    if (p?.catch) p.catch(() => setError(true));
  }, []);

  const play = React.useCallback(
    (t: ChapterTrack) => {
      const a = ref.current;
      if (!a) return;
      const cur = trackRef.current;
      const { start: from, end } = span(t);
      const fresh = !cur || trackKey(cur) !== trackKey(t);
      // a surah played to its end starts again from the top, Bismillah too
      const again = !fresh && !introRef.current && a.ended && from === 0;
      if (fresh || again) {
        trackRef.current = t;
        setTrack(t);
        setTime(from);
        if (opensWithBismillah(t)) {
          // the Bismillah first; the surah follows when it ends
          load(BISMILLAH_URL);
          setIntro(true);
          setDuration(0);
          pendingSeek.current = null;
        } else {
          setIntro(false);
          if (srcRef.current !== t.url) {
            load(t.url);
            setDuration(0);
            // jumps there once the file can seek
            pendingSeek.current = from > 0 ? from : null;
          } else {
            // the same file (the whole surah <-> its stretch in a juz)
            a.currentTime = from;
          }
        }
      } else if (!introRef.current && end != null && a.currentTime >= end) {
        // replaying a finished stretch starts it again
        a.currentTime = from;
      }
      start();
    },
    [start, load, setIntro]
  );

  // After the Bismillah: the surah's own recitation (at `seekTo`, if the
  // reader jumped ahead while the Bismillah played)
  beginMainRef.current = (seekTo?: number) => {
    const t = trackRef.current;
    if (!t) return;
    const from = span(t).start;
    setIntro(false);
    load(t.url);
    setDuration(0);
    const to = seekTo ?? from;
    pendingSeek.current = to > 0 ? to : null;
    setTime(to);
    start();
  };

  // The end of a juz's stretch of a surah: the next surah of the juz, or stop
  advanceRef.current = () => {
    const t = trackRef.current;
    if (t?.next) play(t.next);
    else ref.current?.pause();
  };

  const toggle = React.useCallback(() => {
    const a = ref.current;
    if (!a || !track) return;
    if (a.paused) play(track);
    else a.pause();
  }, [track, play]);

  const stop = React.useCallback(() => {
    const a = ref.current;
    if (a) {
      a.pause();
      a.removeAttribute("src");
      a.load();
    }
    trackRef.current = null;
    pendingSeek.current = null;
    srcRef.current = null;
    setIntro(false);
    setTrack(null);
    setTime(0);
    setDuration(0);
    setError(false);
  }, [setIntro]);

  const seek = React.useCallback((seconds: number) => {
    const a = ref.current;
    if (!a) return;
    // jumping ahead during the Bismillah goes into the surah
    if (introRef.current) {
      beginMainRef.current(Math.max(0, seconds));
      return;
    }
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

  const setOffer = React.useCallback((t: ChapterTrack) => setOfferState(t), []);
  const clearOffer = React.useCallback(
    (key: string) => setOfferState((cur) => (cur && trackKey(cur) === key ? null : cur)),
    []
  );

  const value = React.useMemo<QuranAudio>(
    () => ({
      track,
      offer,
      setOffer,
      clearOffer,
      play,
      toggle,
      stop,
      seek,
      setMuted,
      setVolume,
      playing,
      intro,
      loading,
      error,
      time,
      duration: duration || (track ? lastVerseEnd(track) : 0),
      muted,
      volume,
    }),
    [track, offer, setOffer, clearOffer, play, toggle, stop, seek, setMuted, setVolume, playing, intro, loading, error, time, duration, muted, volume]
  );

  return (
    <QuranAudioContext.Provider value={value}>
      <audio ref={ref} preload="none" />
      {children}
    </QuranAudioContext.Provider>
  );
}

// ---- On a surah page ------------------------------------------------------

// Offers the page's surah to the player while the page is open
export function OfferChapterAudio({ track }: { track: ChapterTrack }) {
  const audio = useQuranAudio();
  const setOffer = audio?.setOffer;
  const clearOffer = audio?.clearOffer;
  React.useEffect(() => {
    if (!setOffer || !clearOffer) return;
    setOffer(track);
    return () => clearOffer(trackKey(track));
    // the track is the same object for the page's life
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setOffer, clearOffer, trackKey(track)]);
  return null;
}

// Lights the verse and word being recited, when the player plays this surah.
// Opening the page mid-recitation picks up the place at once.
export function FollowChapterAudio({ surahId }: { surahId: number }) {
  const audio = useQuranAudio();
  const recitation = useRecitation();
  const last = React.useRef<number | null>(null);
  const mine = audio?.track?.surahId === surahId ? audio.track : null;
  const time = audio?.time ?? 0;
  const playing = audio?.playing ?? false;
  const intro = audio?.intro ?? false;

  React.useEffect(() => {
    if (!recitation) return;
    if (!mine) {
      if (last.current !== null) {
        last.current = null;
        recitation.setActive(null);
      }
      return;
    }
    // the Bismillah before the surah: its card (verse 0) is lit
    if (intro) {
      if (last.current !== 0) {
        last.current = 0;
        recitation.setActive(0);
      }
      return;
    }
    const ms = time * 1000;
    const place = placeAt(mine, time);
    if (!place) {
      // finished: nothing lit
      if (!playing && last.current !== null && ms >= (mine.timings.at(-1)?.to ?? Infinity) - 50) {
        last.current = null;
        recitation.setActive(null);
      }
      return;
    }
    if (place.verse !== last.current) {
      last.current = place.verse;
      recitation.setActive(place.verse);
    }
    // the word: kept lit through the short gaps between words
    if (place.word) recitation.words.set(place.verse, place.word);
  }, [mine, time, playing, intro, recitation]);

  return null;
}

// The surah header's Play / Pause: plays this page's surah (the one the page
// offers, so the surah's words aren't sent to the browser twice)
export function ChapterPlayButton({ url }: { url: string }) {
  const audio = useQuranAudio();
  if (!audio) return null;
  // by key: the same file playing as part of a juz is not this surah's track
  const isMine = !!audio.track && trackKey(audio.track) === url;
  const track = isMine ? audio.track : audio.offer && trackKey(audio.offer) === url ? audio.offer : null;
  const playing = isMine && audio.playing;
  const loading = isMine && audio.loading;
  return (
    <button
      type="button"
      onClick={() => (isMine ? audio.toggle() : track && audio.play(track))}
      disabled={loading || !track}
      title={isMine && audio.error ? "Audio failed to load" : undefined}
      className="inline-flex items-center gap-2 rounded-full bg-[hsl(var(--gold))] px-5 py-2 text-sm font-bold text-[hsl(220_32%_10%)] shadow-md transition-all hover:shadow-lg disabled:opacity-60"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : playing ? (
        <Pause className="h-4 w-4 fill-current" />
      ) : (
        <Play className="h-4 w-4 fill-current" />
      )}
      {playing ? "Pause Audio" : "Play Audio"}
    </button>
  );
}

// A juz page's Play / Pause. Without `from`: the whole juz, picking up at the
// surah it is at. With `from` (a track's key): from that surah of the juz on.
export function JuzPlayButton({
  group,
  from,
  small = false,
}: {
  group: string;
  from?: string;
  small?: boolean;
}) {
  const audio = useQuranAudio();
  if (!audio) return null;
  const head = audio.offer?.group === group ? audio.offer : null;
  const loaded = audio.track?.group === group ? audio.track : null;
  const isMine = from ? !!loaded && trackKey(loaded) === from : !!loaded;
  const target = from ? findInChain(head, from) : head;
  const playing = isMine && audio.playing;
  const loading = isMine && audio.loading;
  const onClick = () => {
    if (isMine) audio.toggle();
    else if (target) audio.play(target);
  };
  const icon = loading ? (
    <Loader2 className="h-4 w-4 animate-spin" />
  ) : playing ? (
    <Pause className="h-4 w-4 fill-current" />
  ) : (
    <Play className={`h-4 w-4 fill-current ${small ? "ml-[2px]" : ""}`} />
  );

  if (small) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={loading || (!isMine && !target)}
        aria-label={playing ? "Pause" : "Play from this surah"}
        title={playing ? "Pause" : "Play from this surah"}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-md transition-transform hover:scale-105 disabled:opacity-50"
      >
        {icon}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading || (!isMine && !target)}
      title={isMine && audio.error ? "Audio failed to load" : undefined}
      className="inline-flex items-center gap-2 rounded-full bg-[hsl(var(--gold))] px-5 py-2 text-sm font-bold text-[hsl(220_32%_10%)] shadow-md transition-all hover:shadow-lg disabled:opacity-60"
    >
      {icon}
      {playing ? "Pause Audio" : "Play Audio"}
    </button>
  );
}

// ---- The floating controls -------------------------------------------------

// The player is all gold, the same in both themes (inline, so no theme rule
// turns it navy): a metallic gradient, dark ink for the icons and time, and
// the Play button the other way round (ink circle, gold icon)
const GOLD = "linear-gradient(135deg, #f4dc98 0%, #d9ad55 45%, #a87a2e 100%)";
const GOLD_INK = "#19140b";
const GOLD_ICON = "#f1d48a";

function clock(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

// Held at the foot of the screen on every dashboard page, centred over the
// content, not the sidebar. It shows the surah that is playing, or else the one the page on
// screen offers. Away from that surah's page, a small tag above it names the
// surah (a link back) with a close button that stops the recitation.
// Volume on the left (hover slides out its control), Play/Pause in the
// middle, the time on the right, and a progress line along the top.
// The surah the controls show: the one playing, or else the one the page on
// screen offers, or the paused one
function shownTrack(a: QuranAudio | null) {
  if (!a) return null;
  // a paused juz on its own page stays where it was, not back at its start
  if (a.track && (a.playing || !a.offer || (a.track.group && a.track.group === a.offer.group))) return a.track;
  return a.offer ?? a.track;
}

// Room at the end of the scrolling page while the controls show, so its last
// lines can scroll up clear of them
export function QuranAudioSpacer() {
  const a = useQuranAudio();
  const shown = shownTrack(a);
  if (!a || !shown) return null;
  const away = !!a.track && trackKey(a.track) === trackKey(shown) && !sameHome(a.offer, shown);
  return <div aria-hidden="true" className={away ? "h-[124px]" : "h-[84px]"} />;
}

export function QuranAudioBar() {
  const a = useQuranAudio();
  // the last word heard, kept through the short gaps between words
  const lastWord = React.useRef<{ verse: number; word: number } | null>(null);
  const shown = shownTrack(a);
  if (!a || !shown) return null;

  const isLoaded = !!a.track && trackKey(a.track) === trackKey(shown);
  // A juz's stretch of a surah: the time and length within that stretch
  const { start: from, end } = span(shown);
  const rawTime = isLoaded ? a.time : from;
  const fileEnd = isLoaded ? a.duration : lastVerseEnd(shown);
  const duration = Math.max(0, (end ?? fileEnd) - from);
  const time = Math.min(duration, Math.max(0, rawTime - from));
  const progress = duration ? Math.min(1, time / duration) : 0;
  const playing = isLoaded && a.playing;
  const loading = isLoaded && a.loading;
  const away = isLoaded && !sameHome(a.offer, shown);
  const vol = a.muted ? 0 : a.volume;
  // Away from the surah: the word being recited, with two either side
  const place = away && !(isLoaded && a.intro) ? placeAt(shown, rawTime) : null;
  if (place?.word) lastWord.current = { verse: place.verse, word: place.word };
  else if (place && lastWord.current?.verse !== place.verse) lastWord.current = null;
  const at = place ? (lastWord.current ?? { verse: place.verse, word: null }) : null;
  const verseWords = at ? (shown.words[at.verse] ?? []) : [];
  const strip =
    at?.word != null
      ? verseWords
          .map((text, i) => ({ text, pos: i + 1 }))
          .filter((w) => Math.abs(w.pos - at.word!) <= 2)
      : [];

  return (
    // Pinned to the foot of the content column (the shell's, beside the
    // sidebar), whatever the page's length; QuranAudioSpacer keeps room for it
    <div className="pointer-events-none absolute inset-x-0 bottom-[16px] z-20 flex flex-col items-center px-[16px]">
      {away && (
        <div
          className="pointer-events-auto mb-[6px] inline-flex max-w-full items-center gap-[4px] rounded-full border-[1px] border-[#f6e3ad] py-[3px] pl-[12px] pr-[3px] text-[12px] font-semibold leading-[18px] shadow-md"
          style={{ backgroundImage: GOLD, color: GOLD_INK }}
        >
          <Link href={shown.href} className="shrink-0 truncate hover:underline" title={shown.group ? "Back to the juz" : "Back to the surah"}>
            {at ? `${shown.name} · ${shown.surahId}:${at.verse}` : `${playing ? "Now playing" : "Paused"}: ${shown.name}`}
          </Link>
          {strip.length > 0 && (
            <span
              dir="rtl"
              className="quran-text ml-[6px] flex min-w-0 items-center gap-[6px] overflow-hidden text-[20px] leading-[30px]"
              aria-live="off"
            >
              {strip.map((w) => (
                <span
                  key={`${at!.verse}-${w.pos}`}
                  className="shrink-0 rounded-md px-[5px] transition-colors duration-150"
                  style={w.pos === at!.word ? { backgroundColor: GOLD_INK, color: GOLD_ICON } : { color: "rgb(25 20 11 / 0.6)" }}
                >
                  {w.text}
                </span>
              ))}
            </span>
          )}
          <button
            type="button"
            onClick={a.stop}
            aria-label="Stop and close the player"
            title="Stop and close"
            className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full transition-colors hover:bg-black/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Solid (not glass): verses scroll under it and must not show through */}
      <div
        className="pointer-events-auto relative w-full max-w-[380px] rounded-full border-[1px] border-[#f6e3ad] shadow-[0_18px_40px_-12px_rgb(120_84_24/0.6)]"
        style={{ backgroundImage: GOLD, color: GOLD_INK }}
      >
        {/* progress along the top, kept clear of the round ends; click or
            drag (the range input over it) to jump */}
        <div className="absolute inset-x-[30px] top-[5px] h-[3px] overflow-hidden rounded-full" style={{ backgroundColor: "rgb(25 20 11 / 0.18)" }}>
          <div className="h-full rounded-full" style={{ width: `${progress * 100}%`, backgroundColor: GOLD_INK }} />
        </div>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(time, duration || 0)}
          onChange={(e) => a.seek(from + Number(e.target.value))}
          disabled={!isLoaded || !a.duration}
          aria-label="Seek"
          className="absolute inset-x-[30px] top-0 h-[14px] cursor-pointer opacity-0 disabled:cursor-default"
        />

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-[12px] px-[14px] pb-[8px] pt-[12px]">
          {/* Volume: the button mutes; hovering it (or tabbing to it) slides
              the volume control out beside it. [opacity:…], not opacity-0:
              Bootstrap's .opacity-0 is !important */}
          <div className="group/vol flex min-w-0 items-center justify-start">
            <button
              type="button"
              onClick={() => a.setMuted(!a.muted)}
              aria-label={a.muted ? "Unmute" : "Mute"}
              title={a.muted ? "Unmute" : "Mute"}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition-colors hover:bg-black/10"
              style={{ color: GOLD_INK }}
            >
              {vol === 0 ? (
                <VolumeX className="h-[18px] w-[18px]" />
              ) : vol < 0.5 ? (
                <Volume1 className="h-[18px] w-[18px]" />
              ) : (
                <Volume2 className="h-[18px] w-[18px]" />
              )}
            </button>
            <div className="w-0 overflow-hidden [opacity:0] transition-[width,opacity] duration-200 group-hover/vol:w-[84px] group-hover/vol:[opacity:1] group-focus-within/vol:w-[84px] group-focus-within/vol:[opacity:1]">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={vol}
                onChange={(e) => a.setVolume(Number(e.target.value))}
                aria-label="Volume"
                className="vol-range ml-[4px] block h-[18px] w-[76px] cursor-pointer appearance-none bg-transparent"
                style={{ "--vol": `${vol * 100}%` } as React.CSSProperties}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isLoaded ? a.toggle() : a.play(shown))}
            disabled={loading}
            aria-label={playing ? "Pause" : "Play"}
            title={isLoaded && a.error ? "Audio failed to load" : playing ? "Pause" : "Play"}
            className="grid h-12 w-12 place-items-center rounded-full shadow-[0_8px_18px_-6px_rgb(25_20_11/0.6)] transition-transform hover:scale-105 disabled:opacity-70"
            style={{ backgroundColor: GOLD_INK, color: GOLD_ICON }}
          >
            {loading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : playing ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="ml-[2px] h-5 w-5 fill-current" />
            )}
          </button>

          <div className="flex justify-end">
            <span className="whitespace-nowrap text-[12.5px] font-semibold tabular-nums leading-[18px]" style={{ color: "rgb(25 20 11 / 0.7)" }}>
              <span style={{ color: GOLD_INK }}>{clock(time)}</span> / {clock(duration)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
