import { JuzDetail } from "@/components/quran/juz-detail";

export const revalidate = 86400;

export default function AdminJuzPage({ params }: { params: { id: string } }) {
  return (
    // adm-night: the black-and-gold dark mode (globals.css)
    <div className="adm-night">
      <JuzDetail basePath="/app/admin/quran" juzId={params.id} />
    </div>
  );
}
