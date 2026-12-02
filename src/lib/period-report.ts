import { prisma } from "@/lib/prisma";
import { SURAHS } from "@/lib/surahs";
import { classStartsAt, classWasBooked } from "@/lib/auto-absent";
import {
  addDaysYmd,
  listPeriods,
  periodOf,
  todayPkt,
  type Period,
  type PeriodKind,
} from "@/lib/report-period";

// One student's report for a week, month or year (PKT calendar days), built
// from what their teachers recorded: attendance on each booked class, the
// class records (lesson, homework, points to revise, comment), hifz, lessons
// completed and targets. Nobody writes the report itself. Plain JSON, so the
// report pop-up can fetch it and the parent email can use it later.
//
// Every booked class of the period shows: marked (by the teacher, or Absent
// by the system 24 hours after an unmarked class), "Not marked yet", or
// "Upcoming" (weeks and months only; a year would list months of them).
// A class marked Absent shows without its class record: a parent shouldn't
// read about a lesson their child missed.

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
// "Attendance this term", beside a weekly report: roughly four months
const TERM_DAYS = 120;

export type ClassStatus = "PRESENT" | "LATE" | "ABSENT" | "PENDING" | "UPCOMING" | "UNMARKED";
export type TargetState = "PENDING" | "COMPLETED" | "NOT_COMPLETED";

export type ClassRecordData = {
  lessonCovered: string | null;
  homeworkStatus: "DONE" | "NOT_DONE" | null;
  homeworkSet: string | null;
  revision: string | null;
  comment: string | null;
};

export type PeriodReportData = {
  student: { id: string; name: string; email: string; image: string | null };
  period: Period;
  // the periods this student has, newest first: from the week / month / year
  // they were enrolled to now (the report's dropdown)
  periods: Array<{ start: string; label: string }>;
  courses: Array<{ id: string; name: string; teacherName: string | null; progress: number }>;
  classes: Array<{
    key: string;
    date: string; // the PKT day at 00:00 UTC
    startTime: string; // "HH:MM" PKT
    courseName: string;
    teacherName: string;
    // PENDING: under 24 hours since the class, not marked yet; UNMARKED: a
    // record was saved but no attendance mark
    status: ClassStatus;
    auto: boolean; // Absent marked by the system
    record: ClassRecordData | null;
  }>;
  attendance: {
    present: number;
    late: number;
    absent: number;
    marked: number;
    pct: number | null; // Late counts as attended
    // the wider view: this term (weekly), this year so far (monthly)
    compare: { label: string; pct: number | null } | null;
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
    status: TargetState; // as it stood at the end of the period
    isNew: boolean; // set during the period
    setByName: string | null;
  }>;
  targetsDone: { done: number; total: number };
};

const percent = (part: number, whole: number) => Math.round((part / whole) * 100);
const surahName = (n: number) => SURAHS[n - 1]?.name ?? `Surah ${n}`;
const clean = (s: string | null) => (s?.trim() ? s.trim() : null);
const utcMidnight = (ymd: string) => new Date(`${ymd}T00:00:00.000Z`);
const attended = (s: string) => s === "PRESENT" || s === "LATE";

