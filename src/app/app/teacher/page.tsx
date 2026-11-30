import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  Users,
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  Star,
  Award,
  Calendar,
  CalendarDays,
  Clock,
  Sun,
  Moon,
} from "lucide-react";
import { CountUp } from "@/components/count-up";
import { Avatar } from "@/components/avatar";
import { DAYS } from "@/lib/timezones";
import { formatSlotRange, SHIFT_RANGES, type Shift } from "@/lib/shifts";
import { pktDayMidnightUTC } from "@/lib/pkt-day";
import { TeacherWorkdayCard } from "@/components/teacher/workday-card";
import { WeekAttendanceStrip } from "@/components/teacher/week-attendance-strip";
import { getTeacherDashboardData } from "./_caches";

export const revalidate = 30;

export default async function TeacherDashboard() {
  const session = await getServerSession(authOptions);
  if (!session?.user) return null;

  const teacherId = session.user.id;
  const teacherName = session.user.name ?? "Teacher";

  // Keyed by today's PKT date so the workday card + 7-day strip roll over at midnight
  const today = pktDayMidnightUTC();
  const { shift: myShift, courses, enrollments, bookings, workdayInitial, weekDays, weekHours } =
    await getTeacherDashboardData(teacherId, today.toISOString());

  const totalStudents = new Set(enrollments.map((e) => e.student.id)).size;
  const totalCourses = courses.length;
  const shift = myShift as Shift | null;

  // Group bookings by day for the weekly schedule
  const bookingsByDay = DAYS.map((d) => ({
    day: d,
    slots: bookings.filter((b) => b.dayOfWeek === d.id),
  }));

  const stats = [
    { icon: Users, label: "Active Students", value: totalStudents, trend: totalStudents > 0 ? "Currently teaching" : "No students yet" },
    { icon: BookOpen, label: "My Courses", value: totalCourses, trend: "Assigned to you" },
    { icon: Star, label: "Average Rating", value: 4.9, decimals: 1, trend: "Coming soon" },
    { icon: Award, label: "Total Enrollments", value: enrollments.length, trend: "All time" },
  ];

  return (
    <div className="space-y-6">
      {/* Today's sign-in / sign-out first: the one thing a teacher does daily */}
      <TeacherWorkdayCard initial={workdayInitial} />

      {/* As on the student dashboard: greeting on the left, the four stat
          cards (2×2, admin style) on the right */}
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
          <div className="flex items-center gap-2">
            <p className="text-sm text-primary-foreground/80">Assalamu Alaikum,</p>
            {shift && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-foreground/15 backdrop-blur-md border border-primary-foreground/20 px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                {shift === "DAY" ? <Sun className="h-3 w-3" /> : <Moon className="h-3 w-3" />}
                {SHIFT_RANGES[shift].label}
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold text-primary-foreground">
            {teacherName}
          </h1>
          <p className="mt-2 text-sm text-primary-foreground/80 max-w-xl">
            {totalCourses === 0 ? (
              <>You have no courses assigned yet. Please contact the admin to get courses assigned.</>
            ) : totalStudents === 0 ? (
              <>You teach <span className="font-bold text-[hsl(var(--gold))]">{totalCourses}</span> {totalCourses === 1 ? "course" : "courses"} but no students have enrolled yet.</>
            ) : (
              <>
                You&apos;re teaching{" "}
                <span className="font-bold text-[hsl(var(--gold))]">{totalStudents}</span>{" "}
                {totalStudents === 1 ? "student" : "students"} across{" "}
                <span className="font-bold text-[hsl(var(--gold))]">{totalCourses}</span>{" "}
                {totalCourses === 1 ? "course" : "courses"}.
              </>
            )}
          </p>
          <Link
            href="/app/teacher/students"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 backdrop-blur-md border border-primary-foreground/20 px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary-foreground/25 transition-all"
          >
            View Students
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
                <CountUp end={s.value} decimals={s.decimals ?? 0} />
              </p>
              <p className="text-[11px] text-muted-foreground">{s.label}</p>
              <p className="text-[11px] text-muted-foreground">{s.trend}</p>
            </div>
          ))}
        </div>
      </div>

      {/* My weekly attendance history (admin card style: glass card, small
          title, a pill on the right) */}
      <div className="adm-glass rounded-xl border border-border bg-card p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Calendar className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">My Attendance — Last 7 Days</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                PKT calendar days · admin sees the same record
              </p>
            </div>
          </div>
          <span className="adm-badge inline-flex items-center gap-1.5 rounded-full px-[10px] py-[4px] text-[11px] font-semibold text-primary">
            <Clock className="h-3 w-3" />
            {(() => {
              const m = Math.round(weekHours / 60000);
              const h = Math.floor(m / 60);
              const mm = m % 60;
              return `${h}h ${mm}m this week`;
            })()}
          </span>
        </div>
        <WeekAttendanceStrip days={weekDays} />
      </div>

      {/* Weekly booked schedule */}
      <div className="adm-glass rounded-xl border border-border bg-card p-3">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <CalendarDays className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold">My Weekly Schedule</h2>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {bookings.length === 0
                  ? "No classes booked yet — the admin assigns students to your slots"
                  : `${bookings.length} recurring 30-min ${bookings.length === 1 ? "class" : "classes"} per week · all times PKT`}
              </p>
            </div>
          </div>
          {!shift && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[hsl(var(--gold)/0.12)] px-3 py-1 text-[11px] font-semibold text-[hsl(var(--gold))]">
              No shift assigned yet
            </span>
          )}
        </div>

        {bookings.length === 0 ? (
          <div className="adm-tile flex flex-col items-center rounded-lg border border-border bg-background px-3 py-6 text-center">
            <div className="adm-icon grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
              <Calendar className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[12px] text-muted-foreground">
              When the admin books a student into one of your time slots, it will appear here.
            </p>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {bookingsByDay.map(({ day, slots }) => (
              <div key={day.id} className="adm-tile min-h-[80px] rounded-lg border border-border bg-background p-2">
                <p className="mb-2 text-[12px] font-bold text-foreground">{day.short}</p>
                {slots.length === 0 ? (
                  <p className="text-[11px] italic text-muted-foreground">Free</p>
                ) : (
                  <div className="space-y-1.5">
                    {slots.map((b) => (
                      <div key={b.id} className="rounded-lg border border-primary/20 bg-primary/5 p-2">
                        <p className="inline-flex items-center gap-1 text-[11px] font-bold text-primary">
                          <Clock className="h-2.5 w-2.5" />
                          {formatSlotRange(b.startTime)}
                        </p>
                        <p className="mt-1 truncate text-[11px] font-semibold">{b.enrollment.student.name}</p>
                        <p className="truncate text-[10px] text-muted-foreground">{b.enrollment.course.name}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="adm-glass rounded-xl border border-border bg-card p-3 lg:col-span-2">
          <div className="mb-3">
            <h2 className="text-sm font-bold">My Courses</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Courses you teach</p>
          </div>

          {courses.length === 0 ? (
            <div className="adm-tile flex flex-col items-center rounded-lg border border-border bg-background px-3 py-6 text-center">
              <div className="adm-icon grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <BookOpen className="h-5 w-5" />
              </div>
              <p className="mt-3 text-[12px] text-muted-foreground">
                No courses assigned. Ask the admin to assign you to a course.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {courses.map((c, i) => (
                <div
                  key={c.id}
                  className="adm-tile flex items-center gap-3 rounded-lg border border-border bg-background p-2.5 stagger-item"
                  style={{ animationDelay: `${i * 80 + 200}ms` }}
                >
                  <div className="adm-icon grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-semibold leading-snug">{c.name}</p>
                    <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3 w-3" /> {c._count.enrollments}{" "}
                        {c._count.enrollments === 1 ? "student" : "students"}
                      </span>
                      <span className="adm-chip rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                        {c.level}
                      </span>
                    </div>
                  </div>
                  <p className="shrink-0 text-[12px] font-bold">${c.price}/mo</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="adm-glass rounded-xl border border-border bg-card p-3">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold">Recent Students</h2>
            <Link
              href="/app/teacher/students"
              className="adm-badge rounded-full px-[10px] py-[4px] text-[11px] font-semibold text-primary hover:text-accent transition-[filter,box-shadow]"
            >
              View all
            </Link>
          </div>

          {enrollments.length === 0 ? (
            <p className="py-6 text-center text-[12px] text-muted-foreground">No students enrolled yet</p>
          ) : (
            <div className="space-y-2">
              {enrollments.slice(0, 5).map((e, i) => (
                <div
                  key={e.id}
                  className="adm-tile flex items-center gap-3 rounded-lg border border-border bg-background p-2.5 stagger-item"
                  style={{ animationDelay: `${i * 80 + 300}ms` }}
                >
                  <Avatar name={e.student.name} src={e.student.image} size={32} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold leading-snug">{e.student.name}</p>
                        <p className="truncate text-[10px] text-muted-foreground">{e.course.name}</p>
                      </div>
                      <span className="shrink-0 text-[12px] font-bold">{e.progress}%</span>
                    </div>
                    <div className="adm-track mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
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
    </div>
  );
}
