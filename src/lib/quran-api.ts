const BASE = "https://api.quran.com/api/v4";

// English translation shown under each verse: Saheeh International. (131, The
// Clear Quran, stopped coming back from the API, so no translation showed.)
export const TRANSLATION_ID = 20;
export const TRANSLATION_NAME = "Saheeh International";

// A translation's text without its footnote markers (<sup foot_note=…>1</sup>)
// or any other tags
export function plainTranslation(html: string | undefined | null): string {
  if (!html) return "";
  return html
    .replace(/<sup[^>]*>.*?<\/sup>/g, "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export type Surah = {
  id: number;
  name_simple: string;
  name_complex: string;
  name_arabic: string;
  verses_count: number;
  revelation_place: "makkah" | "madinah";
  revelation_order: number;
  bismillah_pre: boolean;
  pages: [number, number];
  translated_name: { language_name: string; name: string };
};

export type Verse = {
  id: number;
  verse_key: string;
  verse_number: number;
  text_uthmani: string;
  // The same text in the King Fahd Complex (QPC) encoding the Uthmanic Hafs
  // font is drawn for; text_uthmani in that font shows stray marks (۟ as a dot)
  text_qpc_hafs?: string;
  text_indopak?: string;
  translations?: { id: number; resource_id: number; text: string }[];
  audio?: { url: string };
  // Word by word (the end-of-verse number has char_type_name "end"), so the
  // reader can light the word being recited; positions match the audio segments
  words?: { position: number; char_type_name: string; text_qpc_hafs?: string }[];
};

export type RandomVerse = {
  verse_key: string;
  text_uthmani: string;
  translations: { text: string }[];
  chapter_id: number;
};

export async function getSurahs(): Promise<Surah[]> {
  try {
    const res = await fetch(`${BASE}/chapters?language=en`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.chapters as Surah[];
  } catch {
    return [];
  }
}

export async function getSurah(id: number): Promise<Surah | null> {
  try {
    const res = await fetch(`${BASE}/chapters/${id}?language=en`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.chapter as Surah;
  } catch {
    return null;
  }
}

export async function getVersesByChapter(
  id: number,
  page = 1,
  perPage = 50
): Promise<{ verses: Verse[]; pagination: { total_pages: number; current_page: number; total_records: number } } | null> {
  try {
    const res = await fetch(
      `${BASE}/verses/by_chapter/${id}?language=en&translations=${TRANSLATION_ID}&fields=text_uthmani,text_qpc_hafs&per_page=${perPage}&page=${page}&audio=7&words=true&word_fields=text_qpc_hafs`,
      { next: { revalidate: 86400 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return { verses: data.verses as Verse[], pagination: data.pagination };
  } catch {
    return null;
  }
}

// Fetch every verse of a chapter (Quran.com caps per_page at 50, so for a
// long surah like Al-Baqarah we need to round-trip multiple pages). The
// pages are loaded in parallel after the first page tells us the total
// count; each request is ISR-cached for 24h so subsequent reads are instant.
export async function getAllVersesByChapter(id: number): Promise<Verse[]> {
  const first = await getVersesByChapter(id, 1, 50);
  if (!first) return [];
  const totalPages = first.pagination.total_pages;
  if (totalPages <= 1) return first.verses;

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      getVersesByChapter(id, i + 2, 50)
    )
  );
  const all = [...first.verses];
  for (const r of rest) {
    if (r) all.push(...r.verses);
  }
  return all;
}

// Every verse of a juz (1-30), in order, the same way: the first page gives
// the count, the rest load in parallel. Juz 30 runs to 12 pages of 50.
export async function getAllVersesByJuz(juz: number): Promise<Verse[]> {
  async function page(n: number) {
    try {
      const res = await fetch(
        `${BASE}/verses/by_juz/${juz}?language=en&translations=${TRANSLATION_ID}&fields=text_uthmani,text_qpc_hafs&per_page=50&page=${n}&audio=7&words=true&word_fields=text_qpc_hafs`,
        { next: { revalidate: 86400 } }
      );
      if (!res.ok) return null;
      const data = await res.json();
      return { verses: data.verses as Verse[], totalPages: Number(data.pagination?.total_pages) || 1 };
    } catch {
      return null;
    }
  }
  const first = await page(1);
  if (!first) return [];
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, first.totalPages - 1) }, (_, i) => page(i + 2))
  );
  const all = [...first.verses];
  for (const r of rest) if (r) all.push(...r.verses);
  return all;
}

// Where each verse sits in a chapter recitation, in milliseconds, and each of
// its words: [word position, from, to]
export type VerseTiming = { verse: number; from: number; to: number; words: [number, number, number][] };

// Full chapter recitation by a reciter (id 7 = Mishary Rashid Alafasy), with
// each verse's start and end in the file (`segments=true`), so the reader can
// follow along: centre and highlight the verse being recited.
export async function getChapterAudio(
  chapterId: number,
  recitationId = 7
): Promise<{ url: string; timings: VerseTiming[] } | null> {
  try {
    const res = await fetch(`${BASE}/chapter_recitations/${recitationId}/${chapterId}?segments=true`, {
      next: { revalidate: 86400 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const url: string | undefined = data.audio_file?.audio_url;
    if (!url) return null;
    const raw: {
      verse_key?: string;
      timestamp_from?: number;
      timestamp_to?: number;
      segments?: number[][];
    }[] = data.audio_file?.timestamps ?? [];
    const timings = raw
      .map((t) => ({
        verse: Number(t.verse_key?.split(":")[1]),
        from: Number(t.timestamp_from),
        to: Number(t.timestamp_to),
        // some entries are stubs like [1]; only full [word, from, to] count
        words: (t.segments ?? []).filter(
          (seg): seg is [number, number, number] => seg.length === 3 && seg.every(Number.isFinite)
        ),
      }))
      .filter((t) => t.verse > 0 && Number.isFinite(t.from) && Number.isFinite(t.to));
    return { url, timings };
  } catch {
    return null;
  }
}

// Quran.com returns verse audio paths like "Alafasy/mp3/001001.mp3"; the
// CDN base needs to be prepended for the browser to play them.
export function verseAudioUrl(rawUrl: string | undefined | null): string | null {
  if (!rawUrl) return null;
  if (rawUrl.startsWith("http")) return rawUrl;
  return `https://verses.quran.com/${rawUrl.replace(/^\/+/, "")}`;
}

export async function getRandomVerse(): Promise<RandomVerse | null> {
  try {
    const res = await fetch(
      `${BASE}/verses/random?language=en&translations=${TRANSLATION_ID}&fields=text_uthmani`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data.verse as RandomVerse;
  } catch {
    return null;
  }
}
