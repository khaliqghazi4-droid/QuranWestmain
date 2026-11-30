"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  PlayCircle,
  ChevronDown,
  BookOpen,
  User,
  CheckCircle2,
} from "lucide-react";
import { IconBadge } from "@/components/dashboard/icon-badge";
import { LessonsList } from "./[id]/lessons-list";

// Each enrollment hands its full lesson list (with the student's per-lesson
// completion flag baked in) so we can render lessons inline inside an
// expandable accordion right on the My Courses page — no extra navigation.
type Lesson = {
  id: string;
  title: string;
  description: string | null;
  content: string | null;
  videoUrl: string | null;
  audioUrl: string | null;
  fileUrl: string | null;
  duration: number | null;
  order: number;
  completed: boolean;
};

type Enrollment = {
  id: string;
  progress: number;
  course: {
    id: string;
    name: string;
    image: string | null;
    level: string;
    duration: string | null;
    classDuration: number;
    teacherName: string | null;
    lessons: Lesson[];
  };
};

export function CoursesList({ enrollments }: { enrollments: Enrollment[] }) {
  // Open the most-recently enrolled course by default so the student lands
  // straight on the lessons they're most likely working through.
  const [openId, setOpenId] = React.useState<string | null>(
    enrollments[0]?.id ?? null
  );

  return (
    <div className="space-y-3">
      {enrollments.map((e, i) => {
        const c = e.course;
        const isOpen = openId === e.id;
        const completedCount = c.lessons.filter((l) => l.completed).length;
        const tag =
          e.progress >= 80 ? "Almost Done" : e.progress > 0 ? "In Progress" : "Just Started";
        return (
          <div
            key={e.id}
            // Admin card style: glass card, cover tile, pills, gradient detail icons
            className="adm-glass group overflow-hidden rounded-xl border border-border bg-card hover:border-primary/40 transition-colors stagger-item"
            style={{ animationDelay: `${i * 60}ms` }}
          >
            {/* Header — clickable to expand / collapse */}
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : e.id)}
              aria-expanded={isOpen}
              className="w-full flex items-center gap-[14px] p-[12px] text-left"
            >
              {c.image ? (
                <div className="relative h-[72px] w-[104px] sm:h-[84px] sm:w-[124px] shrink-0 overflow-hidden rounded-lg">
                  <Image
                    src={c.image}
                    alt={c.name}
                    fill
                    sizes="(min-width: 640px) 124px, 104px"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div className="adm-cover relative grid h-[72px] w-[104px] sm:h-[84px] sm:w-[124px] shrink-0 place-items-center overflow-hidden rounded-lg bg-gradient-to-br from-primary via-accent to-primary text-white">
                  <BookOpen className="h-6 w-6" />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-[8px] flex-wrap">
                  <h3 className="text-[15px] font-bold leading-snug tracking-tight truncate">
                    {c.name}
                  </h3>
                  <span className="adm-badge rounded-full bg-primary px-[8px] py-[2px] text-[10px] font-bold text-primary-foreground">
                    {tag}
                  </span>
                  <span className="adm-chip rounded-full bg-primary/10 px-[8px] py-[2px] text-[10px] font-bold text-primary">
                    {c.level}
                  </span>
                </div>
                <div className="mt-[6px] flex items-center gap-x-[14px] gap-y-[4px] text-[11px] text-muted-foreground flex-wrap">
                  {c.teacherName && (
                    <span className="inline-flex items-center gap-[6px]">
                      <IconBadge icon={User} size={18} /> {c.teacherName}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-[6px]">
                    <IconBadge icon={BookOpen} size={18} /> {c.lessons.length}{" "}
                    {c.lessons.length === 1 ? "lesson" : "lessons"}
                    {completedCount > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-emerald-600 font-semibold ml-1">
                        <CheckCircle2 className="h-3 w-3" /> {completedCount} done
                      </span>
                    )}
                  </span>
                  <span className="inline-flex items-center gap-[6px]">
                    <IconBadge icon={Clock} size={18} /> {c.classDuration} min/class
                  </span>
                </div>

                <div className="mt-[10px]">
                  <div className="flex items-center justify-between mb-[4px] text-[10px]">
                    <span className="text-muted-foreground font-semibold">Progress</span>
                    <span className="font-bold">{e.progress}%</span>
                  </div>
                  <div className="adm-track h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-700"
                      style={{ width: `${e.progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-[8px] shrink-0 self-start">
                <span className="adm-badge inline-flex items-center gap-[6px] rounded-full bg-gradient-to-r from-primary to-accent px-[12px] py-[6px] text-[11px] font-bold text-primary-foreground">
                  <PlayCircle className="h-3.5 w-3.5" />
                  {isOpen ? "Hide Lessons" : "Show Lessons"}
                </span>
                <span className="adm-arrow relative grid h-7 w-7 place-items-center rounded-full bg-muted text-muted-foreground">
                  <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
                </span>
              </div>
              <span className="adm-arrow relative sm:hidden grid h-8 w-8 place-items-center rounded-full bg-muted text-muted-foreground shrink-0">
                <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${isOpen ? "rotate-180" : ""}`} />
              </span>
            </button>

            {/* Expanded body — embedded LessonsList. We pre-key on the
                lessons identity so toggling open ↔ closed keeps internal
                lesson UI state (which lesson is open, etc.) sensible. */}
            {isOpen && (
              <div className="px-[12px] pb-[12px]">
                <div className="adm-tile rounded-lg border border-border bg-background p-[16px]">
                  {c.lessons.length === 0 ? (
                    <div className="flex flex-col items-center py-[16px] text-center">
                      <div className="adm-icon grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                        <BookOpen className="h-5 w-5" />
                      </div>
                      <p className="mt-[10px] text-[13px] font-semibold">
                        No lessons published yet
                      </p>
                      <p className="mt-[2px] text-[11px] text-muted-foreground max-w-md mx-auto">
                        Your teacher will add lesson material here as the course
                        progresses.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="mb-[12px] flex items-center justify-between gap-2 flex-wrap">
                        <h4 className="inline-flex items-center gap-[8px] text-[13px] font-bold">
                          <IconBadge icon={BookOpen} size={22} /> Course Lessons
                        </h4>
                        <Link
                          href={`/app/student/courses/${c.id}`}
                          className="adm-badge inline-flex items-center gap-[4px] rounded-full px-[10px] py-[4px] text-[11px] font-semibold text-primary hover:text-accent transition-[filter,box-shadow]"
                        >
                          Open full course <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                      <LessonsList lessons={c.lessons} />
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