// The period of `kind` holding `day` (clamped to the student's first and the
// current one); null when the id isn't a student
export async function loadPeriodReport(
  studentId: string,
  kind: PeriodKind,
  day: string | null,
  now: Date = new Date()
): Promise<PeriodReportData | null> {
  const student = await prisma.user.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      role: true,
      name: true,
      email: true,
      image: true,
      createdAt: true,
      studentEnrollments: {
        select: {
          progress: true,
          startedAt: true,
          course: { select: { id: true, name: true } },
          teacher: { select: { name: true } },
        },
        orderBy: { startedAt: "asc" },
      },
    },
  });
  if (!student || student.role !== "STUDENT") return null;

  // Only the periods since the student was first enrolled
  const today = todayPkt(now);
  const firstEnrolled = student.studentEnrollments[0]?.startedAt ?? student.createdAt;
  const firstDay = todayPkt(firstEnrolled) < today ? todayPkt(firstEnrolled) : today;
  const asked = day && day >= firstDay && day <= today ? day : day && day < firstDay ? firstDay : today;
  const period = periodOf(kind, asked);

  // Attendance and class records store the PKT day at 00:00 UTC; timestamps
  // (hifz, lessons, targets) are real instants, so the period starts at
  // 00:00 PKT, five hours earlier
  const dayFrom = utcMidnight(period.start);
  const dayTo = utcMidnight(addDaysYmd(period.end, 1));
  const from = new Date(dayFrom.getTime() - PKT_OFFSET_MS);
  const to = new Date(dayTo.getTime() - PKT_OFFSET_MS);
  const compare =
    kind === "week"
      ? { label: "This term", from: new Date(dayTo.getTime() - TERM_DAYS * DAY_MS) }
      : kind === "month"
        ? { label: "This year so far", from: utcMidnight(`${period.start.slice(0, 4)}-01-01`) }
        : null;

  const slotInfo = {
    select: {
      startTime: true,
      teacher: { select: { name: true } },
      enrollment: { select: { course: { select: { name: true } } } },
    },
  } as const;

  const [slots, marks, records, compareMarks, hifzRows, completions, targets] = await Promise.all([
    // The student's booked classes, to list the ones of the period not marked yet
    prisma.bookingSlot.findMany({
      where: { enrollment: { studentId, status: "active" } },
      select: {
        id: true,
        dayOfWeek: true,
        startTime: true,
        createdAt: true,
        teacher: { select: { name: true } },
        enrollment: { select: { startedAt: true, course: { select: { name: true } } } },
      },
    }),
    prisma.bookingAttendance.findMany({
      where: { studentId, date: { gte: dayFrom, lt: dayTo } },
      select: { bookingSlotId: true, date: true, status: true, autoMarked: true, bookingSlot: slotInfo },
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
    compare
      ? prisma.bookingAttendance.groupBy({
          by: ["status"],
          where: { studentId, date: { gte: compare.from, lt: dayTo } },
          _count: { id: true },
        })
      : Promise.resolve([]),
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
    // Set before the period ended, and still open then or closed during it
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

  // Attendance marks, class records and the booked classes, joined on (booking, day)
  type Row = {
    date: Date;
    startTime: string;
    courseName: string;
    teacherName: string;
    status: ClassStatus;
    auto: boolean;
    record: ClassRecordData | null;
  };
  const byKey = new Map<string, Row>();
  for (const m of marks) {
    byKey.set(`${m.bookingSlotId}|${m.date.toISOString()}`, {
      date: m.date,
      startTime: m.bookingSlot.startTime,
      courseName: m.bookingSlot.enrollment.course.name.trim(),
      teacherName: m.bookingSlot.teacher.name,
      status: m.status,
      auto: m.autoMarked,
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
    else
      byKey.set(key, {
        date: r.date,
        startTime: r.bookingSlot.startTime,
        courseName: r.bookingSlot.enrollment.course.name.trim(),
        teacherName: r.bookingSlot.teacher.name,
        status: "UNMARKED",
        auto: false,
        record,
      });
  }
  // Booked classes with no mark yet
  for (let d = period.start; d <= period.end; d = addDaysYmd(d, 1)) {
    const date = utcMidnight(d);
    const dow = date.getUTCDay();
    for (const s of slots) {
      if (s.dayOfWeek !== dow) continue;
      const start = classStartsAt(d, s.startTime);
      if (!classWasBooked(start, s.createdAt, s.enrollment.startedAt)) continue;
      const key = `${s.id}|${date.toISOString()}`;
      if (byKey.has(key)) continue;
      const upcoming = start > now;
      if (upcoming && kind === "year") continue;
      byKey.set(key, {
        date,
        startTime: s.startTime,
        courseName: s.enrollment.course.name.trim(),
        teacherName: s.teacher.name,
        status: upcoming ? "UPCOMING" : "PENDING",
        auto: false,
        record: null,
      });
    }
  }
  const classes = Array.from(byKey.entries())
    .map(([key, c]) => ({
      key,
      date: c.date.toISOString(),
      startTime: c.startTime,
      courseName: c.courseName,
      teacherName: c.teacherName,
      status: c.status,
      auto: c.auto,
      record: c.status === "ABSENT" ? null : c.record,
    }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  const count = (s: ClassStatus) => marks.filter((m) => m.status === s).length;
  const present = count("PRESENT");
  const late = count("LATE");
  const absent = count("ABSENT");
  const marked = present + late + absent;
  const compareMarked = compareMarks.reduce((n, g) => n + g._count.id, 0);
  const compareAttended = compareMarks.filter((g) => attended(g.status)).reduce((n, g) => n + g._count.id, 0);

  const hwDone = classes.filter((c) => c.record?.homeworkStatus === "DONE").length;
  const hwNotDone = classes.filter((c) => c.record?.homeworkStatus === "NOT_DONE").length;

  const inPeriod = (d: Date | null) => !!d && d >= from && d < to;
  const memorizedBy = (r: (typeof hifzRows)[number]) => r.memorizedAt ?? r.createdAt;

  const targetRows = targets.map((t) => {
    // Closed after the period ended: it was still pending then
    const closedInTime = t.closedAt && t.closedAt < to;
    return {
      id: t.id,
      title: t.title,
      detail: clean(t.detail),
      dueDate: t.dueDate?.toISOString() ?? null,
      status: (closedInTime ? t.status : "PENDING") as TargetState,
      isNew: inPeriod(t.createdAt),
      setByName: t.setBy?.name ?? null,
    };
  });
  const targetsCompleted = targetRows.filter((t) => t.status === "COMPLETED").length;

  return {
    student: { id: student.id, name: student.name, email: student.email, image: student.image },
    period,
    periods: listPeriods(kind, firstDay, today).map((p) => ({ start: p.start, label: p.label })),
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
      compare: compare
        ? { label: compare.label, pct: compareMarked ? percent(compareAttended, compareMarked) : null }
        : null,
    },
    homework: {
      done: hwDone,
      notDone: hwNotDone,
      pct: hwDone + hwNotDone ? percent(hwDone, hwDone + hwNotDone) : null,
    },
    hifz: {
      memorized: hifzRows
        .filter((r) => r.status === "MEMORIZED" && inPeriod(r.memorizedAt))
        .map((r) => ({ surah: r.surah, name: surahName(r.surah) })),
      started: hifzRows
        .filter((r) => r.status === "LEARNING" && inPeriod(r.createdAt))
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
