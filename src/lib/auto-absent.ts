import { prisma } from "@/lib/prisma";
import { addDaysYmd, todayPkt } from "@/lib/report-period";

// A booked class nobody marked within 24 hours of its end is marked Absent
// by the system (BookingAttendance.autoMarked). A teacher or admin can still
// change it: their mark clears autoMarked.
//
// Every class since the booking and the enrolment began counts, also the
// ones from before this was built (the user asked for the past classes to
// be marked too). Only active enrolments, of students who aren't suspended.
//
// Runs when the Attendance and Reports pages and the report APIs load
// (ensureAutoAbsent, at most every few minutes), and daily from Vercel cron
// (/api/cron/daily), so the marks are there even if nobody looks.

const GRACE_MS = 24 * 60 * 60 * 1000;
const THROTTLE_MS = 5 * 60 * 1000;

// When a class on PKT day `ymd` at "HH:MM" PKT starts
export const classStartsAt = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00.000+05:00`);

// The class existed on that day: booked, and enrolled, before it started
export const classWasBooked = (start: Date, bookedAt: Date, enrolledAt: Date) => start >= bookedAt && start >= enrolledAt;

// Marks the missed classes and returns how many; with dryRun, only counts them
export async function markMissedClassesAbsent(now: Date = new Date(), opts: { dryRun?: boolean } = {}): Promise<number> {
  const today = todayPkt(now);

  const slots = await prisma.bookingSlot.findMany({
    where: { enrollment: { status: "active", student: { suspendedAt: null } } },
    select: {
      id: true,
      dayOfWeek: true,
      startTime: true,
      duration: true,
      createdAt: true,
      enrollment: { select: { studentId: true, startedAt: true } },
    },
  });
  if (slots.length === 0) return 0;

  const marked = await prisma.bookingAttendance.findMany({
    where: { bookingSlotId: { in: slots.map((s) => s.id) } },
    select: { bookingSlotId: true, date: true },
  });
  const done = new Set(marked.map((m) => `${m.bookingSlotId}|${m.date.toISOString()}`));

  const missing: { bookingSlotId: string; studentId: string; date: Date }[] = [];
  for (const s of slots) {
    // The slot's first day on its weekday, from when it was booked / enrolled
    const begins = s.createdAt > s.enrollment.startedAt ? s.createdAt : s.enrollment.startedAt;
    let day = todayPkt(begins);
    const dow = new Date(`${day}T00:00:00.000Z`).getUTCDay();
    day = addDaysYmd(day, (s.dayOfWeek - dow + 7) % 7);
    for (; day <= today; day = addDaysYmd(day, 7)) {
      const start = classStartsAt(day, s.startTime);
      if (!classWasBooked(start, s.createdAt, s.enrollment.startedAt)) continue;
      if (start.getTime() + s.duration * 60_000 + GRACE_MS > now.getTime()) break;
      const date = new Date(`${day}T00:00:00.000Z`);
      if (done.has(`${s.id}|${date.toISOString()}`)) continue;
      missing.push({ bookingSlotId: s.id, studentId: s.enrollment.studentId, date });
    }
  }
  if (missing.length === 0 || opts.dryRun) return missing.length;

  // skipDuplicates: a teacher may mark the same class while this runs
  const res = await prisma.bookingAttendance.createMany({
    data: missing.map((m) => ({ ...m, status: "ABSENT" as const, autoMarked: true, markedAt: now })),
    skipDuplicates: true,
  });
  return res.count;
}

let lastRun = 0;
let running: Promise<unknown> | null = null;

// For pages and APIs: runs at most every few minutes per server, and never
// breaks the page it was called from
export async function ensureAutoAbsent(): Promise<void> {
  if (running) {
    await running;
    return;
  }
  if (Date.now() - lastRun < THROTTLE_MS) return;
  lastRun = Date.now();
  running = markMissedClassesAbsent().catch((e) => {
    console.error("auto-absent failed:", e);
    lastRun = 0;
  });
  try {
    await running;
  } finally {
    running = null;
  }
}
