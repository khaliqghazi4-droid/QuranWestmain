import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import {
  getSurahs,
  getAllVersesByJuz,
  getChapterAudio,
  verseAudioUrl,
  plainTranslation,
  TRANSLATION_NAME,
  type Verse,
} from "@/lib/quran-api";
import { JUZ, juzSurahs, juzVerseCount } from "@/lib/juz";
import { SURAHS } from "@/lib/surahs";
import { AudioPlayer } from "@/components/quran/audio-player";
import { RecitationProvider, VerseCard, VerseText } from "@/components/quran/recitation-sync";
import {
  FollowChapterAudio,
  JuzPlayButton,
  OfferChapterAudio,
  type ChapterTrack,
} from "@/components/quran/quran-audio";

// One juz (para) read straight through, verse by verse, the way the Surah
// Reader reads a surah: its verses grouped under the surahs they belong to.
export async function JuzDetail({ basePath, juzId }: { basePath: string; juzId: string }) {
  const id = parseInt(juzId, 10);
  if (isNaN(id) || id < 1 || id > 30) notFound();
  const juz = JUZ[id - 1];

  const ranges = juzSurahs(juz);
  // The juz, its verses, and the recitation of each surah it takes in
  const [surahs, verses, audios] = await Promise.all([
    getSurahs(),
    getAllVersesByJuz(id),
    Promise.all(ranges.map((r) => getChapterAudio(r.surah))),
  ]);

  // The verses under each surah, in order
  const groups: { surah: number; verses: Verse[] }[] = [];
  for (const v of verses) {
    const surah = Number(v.verse_key.split(":")[0]);
    const last = groups[groups.length - 1];
    if (last && last.surah === surah) last.verses.push(v);
    else groups.push({ surah, verses: [v] });
  }

  // The juz's recitation, the same player as a surah's: each surah's stretch
  // of its recitation (from the juz's first verse of it to its last), one
  // after another, built back to front so each knows the one after it
  const group = `juz-${id}`;
  const keyFor = (surah: number) => `${group}:${surah}`;
  let head: ChapterTrack | undefined;
  for (let i = ranges.length - 1; i >= 0; i--) {
    const r = ranges[i];
    const audio = audios[i];
    if (!audio) continue;
    const whole = SURAHS[r.surah - 1].verses;
    const startMs = r.from === 1 ? undefined : audio.timings.find((t) => t.verse === r.from)?.from;
    const endMs = r.to === whole ? undefined : audio.timings.find((t) => t.verse === r.to)?.to;
    // a stretch whose verse times didn't come can't be cut out: left out
    if ((r.from !== 1 && startMs == null) || (r.to !== whole && endMs == null)) continue;
    const words: Record<number, string[]> = {};
    for (const v of groups.find((g) => g.surah === r.surah)?.verses ?? []) {
      const list: string[] = [];
      for (const w of v.words ?? []) {
        if (w.char_type_name === "word" && w.text_qpc_hafs) list[w.position - 1] = w.text_qpc_hafs;
      }
      words[v.verse_number] = list;
    }
    head = {
      surahId: r.surah,
      name: surahs.find((s) => s.id === r.surah)?.name_simple ?? SURAHS[r.surah - 1].name,
      href: `${basePath}/juz/${id}`,
      url: audio.url,
      // only this stretch's verses, so nothing outside the juz is followed
      timings: audio.timings.filter((t) => t.verse >= r.from && t.verse <= r.to),
      words,
      key: keyFor(r.surah),
      group,
      startMs,
      endMs,
      next: head,
    };
  }
  const playable = new Set<number>();
  for (let t = head; t; t = t.next) playable.add(t.surahId);

  const first = SURAHS[juz.start[0] - 1].name;
  const lastName = SURAHS[juz.end[0] - 1].name;
  const prevId = id > 1 ? id - 1 : null;
  const nextId = id < 30 ? id + 1 : null;
  let index = 0;

  return (
    <div className="space-y-6">
      {head && <OfferChapterAudio track={head} />}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <Link
          href={`${basePath}?view=juz&at=${id}`}
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to all Juz
        </Link>
        <JuzPager basePath={basePath} prevId={prevId} nextId={nextId} />
      </div>

      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-accent to-primary p-8 text-primary-foreground shadow-xl shadow-primary/20">
        <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[hsl(var(--gold)/0.3)] blur-3xl" />
        <div
          className="absolute inset-0 opacity-10"
          aria-hidden="true"
          style={{
            backgroundImage: "radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
        <div className="relative">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 backdrop-blur-md border border-primary-foreground/20 px-3 py-1 text-[11px] font-semibold">
                Juz {juz.id} of 30 · {juzVerseCount(juz)} verses · English: {TRANSLATION_NAME}
              </div>
              <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight">{juz.name}</h1>
              <p className="text-base text-primary-foreground/80 mt-1">
                {first} {juz.start[1]} – {lastName} {juz.end[1]}
              </p>
            </div>
            <p
              dir="rtl"
              className="text-5xl sm:text-6xl text-[hsl(var(--gold))]"
              style={{ fontFamily: "'Amiri', serif" }}
            >
              {juz.arabic}
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            {head ? (
              <JuzPlayButton group={group} />
            ) : (
              <span className="inline-flex items-center gap-2 rounded-full bg-primary-foreground/10 px-5 py-2 text-sm font-semibold text-primary-foreground/70">
                Audio unavailable
              </span>
            )}
          </div>

          {/* The surahs in this juz: a tap jumps to where each begins */}
          <div className="mt-4 flex flex-wrap gap-2">
            {ranges.map((r) => (
              <a
                key={r.surah}
                href={`#surah-${r.surah}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 backdrop-blur-md border border-primary-foreground/20 px-3 py-1.5 text-[12px] font-semibold hover:bg-primary-foreground/25 transition-all"
              >
                <BookOpen className="h-3.5 w-3.5" />
                {SURAHS[r.surah - 1].name}
                <span className="font-normal text-primary-foreground/75">
                  {r.from === 1 && r.to === SURAHS[r.surah - 1].verses ? "" : ` ${r.from}–${r.to}`}
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>

      {groups.length === 0 && (
        <div className="rounded-2xl border border-border bg-card p-12 text-center text-sm text-muted-foreground">
          Unable to load this juz. Please check your internet connection.
        </div>
      )}

      {groups.map((g) => {
        const meta = surahs.find((s) => s.id === g.surah);
        const startsHere = g.verses[0]?.verse_number === 1;
        return (
          // Its own follow-along per surah: verse numbers repeat across surahs
          <RecitationProvider key={g.surah}>
            {/* lights the verse and word being recited while this surah plays */}
            <FollowChapterAudio surahId={g.surah} />
            <section id={`surah-${g.surah}`} className="space-y-4 scroll-mt-24">
              <div className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card px-6 py-4">
                {playable.has(g.surah) && <JuzPlayButton group={group} from={keyFor(g.surah)} small />}
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Surah {g.surah}
                    {!startsHere || g.verses[g.verses.length - 1]?.verse_number !== SURAHS[g.surah - 1].verses
                      ? ` · verses ${g.verses[0]?.verse_number}–${g.verses[g.verses.length - 1]?.verse_number}`
                      : ` · ${SURAHS[g.surah - 1].verses} verses`}
                  </p>
                  <Link
                    href={`${basePath}/${g.surah}`}
                    className="mt-0.5 inline-flex items-center gap-1.5 text-lg font-bold hover:text-primary transition-colors"
                  >
                    {meta?.name_simple ?? SURAHS[g.surah - 1].name}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
                {meta && (
                  <p dir="rtl" className="text-3xl text-primary shrink-0" style={{ fontFamily: "'Amiri', serif" }}>
                    {meta.name_arabic}
                  </p>
                )}
              </div>

              {startsHere && g.surah !== 1 && g.surah !== 9 && (
                <VerseCard verse={0} className="rounded-2xl border border-border bg-card p-6 text-center">
                  <p dir="rtl" className="quran-text text-[32px] leading-[2] text-primary">
                    بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ
                  </p>
                  <p className="quran-translation mt-2 text-[15px] leading-[24px] text-muted-foreground">
                    In the name of Allah, the Most Gracious, the Most Merciful
                  </p>
                </VerseCard>
              )}

              {g.verses.map((v) => {
                const i = index++;
                const vAudio = verseAudioUrl(v.audio?.url);
                return (
                  <VerseCard
                    key={v.id}
                    verse={v.verse_number}
                    className="group rounded-2xl border border-border bg-card p-6 hover:border-primary/40 hover:shadow-md stagger-item"
                    style={{ animationDelay: `${Math.min(i * 15, 600)}ms` }}
                  >
                    <div className="flex items-start justify-between gap-4 mb-4">
                      <div className="grid h-10 min-w-[2.5rem] px-2 place-items-center rounded-full bg-gradient-to-br from-primary to-accent text-primary-foreground font-bold text-[11px] shadow-md shrink-0">
                        {v.verse_key}
                      </div>
                      <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-opacity">
                        {vAudio ? <AudioPlayer src={vAudio} variant="ghost" verse={v.verse_number} /> : null}
                      </div>
                    </div>

                    <VerseText
                      verse={v.verse_number}
                      text={(v.text_qpc_hafs ?? v.text_uthmani).replace(/\s*[٠-٩]+\s*$/, "")}
                      words={v.words
                        ?.filter((w) => w.char_type_name === "word" && w.text_qpc_hafs)
                        .map((w) => ({ position: w.position, text: w.text_qpc_hafs! }))}
                      end={v.words?.find((w) => w.char_type_name === "end")?.text_qpc_hafs}
                      className="text-[27px] leading-[2.15] text-foreground sm:text-[33px]"
                    />

                    {plainTranslation(v.translations?.[0]?.text) && (
                      <p className="quran-translation mt-[14px] text-[16px] leading-[27px] text-foreground sm:text-[18px] sm:leading-[30px]">
                        {plainTranslation(v.translations?.[0]?.text)}
                      </p>
                    )}
                  </VerseCard>
                );
              })}
            </section>
          </RecitationProvider>
        );
      })}

      <div className="rounded-2xl border border-border bg-card p-4 flex items-center justify-between gap-2 flex-wrap">
        <p className="text-[12px] text-muted-foreground">
          End of Juz {juz.id} · {verses.length} of {juzVerseCount(juz)} verses
        </p>
        <JuzPager basePath={basePath} prevId={prevId} nextId={nextId} />
      </div>
    </div>
  );
}

function JuzPager({
  basePath,
  prevId,
  nextId,
}: {
  basePath: string;
  prevId: number | null;
  nextId: number | null;
}) {
  return (
    <div className="inline-flex items-center gap-2">
      {prevId ? (
        <Link
          href={`${basePath}/juz/${prevId}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-[12px] font-semibold hover:border-primary/40 hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Previous Juz
        </Link>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card/50 px-3 py-1.5 text-[12px] font-semibold text-muted-foreground/50">
          <ArrowLeft className="h-3.5 w-3.5" /> Previous
        </span>
      )}
      {nextId ? (
        <Link
          href={`${basePath}/juz/${nextId}`}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-primary to-accent px-3 py-1.5 text-[12px] font-bold text-primary-foreground shadow-md hover:shadow-lg transition-all"
        >
          Next Juz <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      ) : (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-[12px] font-semibold text-muted-foreground/50">
          Next <ArrowRight className="h-3.5 w-3.5" />
        </span>
      )}
    </div>
  );
}
