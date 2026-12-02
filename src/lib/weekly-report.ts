import { prisma } from "@/lib/prisma";
import { SURAHS } from "@/lib/surahs";
import { addDaysYmd, weekRangeLabel } from "@/lib/report-week";

// One student's weekly report (Monday to Sunday, PKT), built from what
// their teachers recorded that week: attendance on each booked class, the
// class records (lesson, homework, points to revise, comment), hifz, lessons
// completed and targets. Nobody writes the report itself. Plain JSON, so the
// report pop-up can fetch it and the parent email can use it later.
//
// A class marked Absent shows as absent, without its class record: a parent
// shouldn't read about a lesson their child missed.

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// "Attendance this term": roughly the last four months
const TERM_DAYS = 120;

export type AttendanceMark = "PRESENT" | "LATE" | "ABSENT";
export type TargetState = "PENDING" | "COMPLETED" | "NOT_COMPLETED";

export type ClassRecordData = {
  lessonCovered: string | null;
  homeworkStatus: "DONE" | "NOT_DONE" | null;
  homeworkSet: string | null;
  revision: string | null;
  comment: string | null;
};

export type WeeklyReportData = {
  student: { id: string; name: string; email: string; image: string | null };
  week: { start: string; end: string; label: string };
  courses: Array<{ id: string; name: string; teacherName: string | null; progress: number }>;
  // every marked or recorded class of the week, in time order
  classes: Array<{
    key: string;
    date: string; // the PKT day at 00:00 UTC
    startTime: string; // "HH:MM" PKT
    courseName: string;
    teacherName: string;
    status: AttendanceMark | null; // null: a record but no attendance mark
    record: ClassRecordData | null;
  }>;
  attendance: {
    present: number;
    late: number;
    absent: number;
    marked: number;
    pct: number | null; // Late counts as attended
    termPct: number | null;
    termMarked: number;
  };
  homework: { done: number; notDone: number; pct: number | null };
  hifz: {
    memorized: Array<{ surah: number; name: string }>;
    started: Array<{ surah: number; name: string }>;
    totalMemorized: number;
  };
  lessons: Array<{ id: string; title: string; courseName: string; completedAt: string }>;
  targets: Array<{
    id: string;
    title: string;
    detail: string | null;
    dueDate: string | null;
    status: TargetState; // as it stood at the end of the week
    isNew: boolean; // set this week
    setByName: string | null;
  }>;
  targetsDone: { done: number; total: number };
};

const percent = (part: number, whole: number) => Math.round((part / whole) * 100);
const surahName = (n: number) => SURAHS[n - 1]?.name ?? `Surah ${n}`;
const clean = (s: string | null) => (s?.trim() ? s.trim() : null);

