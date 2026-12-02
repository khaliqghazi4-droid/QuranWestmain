import { JuzDetail } from "@/components/quran/juz-detail";

export const revalidate = 86400;

export default function StudentJuzPage({ params }: { params: { id: string } }) {
  return <JuzDetail basePath="/app/student/quran" juzId={params.id} />;
}
