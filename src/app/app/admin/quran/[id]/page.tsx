import { SurahDetail } from "@/components/quran/surah-detail";

export const revalidate = 86400;

export default function AdminSurahPage({ params }: { params: { id: string } }) {
  return (
    // adm-night: the black-and-gold dark mode (globals.css)
    <div className="adm-night">
      <SurahDetail basePath="/app/admin/quran" surahId={params.id} />
    </div>
  );
}
