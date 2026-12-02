import { QuranReader } from "@/components/quran/reader";
import { QuranTabs } from "@/components/quran/quran-tabs";

export const revalidate = 3600;

// ?view=juz&at=5: back from a juz (or ?view=surah&at=2 from a surah), the
// list it was opened from, scrolled to its card
export default function StudentQuranPage({
  searchParams,
}: {
  searchParams: { view?: string; at?: string };
}) {
  return (
    <QuranTabs
      quranReader={
        <QuranReader basePath="/app/student/quran" view={searchParams.view} at={searchParams.at} />
      }
    />
  );
}
