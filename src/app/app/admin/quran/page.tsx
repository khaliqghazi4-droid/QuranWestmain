import { QuranReader } from "@/components/quran/reader";
import { QuranTabs } from "@/components/quran/quran-tabs";

export const revalidate = 3600;

// The same Quran Reader the student and teacher have. ?view=juz&at=5: back
// from a juz (or ?view=surah&at=2 from a surah), the list it was opened
// from, scrolled to its card
export default function AdminQuranPage({
  searchParams,
}: {
  searchParams: { view?: string; at?: string };
}) {
  return (
    // adm-night: the black-and-gold dark mode (globals.css)
    <div className="adm-night">
      <QuranTabs
        quranReader={
          <QuranReader basePath="/app/admin/quran" view={searchParams.view} at={searchParams.at} />
        }
      />
    </div>
  );
}
