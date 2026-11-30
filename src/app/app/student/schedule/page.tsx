import Link from "next/link";
import { getStudentViewer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/dashboard/page-header";
import { BookOpen, Film } from "lucide-react";
import { IconBadge } from "@/components/dashboard/icon-badge";
import {
  MyRecordingsList,
  type MyRecordingItem,
} from "@/components/student/my-recordings-list";
// The admin's own Classes pieces, so the student's schedule works the same:
// only the next class can be joined, it counts down and opens when it starts,
// later ones stay locked
import { ClassesBoard } from "@/app/app/admin/classes/classes-board";
import { loadUpcomingClasses } from "@/app/app/admin/classes/load-classes";
import { WEEKS_AHEAD } from "@/app/app/admin/classes/shell";
import { StudentCard } from "@/app/app/admin/classes/[student]/student-card";

// Times are relative to "now", so this page is never cached
export const dynamic = "force-dynamic";

export default async function StudentSchedule() {
  const viewer = await getStudentViewer();
  if (!viewer) return null;

  const now = Date.now();
  // enrolledCount drives the friendly "enroll first" empty state
  const [classes, enrolledCount, me, bookings] = await Promise.all([
    loadUpcomingClasses(now, viewer.id),
    prisma.enrollment.count({ where: { studentId: viewer.id } }),
    prisma.user.findUnique({
      where: { id: viewer.id },
      select: { name: true, email: true, country: true, image: true },
    }),
    prisma.bookingSlot.findMany({
      where: { enrollment: { studentId: viewer.id } },
      select: { id: true },
    }),
  ]);

  // Recordings of this student's classes that the admin has shown them;
  // every other recording stays admin-only
  const roomIds = bookings.map((b) => `booking-${b.id}`);
  const recordings = roomIds.length
    ? await prisma.classRecording.findMany({
        where: { roomId: { in: roomIds }, sharedWithStudentAt: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { teacher: { select: { name: true } } },
      })
    : [];

  const recordingItems: MyRecordingItem[] = recordings.map((r) => ({
    id: r.id,
    teacherName: r.teacher?.name ?? null,
    courseName: r.courseName,
    url: r.url,
    durationSec: r.durationSec,
    startedAt: r.startedAt.toISOString(),
  }));

  return (
    <div className="space-y-5">
      <PageHeader
        title="My Schedule"
        description={
          bookings.length === 0
            ? "No classes scheduled yet"
            : `${bookings.length} weekly ${bookings.length === 1 ? "class" : "classes"}${
                recordings.length > 0
                  ? ` · ${recordings.length} ${recordings.length === 1 ? "recording" : "recordings"}`
                  : ""
              }`
        }
      />

      {enrolledCount === 0 ? (
        <div className="adm-glass rounded-2xl border-[1px] border-border bg-card px-[16px] py-[40px] text-center">
          <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="mt-[12px] text-[15px] font-bold leading-[22px]">Not enrolled in any course</h3>
          <p className="mt-[4px] text-[12px] leading-[18px] text-muted-foreground">
            Browse the catalog and enroll to start receiving classes
          </p>
          <Link
            href="/app/student/catalog"
            className="mt-[14px] inline-flex items-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[18px] py-[10px] text-[13.5px] font-semibold leading-[18px] text-primary-foreground shadow-md transition-all hover:-translate-y-px"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <>
          {/* The admin's student schedule page: the main card, then the board */}
          {me && (
            <StudentCard
              studentKey={viewer.id}
              student={{ ...me, trial: false }}
              classes={classes}
              viewer="student"
            />
          )}
          <ClassesBoard
            classes={classes}
            generatedAt={now}
            weeksAhead={WEEKS_AHEAD}
            oneStudent
            viewer="student"
          />

          {/* ───────── Recordings the admin shared ───────── */}
          {recordingItems.length > 0 && (
            <section className="space-y-3">
              <div className="adm-glass flex flex-wrap items-center gap-[12px] rounded-2xl border-[1px] border-border bg-card px-[16px] py-[14px] sm:px-[20px]">
                <div className="mr-auto min-w-0">
                  <h2 className="text-[15px] font-bold leading-[22px]">Class recordings</h2>
                  <p className="text-[12px] leading-[18px] text-muted-foreground">Rewatch your recorded lessons</p>
                </div>
                <IconBadge icon={Film} size={28} />
              </div>
              <MyRecordingsList items={recordingItems} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
