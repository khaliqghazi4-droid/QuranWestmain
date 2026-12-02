import { getStudentViewer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/dashboard/page-header";
import {
  Trophy,
  BookMarked,
  TrendingUp,
  Target,
  Flame,
  GraduationCap,
  BookOpen,
  Star,
  Crown,
  CalendarCheck,
  Lock,
} from "lucide-react";
import { StatTiles } from "@/components/admin/stat-tiles";
import { Empty, ReportCard } from "@/components/admin/student-report";
import { IconBadge } from "@/components/dashboard/icon-badge";
import { SURAHS, SURAH_COUNT } from "@/lib/surahs";
import { ensureAutoAbsent } from "@/lib/auto-absent";

export const dynamic = "force-dynamic";

const TOTAL_AYAT = SURAHS.reduce((sum, s) => sum + s.verses, 0); // 6236

const fmtDate = (d: Date) =>
  d.toLocaleDateString("en-US", { timeZone: "Asia/Karachi", month: "short", day: "numeric", year: "numeric" });

export default async function StudentProgress() {
  const viewer = await getStudentViewer();
  // Classes unmarked for 24 hours are marked Absent first (src/lib/auto-absent.ts)
  await ensureAutoAbsent();
  if (!viewer) return null;

  // All real: surahs the teacher marked (SurahProgress), lessons completed,
  // attendance the teacher marked (BookingAttendance) and course progress
  const [surahRows, lessonsCompleted, marks, enrollments] = await Promise.all([
    prisma.surahProgress.findMany({
      where: { studentId: viewer.id },
      select: { surah: true, status: true, memorizedAt: true, updatedAt: true },
    }),
    prisma.lessonCompletion.count({ where: { studentId: viewer.id } }),
    prisma.bookingAttendance.findMany({
      where: { studentId: viewer.id },
      orderBy: { date: "desc" },
      select: { status: true },
    }),
    prisma.enrollment.findMany({
      where: { studentId: viewer.id },
      orderBy: { startedAt: "desc" },
      select: { id: true, progress: true, course: { select: { name: true, level: true } } },
    }),
  ]);

  const memorized = surahRows
    .filter((r) => r.status === "MEMORIZED")
    .sort((a, b) => (b.memorizedAt?.getTime() ?? 0) - (a.memorizedAt?.getTime() ?? 0));
  const learning = surahRows.filter((r) => r.status === "LEARNING").sort((a, b) => a.surah - b.surah);
  const journey = [...learning, ...memorized];
  const ayatMemorized = memorized.reduce((sum, r) => sum + (SURAHS[r.surah - 1]?.verses ?? 0), 0);

  const attended = marks.filter((m) => m.status !== "ABSENT").length;
  // Classes attended in a row, counting back from the latest mark
  let streak = 0;
  for (const m of marks) {
    if (m.status === "ABSENT") break;
    streak++;
  }
  const avgProgress = enrollments.length
    ? Math.round(enrollments.reduce((sum, e) => sum + e.progress, 0) / enrollments.length)
    : null;

  const badges = [
    { name: "First Lesson", hint: "Complete your first lesson", icon: GraduationCap, earned: lessonsCompleted >= 1 },
    { name: "Week Warrior", hint: "Attend 4 classes in a row", icon: Flame, earned: streak >= 4 },
    { name: "Hifz Beginner", hint: "Memorize your first surah", icon: BookOpen, earned: memorized.length >= 1 },
    { name: "Consistent Learner", hint: "Attend 10 classes", icon: Star, earned: attended >= 10 },
    {
      name: "Tajweed Pro",
      hint: "Finish a Tajweed course",
      icon: Trophy,
      earned: enrollments.some((e) => /tajweed/i.test(e.course.name) && e.progress >= 100),
    },
    { name: "Surah Master", hint: "Memorize 10 surahs", icon: Crown, earned: memorized.length >= 10 },
  ];
  const earned = badges.filter((b) => b.earned).length;

  return (
    <div className="space-y-5">
      <PageHeader title="My Progress" description="Track your Quran learning journey and achievements" />

      {/* The admin's stat tiles: the first is the hero (navy, gold in dark mode) */}
      <StatTiles
        stats={[
          { icon: Trophy, label: `Surahs memorized of ${SURAH_COUNT}`, value: String(memorized.length) },
          { icon: BookMarked, label: "Lessons completed", value: String(lessonsCompleted) },
          { icon: CalendarCheck, label: streak > 1 ? `Classes attended · ${streak} in a row` : "Classes attended", value: String(attended) },
          { icon: Target, label: "Course progress", value: avgProgress === null ? "—" : `${avgProgress}%` },
        ]}
      />

      <div className="grid gap-[16px] lg:grid-cols-3">
        {/* Hifz journey: what the teacher has marked, learning first, then newest memorized */}
        <ReportCard
          title="Hifz journey"
          count={memorized.length}
          className="lg:col-span-2"
          action={<span className="text-[12px] leading-[16px] text-muted-foreground">Marked by your teacher</span>}
        >
          {journey.length === 0 ? (
            <Empty icon={BookOpen}>No surahs marked yet. Your teacher marks each surah as you learn and memorize it.</Empty>
          ) : (
            <div className="px-[20px] pb-[20px]">
              {/* How far through the Quran */}
              <div className="adm-tile mb-[12px] rounded-xl border-[1px] border-border bg-background/60 p-[14px]">
                <div className="flex flex-wrap items-baseline justify-between gap-x-[12px]">
                  <p className="text-[13px] leading-[19px]">
                    <span className="text-[20px] font-bold leading-[26px] tabular-nums">{memorized.length}</span>
                    <span className="text-muted-foreground"> of {SURAH_COUNT} surahs</span>
                  </p>
                  <p className="text-[12px] leading-[17px] text-muted-foreground tabular-nums">
                    {ayatMemorized.toLocaleString()} of {TOTAL_AYAT.toLocaleString()} ayat
                  </p>
                </div>
                <div className="adm-track mt-[10px] h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                    style={{ width: `${Math.max(ayatMemorized > 0 ? 1 : 0, (ayatMemorized / TOTAL_AYAT) * 100)}%` }}
                  />
                </div>
              </div>

              <ul className="scroller adm-rows max-h-[420px] divide-y divide-border overflow-y-auto rounded-xl border-[1px] border-border">
                {journey.map((r, i) => {
                  const done = r.status === "MEMORIZED";
                  const s = SURAHS[r.surah - 1];
                  return (
                    <li
                      key={r.surah}
                      className="flex items-center gap-[12px] px-[14px] py-[10px] stagger-item"
                      style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
                    >
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-[14px] font-bold leading-[18px] tabular-nums ${
                          done
                            ? "adm-icon bg-gradient-to-br from-primary/15 to-accent/15 text-primary"
                            : "adm-dashed border-[1px] border-dashed border-border text-muted-foreground"
                        }`}
                        title={`Surah ${r.surah}`}
                      >
                        {r.surah}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13.5px] font-semibold leading-[19px]">{s?.name ?? `Surah ${r.surah}`}</p>
                        <p className="truncate text-[12px] leading-[17px] text-muted-foreground">
                          {done && r.memorizedAt ? `Memorized · ${fmtDate(r.memorizedAt)}` : "Learning now"}
                          {s && ` · ${s.verses} ayat`}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-[4px] rounded-full px-[9px] py-[2px] text-[11.5px] font-bold leading-[17px] ${
                          done ? "bg-emerald-500/10 text-emerald-600" : "bg-amber-500/15 text-amber-600"
                        }`}
                      >
                        {done ? <Trophy className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                        {done ? "Memorized" : "In progress"}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </ReportCard>

        <div className="space-y-[16px]">
          {/* Badges, earned from real progress; the rest faded and locked with how to get them */}
          <ReportCard
            title="Badges"
            count={earned}
            action={<span className="text-[12px] leading-[16px] text-muted-foreground">{earned} of {badges.length} earned</span>}
          >
            <div className="grid grid-cols-3 gap-[8px] px-[20px] pb-[20px]">
              {badges.map((b) => (
                <div
                  key={b.name}
                  className={`flex flex-col items-center gap-[6px] rounded-xl border-[1px] px-[6px] py-[12px] text-center ${
                    b.earned ? "adm-tile border-border bg-background/60" : "adm-dashed border-dashed border-border"
                  }`}
                  title={b.earned ? `Earned · ${b.hint}` : `To earn: ${b.hint}`}
                >
                  <span className={`relative ${b.earned ? "" : "opacity-[0.5]"}`}>
                    <IconBadge icon={b.icon} size={36} className="rounded-xl" />
                    {!b.earned && (
                      <span className="absolute -bottom-[4px] -right-[4px] grid h-[16px] w-[16px] place-items-center rounded-full bg-muted text-muted-foreground ring-2 ring-card">
                        <Lock className="h-2.5 w-2.5" />
                      </span>
                    )}
                  </span>
                  <p className={`text-[11px] font-semibold leading-[14px] ${b.earned ? "" : "opacity-[0.6]"}`}>{b.name}</p>
                  <p className="text-[10px] leading-[13px] text-muted-foreground">{b.earned ? "Earned" : b.hint}</p>
                </div>
              ))}
            </div>
          </ReportCard>

          {/* Course progress (Enrollment.progress, set as lessons are completed) */}
          <ReportCard title="Course progress" count={enrollments.length}>
            {enrollments.length === 0 ? (
              <Empty icon={GraduationCap}>Not enrolled in any course yet.</Empty>
            ) : (
              <ul className="space-y-[12px] px-[20px] pb-[20px]">
                {enrollments.map((e) => (
                  <li key={e.id}>
                    <div className="mb-[6px] flex items-center justify-between gap-[8px]">
                      <span className="inline-flex min-w-0 items-center gap-[8px]">
                        <IconBadge icon={BookOpen} size={22} />
                        <span className="min-w-0">
                          <span className="block truncate text-[13px] font-semibold leading-[18px]">{e.course.name}</span>
                          <span className="block text-[11px] leading-[15px] text-muted-foreground">
                            {e.course.level.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase())}
                          </span>
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-bold leading-[18px] tabular-nums">{e.progress}%</span>
                    </div>
                    <div className="adm-track h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-accent"
                        style={{ width: `${e.progress}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </ReportCard>
        </div>
      </div>
    </div>
  );
}
