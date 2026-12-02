import * as React from "react";
import Image from "next/image";
import {
  Bot,
  BookOpen,
  BookOpenCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  ClipboardCheck,
  GraduationCap,
  Lightbulb,
  ListChecks,
  MessageSquareText,
  NotebookPen,
  Sparkles,
  Target,
  UserRound,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconBadge } from "@/components/dashboard/icon-badge";
import { Empty, ReportCard, StatusPill } from "@/components/admin/student-report";
import { formatTime12h } from "@/lib/timezones";
import type { PeriodReportData } from "@/lib/period-report";

// One student's report for a week, month or year (loadPeriodReport): the
// period's classes and attendance, homework, lessons taught, hifz and
// lessons, targets, points to go over at home and the teachers' comments.
// Nothing here is written for the report: it is what teachers recorded.
// The three share one layout; a yearly report groups its long lists by
// month. Printing shows it alone (globals.css, .adm-report).
// Sizes written out: Bootstrap's .text-sm/.text-xs have no line height.

type Tone = "green" | "amber" | "red" | "muted";
type ClassRow = PeriodReportData["classes"][number];

const INK: Record<Tone, string> = {
  green: "text-emerald-600",
  amber: "text-amber-600",
  red: "text-rose-600",
  muted: "text-muted-foreground",
};

const TITLE = { week: "Weekly progress report", month: "Monthly progress report", year: "Yearly progress report" };

// Attendance: 90%+ green, 75–89% amber, below that red
const attendanceTone = (pct: number | null): Tone =>
  pct === null ? "muted" : pct >= 90 ? "green" : pct >= 75 ? "amber" : "red";
// Homework and targets: 80%+ green, 50–79% amber, below that red
const workTone = (pct: number | null): Tone => (pct === null ? "muted" : pct >= 80 ? "green" : pct >= 50 ? "amber" : "red");

