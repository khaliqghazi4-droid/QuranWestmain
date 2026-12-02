import Link from "next/link";
import { getStudentViewer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  BookOpen,
  Calendar,
  CalendarClock,
  Trophy,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Video,
} from "lucide-react";
import { CountUp } from "@/components/count-up";
import { trialMeetingLink } from "@/lib/meeting";
import { WeekReportCard } from "./week-report-card";

export const revalidate = 30;

function fmtPKT(d: Date) {
  return d.toLocaleString("en-US", {
    timeZone: "Asia/Karachi",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function StudentDashboard() {
  const viewer = await getStudentViewer();
  if (!viewer) return null;

  const userId = viewer.id;
  const userName = viewer.name;

  const [enrollments, totalAttendance, me] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId: userId },
      include: { course: { include: { teacher: { select: { name: true } } } } },
      orderBy: { startedAt: "desc" },
    }),
    // What teachers mark on each booked class (the old Attendance table is no
    // longer written to); a late student still came
    prisma.bookingAttendance.count({
      where: { studentId: userId, status: { in: ["PRESENT", "LATE"] } },
    }),
    prisma.user.findUnique({ where: { id: userId }, select: { email: true, accessExpiresAt: true } }),
  ]);

  // Free-trial login: show their trial class and how long access lasts
  const trialRequest = me?.accessExpiresAt
    ? await prisma.enrollmentRequest.findFirst({
        where: { email: me.email, inTrials: true, convertedAt: null },
        orderBy: { trialTime: "desc" },
        select: { id: true, course: true, trialTime: true },
      })
    : null;

  const enrolledCount = enrollments.length;
  const avgProgress =
    enrolledCount === 0
      ? 0
      : Math.round(enrollments.reduce((s, e) => s + e.progress, 0) / enrolledCount);

  const stats = [
    { icon: BookOpen, label: "Enrolled Courses", value: enrolledCount, trend: enrolledCount > 0 ? "Active" : "Start learning" },
    { icon: Calendar, label: "Classes Attended", value: totalAttendance, trend: "Total" },
    { icon: Trophy, label: "Avg Progress", value: avgProgress, suffix: "%", trend: "Across all courses" },
    { icon: Flame, label: "Day Streak", value: 0, trend: "Keep going!" },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting on the left, the four stat cards (2×2, admin style) on the right */}
      <div className="grid lg:grid-cols-2 gap-3">
        <div className="relative h-full overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-accent to-primary p-6 sm:p-8 shadow-xl shadow-primary/20">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-[hsl(var(--gold)/0.3)] blur-3xl animate-float-slow" />
          <div className="absolute -bottom-12 -left-12 h-48 w-48 rounded-full bg-primary-foreground/10 blur-3xl animate-float" />
          <div
            className="absolute inset-0 opacity-10"
            aria-hidden="true"
            style={{
              backgroundImage: "radial-gradient(circle at 2px 2px, currentColor 1px, transparent 0)",
              backgroundSize: "24px 24px",
            }}
          />
          <div className="relative">
            <p className="text-sm text-primary-foreground/80">Assalamu Alaikum,</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-primary-foreground">
              {userName}
            </h1>
            <p className="mt-2 text-sm text-primary-foreground/80 max-w-xl">
              {enrolledCount === 0 ? (
                <>
                  Welcome to your learning journey! Start by browsing the{" "}
                  <Link href="/app/student/catalog" className="font-bold underline text-[hsl(var(--gold))]">
                    course catalog
                  </Link>{" "}
                  and enrolling in your first course.
                </>
              ) : (
                <>
                  You&apos;re enrolled in{" "}
                  <span className="font-bold text-[hsl(var(--gold))]">
                    {enrolledCount} {enrolledCount === 1 ? "course" : "courses"}
                  </span>
                  . Keep up the great work!
                </>
              )}
            </p>
            <Link
              href={enrolledCount === 0 ? "/app/student/catalog" : "/app/student/courses"}
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 backdrop-blur-md border border-primary-foreground/20 px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-foreground/25 transition-all"
            >
              {enrolledCount === 0 ? "Browse Courses" : "Continue Learning"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {stats.map((s, i) => (
            <div
              key={s.label}
              // As on the admin dashboard: the first card is the hero (navy, gold in dark), the rest glass
              className={`${i === 0 ? "adm-hero" : "adm-glass"} group flex flex-col rounded-xl border border-border bg-card p-2.5 hover:border-primary/40 hover:shadow-md hover:-translate-y-0.5 transition-all stagger-item`}
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <div className="flex items-start justify-between">
                <div className="adm-icon adm-chip grid h-7 w-7 place-items-center rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 text-primary group-hover:scale-110 group-hover:rotate-3 transition-transform">
                  <s.icon className="h-3.5 w-3.5" />
                </div>
                <span className="adm-arrow relative grid h-6 w-6 place-items-center rounded-full bg-muted text-muted-foreground transition-colors group-hover:bg-gradient-to-br group-hover:from-primary group-hover:to-accent group-hover:text-primary-foreground">
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:rotate-45" />
                </span>
              </div>
              <p className="mt-auto pt-2 text-base font-bold">
                <CountUp end={s.value} suffix={s.suffix ?? ""} />
              </p>
              <p className="text-[11px] text-muted-foreground">{s.label}</p>
              <p className="text-[11px] text-muted-foreground">{s.trend}</p>
            </div>
          ))}
        </div>
      </div>

      {me?.accessExpiresAt && (
        <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[hsl(var(--gold))]/40 bg-[hsl(var(--gold)/0.08)] p-5">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-[hsl(var(--gold)/0.2)] text-[hsl(var(--gold))]">
            <CalendarClock className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">
              Your free trial{trialRequest?.course ? ` · ${trialRequest.course}` : ""}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {trialRequest?.trialTime ? `Class: ${fmtPKT(trialRequest.trialTime)} PKT · ` : ""}
              Access until {fmtPKT(me.accessExpiresAt)} PKT
            </p>
          </div>
          {trialRequest && (
            <a
              href={trialMeetingLink(trialRequest.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[hsl(var(--primary))] px-4 py-2 text-sm font-semibold text-primary-foreground shadow-md"
            >
              <Video className="h-4 w-4" /> Join class
            </a>
          )}
        </div>
      )}

      {/* This week's report (the full one is on Reports), once enrolled */}
      {enrolledCount > 0 && <WeekReportCard studentId={userId} />}

      {/* Admin card style: glass card, small title with its bar, a pill link, items as tiles */}
      <div className="adm-glass rounded-xl border border-border bg-card p-3">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h2 className="text-sm font-bold">Your Courses</h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">Your progress in each course</p>
          </div>
          {enrolledCount > 0 && (
            <Link
              href="/app/student/courses"
              className="adm-badge rounded-full px-[10px] py-[4px] text-[11px] font-semibold text-primary hover:text-accent transition-[filter,box-shadow]"
            >
              View all
            </Link>
          )}
        </div>

        {enrolledCount === 0 ? (
          <div className="adm-tile flex flex-col items-center rounded-lg border border-border bg-background px-3 py-6 text-center">
            <div className="adm-icon grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <BookOpen className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              You haven&apos;t enrolled in any courses yet.
            </p>
            <Link
              href="/app/student/catalog"
              className="adm-badge mt-3 rounded-full px-[12px] py-[5px] text-[11px] font-semibold text-primary hover:text-accent transition-[filter,box-shadow]"
            >
              Browse Catalog
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {enrollments.slice(0, 5).map((e) => (
              <div key={e.id} className="adm-tile flex items-center gap-3 rounded-lg border border-border bg-background p-2.5">
                <div className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <BookOpen className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-[12px] font-semibold leading-snug">{e.course.name}</p>
                      <p className="truncate text-[10px] text-muted-foreground">
                        {e.course.teacher?.name ?? "Teacher TBA"} · {e.course.level}
                      </p>
                    </div>
                    <span className="shrink-0 text-[12px] font-bold">{e.progress}%</span>
                  </div>
                  <div className="adm-track mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-1000"
                      style={{ width: `${e.progress}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
