import { JuzDetail } from "@/components/quran/juz-detail";

export const revalidate = 86400;

export default function TeacherJuzPage({ params }: { params: { id: string } }) {
  return <JuzDetail basePath="/app/teacher/quran" juzId={params.id} />;
}