const plural = (n: number, word: string, words = `${word}s`) => `${n} ${n === 1 ? word : words}`;
const utcDay = (iso: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleDateString("en-GB", { timeZone: "UTC", ...opts });

// A yearly report's lists, split by month; weeks and months stay one list
function byMonth<T extends { date: string }>(rows: T[], yearly: boolean): { label: string | null; rows: T[] }[] {
  if (!yearly) return rows.length ? [{ label: null, rows }] : [];
  const groups: { label: string; rows: T[] }[] = [];
  for (const r of rows) {
    const label = utcDay(r.date, { month: "long", year: "numeric" });
    const last = groups[groups.length - 1];
    if (last?.label === label) last.rows.push(r);
    else groups.push({ label, rows: [r] });
  }
  return groups;
}

export function PeriodReport({ data }: { data: PeriodReportData }) {
  const { student, period, courses, classes, attendance, homework, hifz, lessons, targets, targetsDone } = data;
  const word = period.kind; // "week" | "month" | "year"
  const yearly = word === "year";

  const taught = classes.filter((c) => c.record?.lessonCovered);
  const homeworkSet = classes.filter((c) => c.record?.homeworkSet);
  const revision = classes.filter((c) => c.record?.revision);
  const comments = classes.filter((c) => c.record?.comment);
  const teachers = Array.from(new Set(classes.filter((c) => c.status !== "UPCOMING").map((c) => c.teacherName)));
  const targetsPct = targetsDone.total ? Math.round((targetsDone.done / targetsDone.total) * 100) : null;
  const pending = classes.filter((c) => c.status === "PENDING").length;
  const upcoming = classes.filter((c) => c.status === "UPCOMING").length;

  const figures: { label: string; value: string; tone: Tone; icon: LucideIcon }[] = [
    {
      label: "Attendance",
      value: attendance.pct === null ? "0%" : `${attendance.pct}%`,
      tone: attendanceTone(attendance.pct),
      icon: ClipboardCheck,
    },
    {
      label: "Homework done",
      value: homework.pct === null ? "0%" : `${homework.pct}%`,
      tone: workTone(homework.pct),
      icon: NotebookPen,
    },
    {
      label: "Targets done",
      value: targetsDone.total ? `${targetsDone.done}/${targetsDone.total}` : "0/0",
      tone: workTone(targetsPct),
      icon: Target,
    },
    {
      label: "Surahs memorised",
      value: String(hifz.memorized.length),
      tone: hifz.memorized.length ? "green" : "muted",
      icon: BookOpenCheck,
    },
    {
      label: "Lessons completed",
      value: String(lessons.length),
      tone: lessons.length ? "green" : "muted",
      icon: GraduationCap,
    },
  ];

  const targetGroups = [
    { status: "COMPLETED", label: `Completed this ${word}`, tone: "green" as Tone },
    { status: "PENDING", label: "Pending", tone: "amber" as Tone },
    { status: "NOT_COMPLETED", label: "Not completed", tone: "red" as Tone },
  ]
    .map((g) => ({ ...g, items: targets.filter((t) => t.status === g.status) }))
    .filter((g) => g.items.length > 0);

  // A list of day rows, with month headings in a yearly report
  const dayList = (rows: ClassRow[], row: (c: ClassRow) => React.ReactNode) => (
    <ul className="adm-rows divide-y divide-border border-t border-border">
      {byMonth(rows, yearly).map((g) => (
        <React.Fragment key={g.label ?? "all"}>
          {g.label && <MonthHeading label={g.label} count={g.rows.length} />}
          {g.rows.map(row)}
        </React.Fragment>
      ))}
    </ul>
  );

  return (
    // adm-report: what globals.css prints, on its own, when Print is pressed.
    <div className="adm-report text-foreground">
      {/* Letterhead, on paper only */}
      <div className="mb-[20px] hidden items-center justify-between gap-[16px] border-b-[2px] border-border pb-[14px] print:flex">
        <div className="flex items-center gap-[14px]">
          <Image
            src="/quran-academy-logo.png"
            alt="Quran West Academy"
            width={119}
            height={48}
            className="h-[48px] w-auto object-contain"
          />
          <div className="border-l border-border pl-[14px]">
            <p className="text-[18px] font-bold leading-[24px]">{TITLE[word]}</p>
            <p className="text-[12px] leading-[16px] text-muted-foreground">Quran West Academy</p>
          </div>
        </div>
        <p className="text-right text-[13px] font-semibold leading-[18px]">{period.label}</p>
      </div>

      <div className="space-y-[20px]">
        {/* The student, the period, and the five headline figures */}
        <section className="adm-glass overflow-hidden rounded-2xl border-[1px] border-border bg-card print:break-inside-avoid">
          <div className="flex flex-wrap items-center gap-[16px] px-[20px] py-[18px] sm:px-[24px]">
            <Avatar name={student.name} src={student.image} size={64} className="shadow-[0_10px_24px_-12px_rgb(0_0_0/0.45)]" />
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase leading-[14px] tracking-[0.12em] text-muted-foreground">
                {TITLE[word]}
              </p>
              <h1 className="break-words text-[22px] font-bold leading-[28px]">{student.name}</h1>
              <div className="mt-[6px] flex flex-wrap items-center gap-[8px]">
                <span className="inline-flex items-center gap-[6px] rounded-full bg-primary/10 py-[3px] pl-[3px] pr-[10px] text-[12px] font-semibold leading-[18px] text-primary">
                  <IconBadge icon={CalendarDays} size={18} />
                  {period.label}
                </span>
                {courses.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex max-w-full items-center gap-[6px] rounded-full bg-primary/10 py-[3px] pl-[3px] pr-[10px] text-[12px] font-semibold leading-[18px] text-primary"
                  >
                    <IconBadge icon={BookOpen} size={18} />
                    <span className="truncate">
                      {c.name}
                      {c.teacherName && <span className="font-normal opacity-80"> · {c.teacherName}</span>}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          </div>
          <p className="border-t border-border px-[20px] py-[12px] text-[13px] leading-[20px] text-muted-foreground sm:px-[24px]">
            {teachers.length
              ? `This ${word}'s summary, put together from what ${teachers.join(" and ")} recorded in class.`
              : `No classes were marked or recorded this ${word}.`}
          </p>
          <div className="adm-rows grid grid-cols-2 border-t border-border sm:grid-cols-5">
            {figures.map((f, i) => (
              <div
                key={f.label}
                className={`flex items-center gap-[10px] px-[16px] py-[14px] ${i % 2 === 1 ? "border-l border-border" : ""} ${
                  i >= 2 ? "border-t border-border sm:border-t-0" : ""
                } ${i >= 2 ? "sm:border-l" : ""} ${i === 4 ? "col-span-2 sm:col-span-1" : ""}`}
              >
                <span className="adm-icon grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-accent/15 text-primary">
                  <f.icon className="h-[17px] w-[17px]" />
                </span>
                <div className="min-w-0">
                  <p className={`text-[20px] font-bold leading-[24px] tabular-nums ${INK[f.tone]}`}>{f.value}</p>
                  <p className="text-[12px] leading-[15px] text-muted-foreground">{f.label}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-[20px] lg:grid-cols-2">
          {/* Every class of the period with its mark */}
          <ReportCard
            title="Attendance"
            count={attendance.marked}
            action={
              attendance.compare &&
              attendance.compare.pct !== null && (
                <span className="text-[12px] leading-[16px] text-muted-foreground">
                  {attendance.compare.label}:{" "}
                  <b className={INK[attendanceTone(attendance.compare.pct)]}>{attendance.compare.pct}%</b>
                </span>
              )
            }
          >
            {classes.length === 0 ? (
              <Empty icon={ClipboardCheck}>No classes this {word}.</Empty>
            ) : (
              <>
                <p className="px-[20px] pb-[10px] text-[13px] leading-[18px] text-muted-foreground">
                  {attendance.marked > 0
                    ? `${attendance.present} present · ${attendance.late} late · ${attendance.absent} absent, out of ${plural(
                        attendance.marked,
                        "class",
                        "classes"
                      )}. Late counts as attended.`
                    : "No classes marked yet."}
                  {pending > 0 && ` ${plural(pending, "class", "classes")} not marked yet.`}
                  {upcoming > 0 && ` ${upcoming} upcoming.`}
                </p>
                {dayList(classes, (c) => (
                  <li key={c.key} className="flex items-center gap-[12px] px-[20px] py-[10px] print:break-inside-avoid">
                    <DayTile iso={c.date} />
                    {/* Phones: the mark moves under the course name and the
                        details wrap, so neither gets cut off */}
                    <div className="min-w-0 flex-1">
                      <p className="break-words text-[13.5px] font-semibold leading-[19px] sm:truncate">{c.courseName}</p>
                      <p className="text-[12px] leading-[17px] text-muted-foreground sm:truncate">
                        {utcDay(c.date, { weekday: "short" })} · {formatTime12h(c.startTime)} PKT · {c.teacherName}
                      </p>
                      <Mark row={c} className="mt-[4px] flex sm:hidden" />
                    </div>
                    <Mark row={c} className="hidden sm:flex" />
                  </li>
                ))}
              </>
            )}
          </ReportCard>

          {/* Homework: was the last one done, and what was set */}
          <ReportCard title="Homework">
            <div className="grid grid-cols-3 gap-[8px] px-[20px] pb-[16px]">
              <MiniStat label="Done" value={String(homework.done)} tone={homework.done ? "green" : "muted"} />
              <MiniStat label="Not done" value={String(homework.notDone)} tone={homework.notDone ? "red" : "muted"} />
              <MiniStat
                label="Completion"
                value={homework.pct === null ? "0%" : `${homework.pct}%`}
                tone={workTone(homework.pct)}
              />
            </div>
            <p className="px-[20px] pb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">
              Set this {word}
            </p>
            {homeworkSet.length === 0 ? (
              <Empty icon={NotebookPen}>No homework was set this {word}.</Empty>
            ) : (
              dayList(homeworkSet, (c) => (
                <NoteRow key={c.key} iso={c.date} course={c.courseName} text={c.record!.homeworkSet!} />
              ))
            )}
          </ReportCard>
        </div>

        {/* What each class covered */}
        <ReportCard title="Lessons taught" count={taught.length}>
          {taught.length === 0 ? (
            <Empty icon={BookOpen}>No lessons were noted this {word}.</Empty>
          ) : (
            dayList(taught, (c) => (
              <NoteRow key={c.key} iso={c.date} course={c.courseName} sub={c.teacherName} text={c.record!.lessonCovered!} />
            ))
          )}
        </ReportCard>

        <div className="grid gap-[20px] lg:grid-cols-2">
          <ReportCard
            title="Hifz and lessons"
            action={
              <span className="text-[12px] leading-[16px] text-muted-foreground">
                {plural(hifz.totalMemorized, "surah")} memorised in all
              </span>
            }
          >
            <div className="space-y-[14px] px-[20px] pb-[20px]">
              <ChipGroup
                label={`Memorised this ${word}`}
                empty={`No surah was completed this ${word}.`}
                tone="green"
                items={hifz.memorized.map((s) => `${s.surah}. ${s.name}`)}
              />
              <ChipGroup
                label="Started learning"
                empty="No new surah was started."
                tone="navy"
                items={hifz.started.map((s) => `${s.surah}. ${s.name}`)}
              />
              <div>
                <p className="mb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">
                  Lessons completed
                </p>
                {lessons.length === 0 ? (
                  <p className="text-[13px] italic leading-[18px] text-muted-foreground">No lessons completed this {word}.</p>
                ) : (
                  <ul className="space-y-[6px]">
                    {lessons.map((l) => (
                      <li key={l.id} className="flex items-start gap-[8px] text-[13px] leading-[19px]">
                        <CheckCircle2 className="mt-[2px] h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span className="min-w-0">
                          <span className="font-semibold">{l.title}</span>
                          <span className="text-muted-foreground"> · {l.courseName}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </ReportCard>

          <ReportCard title="Targets" count={targets.length}>
            {targetGroups.length === 0 ? (
              <Empty icon={Target}>No targets set for this {word}.</Empty>
            ) : (
              <div className="space-y-[14px] px-[20px] pb-[20px]">
                {targetGroups.map((g) => (
                  <div key={g.status}>
                    <p
                      className={`mb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] ${INK[g.tone]}`}
                    >
                      {g.label} · {g.items.length}
                    </p>
                    <ul className="space-y-[8px]">
                      {g.items.map((t) => (
                        <li
                          key={t.id}
                          className="adm-tile flex items-start gap-[10px] rounded-xl border-[1px] border-border bg-background/60 px-[12px] py-[10px] print:break-inside-avoid"
                        >
                          {g.status === "COMPLETED" ? (
                            <CheckCircle2 className="mt-[2px] h-4 w-4 shrink-0 text-emerald-600" />
                          ) : g.status === "NOT_COMPLETED" ? (
                            <XCircle className="mt-[2px] h-4 w-4 shrink-0 text-rose-600" />
                          ) : (
                            <ListChecks className="mt-[2px] h-4 w-4 shrink-0 text-amber-600" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-[8px] gap-y-[4px]">
                              <p className="min-w-0 break-words text-[13.5px] font-semibold leading-[19px]">{t.title}</p>
                              {t.isNew && (
                                <span className="rounded-full bg-primary/10 px-[7px] py-[1px] text-[10px] font-bold uppercase leading-[15px] tracking-[0.06em] text-primary">
                                  New this {word}
                                </span>
                              )}
                            </div>
                            {t.detail && (
                              <p className="mt-[2px] break-words text-[12.5px] leading-[18px] text-muted-foreground">{t.detail}</p>
                            )}
                            {t.dueDate && (
                              <p className="mt-[2px] text-[12px] leading-[17px] text-muted-foreground">
                                Due {utcDay(t.dueDate, { day: "numeric", month: "short", year: "numeric" })}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </ReportCard>
        </div>

        {/* Only when a teacher noted something to practise */}
        {revision.length > 0 && (
          <ReportCard title="Points to go over at home" count={revision.length}>
            {dayList(revision, (c) => (
              <NoteRow key={c.key} iso={c.date} course={c.courseName} text={c.record!.revision!} icon={Lightbulb} />
            ))}
          </ReportCard>
        )}

        <ReportCard title="Teacher's comments" count={comments.length}>
          {comments.length === 0 ? (
            <Empty icon={MessageSquareText}>No comments were written this {word}.</Empty>
          ) : (
            <div className="space-y-[14px] px-[20px] pb-[20px]">
              {byMonth(comments, yearly).map((g) => (
                <div key={g.label ?? "all"}>
                  {g.label && (
                    <p className="mb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">
                      {g.label} · {g.rows.length}
                    </p>
                  )}
                  <div className="grid gap-[12px] md:grid-cols-2">
                    {g.rows.map((c) => (
                      <div
                        key={c.key}
                        className="adm-tile rounded-xl border-[1px] border-border bg-background/60 p-[14px] print:break-inside-avoid"
                      >
                        <div className="flex items-center gap-[10px]">
                          <DayTile iso={c.date} />
                          <div className="min-w-0">
                            <p className="truncate text-[13px] font-semibold leading-[18px]">{c.courseName}</p>
                            <p className="flex items-center gap-[4px] truncate text-[12px] leading-[17px] text-muted-foreground">
                              <UserRound className="h-3 w-3 shrink-0" /> {c.teacherName}
                            </p>
                          </div>
                        </div>
                        <p className="mt-[10px] whitespace-pre-line break-words text-[13.5px] leading-[21px]">
                          {c.record!.comment}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </ReportCard>

        <div className="flex items-center justify-center gap-[8px] py-[4px] text-center text-[13px] leading-[19px] text-muted-foreground">
          <Sparkles className="h-4 w-4 shrink-0 text-primary" />
          <span>
            JazakAllah Khair, <span className="font-semibold text-foreground">the Quran West Academy team</span>
          </span>
        </div>
      </div>

      <p className="mt-[20px] hidden border-t border-border pt-[12px] text-center text-[11px] leading-[16px] text-muted-foreground print:block">
        Quran West Academy · {TITLE[word]} · {period.label}
      </p>
    </div>
  );
}

// A class's attendance: the mark (with "Auto" when the system marked it
// Absent), or not marked yet / upcoming / not marked
function Mark({ row, className }: { row: ClassRow; className: string }) {
  const grey = (icon: LucideIcon, label: string) => {
    const Icon = icon;
    return (
      <span className="inline-flex shrink-0 items-center gap-[4px] rounded-full bg-muted px-[9px] py-[2px] text-[11.5px] font-bold leading-[17px] text-muted-foreground">
        <Icon className="h-3 w-3" /> {label}
      </span>
    );
  };
  return (
    <span className={`shrink-0 flex-wrap items-center gap-[4px] ${className}`}>
      {row.status === "PRESENT" || row.status === "LATE" || row.status === "ABSENT" ? (
        <StatusPill status={row.status} />
      ) : row.status === "UPCOMING" ? (
        grey(CalendarClock, "Upcoming")
      ) : row.status === "PENDING" ? (
        grey(CircleDashed, "Not marked yet")
      ) : (
        grey(CircleDashed, "Not marked")
      )}
      {row.auto && (
        <span
          title="Marked absent automatically: the class was not marked within 24 hours"
          className="inline-flex shrink-0 items-center gap-[3px] rounded-full bg-muted px-[7px] py-[2px] text-[10.5px] font-bold uppercase leading-[16px] tracking-[0.04em] text-muted-foreground"
        >
          <Bot className="h-3 w-3" /> Auto
        </span>
      )}
    </span>
  );
}

function MonthHeading({ label, count }: { label: string; count: number }) {
  return (
    <li className="bg-muted/40 px-[20px] py-[7px] text-[10.5px] font-bold uppercase leading-[15px] tracking-[0.1em] text-muted-foreground print:break-after-avoid">
      {label} · {count}
    </li>
  );
}

// The day as a small tile: date over month
function DayTile({ iso }: { iso: string }) {
  return (
    <span className="adm-icon grid h-11 w-11 shrink-0 place-content-center rounded-lg bg-gradient-to-br from-primary/15 to-accent/15 text-center text-primary">
      <span className="block text-[15px] font-bold leading-[17px]">{utcDay(iso, { day: "numeric" })}</span>
      <span className="block text-[10px] font-semibold uppercase leading-[12px]">{utcDay(iso, { month: "short" })}</span>
    </span>
  );
}

// A day's note: the date, the course (and teacher), then the text
function NoteRow({
  iso,
  course,
  sub,
  text,
  icon,
}: {
  iso: string;
  course: string;
  sub?: string;
  text: string;
  icon?: LucideIcon;
}) {
  const Icon = icon;
  return (
    <li className="flex items-start gap-[12px] px-[20px] py-[12px] print:break-inside-avoid">
      <DayTile iso={iso} />
      <div className="min-w-0 flex-1">
        <p className="text-[12px] leading-[17px] text-muted-foreground">
          {utcDay(iso, { weekday: "long" })} · {course}
          {sub && ` · ${sub}`}
        </p>
        <p className="mt-[2px] flex items-start gap-[6px] whitespace-pre-line break-words text-[13.5px] leading-[21px]">
          {Icon && <Icon className="mt-[3px] h-3.5 w-3.5 shrink-0 text-amber-600" />}
          <span className="min-w-0">{text}</span>
        </p>
      </div>
    </li>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: Tone }) {
  return (
    <div className="adm-tile rounded-xl border-[1px] border-border bg-background/60 px-[10px] py-[10px] text-center">
      <p className={`text-[18px] font-bold leading-[22px] tabular-nums ${INK[tone]}`}>{value}</p>
      <p className="truncate text-[11.5px] leading-[16px] text-muted-foreground">{label}</p>
    </div>
  );
}

function ChipGroup({
  label,
  empty,
  tone,
  items,
}: {
  label: string;
  empty: string;
  tone: "green" | "navy";
  items: string[];
}) {
  return (
    <div>
      <p className="mb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">{label}</p>
      {items.length === 0 ? (
        <p className="text-[13px] italic leading-[18px] text-muted-foreground">{empty}</p>
      ) : (
        <div className="flex flex-wrap gap-[6px]">
          {items.map((s) => (
            <span
              key={s}
              className={`rounded-full px-[10px] py-[3px] text-[12px] font-semibold leading-[18px] ${
                tone === "green" ? "bg-emerald-500/10 text-emerald-600" : "bg-primary/10 text-primary"
              }`}
            >
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