// `monday` is "YYYY-MM-DD"; null when the id isn't a student
export async function loadWeeklyReport(studentId: string, monday: string): Promise<WeeklyReportData | null> {
  // Attendance and class records store the PKT day at 00:00 UTC; timestamps
  // (hifz, lessons, targets) are real instants, so their week starts at
  // Monday 00:00 PKT, five hours earlier
  const dayFrom = new Date(`${monday}T00:00:00.000Z`);
  const dayTo = new Date(dayFrom.getTime() + 7 * DAY_MS);
  const from = new Date(dayFrom.getTime() - PKT_OFFSET_MS);
  const to = new Date(dayTo.getTime() - PKT_OFFSET_MS);
  const termFrom = new Date(dayTo.getTime() - TERM_DAYS * DAY_MS);

  const slotInfo = {
    select: {
      startTime: true,
      teacher: { select: { name: true } },
      enrollment: { select: { course: { select: { name: true } } } },
    },
  } as const;

  const [student, marks, records, termMarks, hifzRows, completions, targets] = await Promise.all([
    prisma.user.findUnique({
      where: { id: studentId },
      select: {
        id: true,
        role: true,
        name: true,
        email: true,
        image: true,
        studentEnrollments: {
          select: {
            progress: true,
            course: { select: { id: true, name: true } },
            teacher: { select: { name: true } },
          },
          orderBy: { startedAt: "asc" },
        },
      },
    }),
    prisma.bookingAttendance.findMany({
      where: { studentId, date: { gte: dayFrom, lt: dayTo } },
      select: { bookingSlotId: true, date: true, status: true, bookingSlot: slotInfo },
    }),
    prisma.classRecord.findMany({
      where: { studentId, date: { gte: dayFrom, lt: dayTo } },
      select: {
        bookingSlotId: true,
        date: true,
        lessonCovered: true,
        homeworkStatus: true,
        homeworkSet: true,
        revision: true,
        comment: true,
        bookingSlot: slotInfo,
      },
    }),
    prisma.bookingAttendance.groupBy({
      by: ["status"],
      where: { studentId, date: { gte: termFrom, lt: dayTo } },
      _count: { id: true },
    }),
    prisma.surahProgress.findMany({
      where: { studentId },
      select: { surah: true, status: true, memorizedAt: true, createdAt: true },
      orderBy: { surah: "asc" },
    }),
    prisma.lessonCompletion.findMany({
      where: { studentId, completedAt: { gte: from, lt: to } },
      select: {
        id: true,
        completedAt: true,
        lesson: { select: { title: true, course: { select: { name: true } } } },
      },
      orderBy: { completedAt: "asc" },
    }),
    // Set before the week ended, and still open then or closed during it
    prisma.studentTarget.findMany({
      where: { studentId, createdAt: { lt: to }, OR: [{ closedAt: null }, { closedAt: { gte: from } }] },
      select: {
        id: true,
        title: true,
        detail: true,
        dueDate: true,
        status: true,
        closedAt: true,
        createdAt: true,
        setBy: { select: { name: true } },
      },
      orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
    }),
  ]);
  if (!student || student.role !== "STUDENT") return null;

  // Attendance marks and class records, joined on (booking, day)
  type Slot = (typeof marks)[number]["bookingSlot"];
  const byKey = new Map<
    string,
    { date: Date; slot: Slot; status: AttendanceMark | null; record: ClassRecordData | null }
  >();
  for (const m of marks) {
    byKey.set(`${m.bookingSlotId}|${m.date.toISOString()}`, {
      date: m.date,
      slot: m.bookingSlot,
      status: m.status,
      record: null,
    });
  }
  for (const r of records) {
    const key = `${r.bookingSlotId}|${r.date.toISOString()}`;
    const record: ClassRecordData = {
      lessonCovered: clean(r.lessonCovered),
      homeworkStatus: r.homeworkStatus,
      homeworkSet: clean(r.homeworkSet),
      revision: clean(r.revision),
      comment: clean(r.comment),
    };
    const row = byKey.get(key);
    if (row) row.record = record;
    else byKey.set(key, { date: r.date, slot: r.bookingSlot, status: null, record });
  }
  const classes = Array.from(byKey.entries())
    .map(([key, c]) => ({
      key,
      date: c.date.toISOString(),
      startTime: c.slot.startTime,
      courseName: c.slot.enrollment.course.name.trim(),
      teacherName: c.slot.teacher.name,
      status: c.status,
      record: c.status === "ABSENT" ? null : c.record,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  const count = (s: AttendanceMark) => marks.filter((m) => m.status === s).length;
  const present = count("PRESENT");
  const late = count("LATE");
  const absent = count("ABSENT");
  const marked = present + late + absent;
  const termCount = (s: AttendanceMark) => termMarks.find((t) => t.status === s)?._count.id ?? 0;
  const termMarked = termCount("PRESENT") + termCount("LATE") + termCount("ABSENT");

  const hwDone = classes.filter((c) => c.record?.homeworkStatus === "DONE").length;
  const hwNotDone = classes.filter((c) => c.record?.homeworkStatus === "NOT_DONE").length;

  const inWeek = (d: Date | null) => !!d && d >= from && d < to;
  const memorizedBy = (r: (typeof hifzRows)[number]) => r.memorizedAt ?? r.createdAt;

  const targetRows = targets.map((t) => {
    // Closed after the week ended: it was still pending that week
    const closedInTime = t.closedAt && t.closedAt < to;
    return {
      id: t.id,
      title: t.title,
      detail: clean(t.detail),
      dueDate: t.dueDate?.toISOString() ?? null,
      status: (closedInTime ? t.status : "PENDING") as TargetState,
      isNew: inWeek(t.createdAt),
      setByName: t.setBy?.name ?? null,
    };
  });
  const targetsCompleted = targetRows.filter((t) => t.status === "COMPLETED").length;

  return {
    student: { id: student.id, name: student.name, email: student.email, image: student.image },
    week: { start: monday, end: addDaysYmd(monday, 6), label: weekRangeLabel(monday) },
    courses: student.studentEnrollments.map((e) => ({
      id: e.course.id,
      name: e.course.name.trim(),
      teacherName: e.teacher?.name ?? null,
      progress: e.progress,
    })),
    classes,
    attendance: {
      present,
      late,
      absent,
      marked,
      pct: marked ? percent(present + late, marked) : null,
      termPct: termMarked ? percent(termCount("PRESENT") + termCount("LATE"), termMarked) : null,
      termMarked,
    },
    homework: {
      done: hwDone,
      notDone: hwNotDone,
      pct: hwDone + hwNotDone ? percent(hwDone, hwDone + hwNotDone) : null,
    },
    hifz: {
      memorized: hifzRows
        .filter((r) => r.status === "MEMORIZED" && inWeek(r.memorizedAt))
        .map((r) => ({ surah: r.surah, name: surahName(r.surah) })),
      started: hifzRows
        .filter((r) => r.status === "LEARNING" && inWeek(r.createdAt))
        .map((r) => ({ surah: r.surah, name: surahName(r.surah) })),
      totalMemorized: hifzRows.filter((r) => r.status === "MEMORIZED" && memorizedBy(r) < to).length,
    },
    lessons: completions.map((c) => ({
      id: c.id,
      title: c.lesson.title,
      courseName: c.lesson.course.name.trim(),
      completedAt: c.completedAt.toISOString(),
    })),
    targets: targetRows,
    targetsDone: { done: targetsCompleted, total: targetRows.length },
  };
}
