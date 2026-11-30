"use client";

import * as React from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarRange, Check, Clock, GraduationCap, Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { IconBadge } from "@/components/dashboard/icon-badge";
import {
  EnrollFormModal,
  type EnrollFormPrefill,
} from "@/components/student/enroll-form-modal";

type Course = {
  id: string;
  name: string;
  description: string | null;
  level: string;
  duration: string | null;
  price: number;
  classDuration: number;
  image: string | null;
  teacher: { id: string; name: string; image: string | null } | null;
  _count: { enrollments: number };
};

// Same helpers and banner chip as the admin's course cards
function levelLabel(level: string) {
  return level.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());
}
function money(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
const COVER_CHIP =
  "inline-flex items-center gap-[5px] rounded-full bg-white/15 px-[10px] py-[4px] text-[11px] font-semibold leading-[14px] text-white ring-1 ring-white/25 backdrop-blur-sm";

export function CatalogClient({
  courses,
  enrolledIds,
  prefill,
}: {
  courses: Course[];
  enrolledIds: string[];
  prefill: EnrollFormPrefill;
}) {
  const router = useRouter();
  const [openFor, setOpenFor] = React.useState<Course | null>(null);

  // Local set of "requested" courses so the button switches to "Request Sent"
  // immediately after submit (admin still has to convert it to a real
  // enrollment, so we don't add the courseId to `enrolledIds`).
  const [requested, setRequested] = React.useState<Set<string>>(new Set());
  const enrolledSet = new Set(enrolledIds);

  const allCoursesForDropdown = courses.map((c) => ({ id: c.id, name: c.name }));

  return (
    <>
      {/* As on the admin's Courses page: as many ~300px columns as fit, one on phones */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,290px),1fr))] gap-[16px]">
        {courses.map((c, i) => {
          const isEnrolled = enrolledSet.has(c.id);
          const isRequested = requested.has(c.id);
          return (
            <article
              key={c.id}
              // The admin's course card: banner, icon square across its edge, fee, teacher tile, figures
              className="adm-glass group flex flex-col overflow-hidden rounded-2xl border-[1px] border-border bg-card transition-all hover:-translate-y-0.5 hover:border-primary/40 stagger-item"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="adm-cover relative h-[88px] shrink-0 overflow-hidden bg-gradient-to-br from-primary via-accent to-primary">
                {c.image && (
                  <>
                    <Image
                      src={c.image}
                      alt=""
                      fill
                      sizes="(min-width: 640px) 33vw, 100vw"
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/20 to-black/40" />
                  </>
                )}
                <div className="relative z-[1] flex items-start justify-between gap-[8px] p-[12px]">
                  <span className={COVER_CHIP}>
                    <GraduationCap className="h-3 w-3" /> {levelLabel(c.level)}
                  </span>
                  {isEnrolled && (
                    <span className={COVER_CHIP}>
                      <Check className="h-3 w-3" /> Enrolled
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-1 flex-col px-[20px] pb-[20px]">
                <div className="flex items-end justify-between gap-[12px]">
                  <span className="adm-icon relative z-[1] -mt-[28px] grid h-[56px] w-[56px] shrink-0 place-items-center rounded-2xl border-[3px] !border-card bg-gradient-to-br from-primary to-accent text-primary-foreground shadow-md transition-transform duration-300 group-hover:-rotate-3 group-hover:scale-105">
                    <BookOpen className="h-6 w-6" />
                  </span>
                  <p className="whitespace-nowrap">
                    <span className="text-[24px] font-bold leading-[28px] tabular-nums">${money(c.price)}</span>
                    <span className="ml-[4px] text-[12px] font-medium leading-[16px] text-muted-foreground">/ month</span>
                  </p>
                </div>

                <h3 className="mt-[14px] truncate text-[17px] font-bold leading-[24px]" title={c.name}>
                  {c.name}
                </h3>
                <p className="mt-[4px] line-clamp-2 min-h-[38px] text-[12.5px] leading-[19px] text-muted-foreground">
                  {c.description?.trim() || <span className="italic opacity-[0.7]">No description added yet.</span>}
                </p>

                <div className="mt-[16px]">
                  {/* an uppercase p: the glass card gives it the navy eyebrow line */}
                  <p className="mb-[8px] text-[10px] font-bold uppercase leading-[14px] tracking-[0.1em] text-muted-foreground">
                    Teacher
                  </p>
                  {c.teacher ? (
                    <div className="adm-tile flex w-full items-center gap-[10px] rounded-xl border-[1px] border-border bg-background/60 px-[10px] py-[8px]">
                      <Avatar name={c.teacher.name} src={c.teacher.image} size={32} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-semibold leading-[18px]">{c.teacher.name}</span>
                        <span className="block truncate text-[11.5px] leading-[16px] text-muted-foreground">Lead teacher</span>
                      </span>
                    </div>
                  ) : (
                    <div className="adm-dashed flex w-full items-center gap-[10px] rounded-xl border-[1px] border-dashed border-border px-[10px] py-[8px]">
                      <IconBadge icon={Users} size={32} />
                      <span className="block text-[13px] font-semibold leading-[18px]">Teacher to be assigned</span>
                    </div>
                  )}
                </div>

                <div className="mt-auto pt-[16px]">
                  <div className="adm-tile grid grid-cols-3 divide-x divide-border rounded-xl border-[1px] border-border bg-background/60">
                    {[
                      { icon: Users, label: "Students", value: String(c._count.enrollments) },
                      { icon: Clock, label: "Per class", value: `${c.classDuration} min` },
                      { icon: CalendarRange, label: "Length", value: c.duration?.trim() || "—" },
                    ].map((s) => (
                      <div key={s.label} className="min-w-0 px-[6px] py-[10px] text-center">
                        <p className="truncate text-[15px] font-bold leading-[21px]" title={s.value}>
                          {s.value}
                        </p>
                        <span className="mt-[3px] inline-flex items-center gap-[5px] text-[11px] font-medium leading-[16px] text-muted-foreground">
                          <IconBadge icon={s.icon} size={16} /> {s.label}
                        </span>
                      </div>
                    ))}
                  </div>

                  {isEnrolled ? (
                    <button
                      disabled
                      className="mt-[12px] inline-flex w-full items-center justify-center gap-[6px] rounded-full border-[1px] border-emerald-500/30 bg-emerald-500/10 px-[16px] py-[9px] text-[13px] font-bold leading-[18px] text-emerald-600"
                    >
                      <Check className="h-4 w-4" /> Enrolled
                    </button>
                  ) : isRequested ? (
                    <button
                      disabled
                      className="mt-[12px] inline-flex w-full items-center justify-center gap-[6px] rounded-full border-[1px] border-[hsl(var(--gold))]/40 bg-[hsl(var(--gold)/0.15)] px-[16px] py-[9px] text-[13px] font-bold leading-[18px] text-amber-700"
                    >
                      <Check className="h-4 w-4" /> Request Sent
                    </button>
                  ) : (
                    <button
                      onClick={() => setOpenFor(c)}
                      className="mt-[12px] inline-flex w-full items-center justify-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[16px] py-[9px] text-[13px] font-semibold leading-[18px] text-primary-foreground shadow-md transition-all hover:-translate-y-px hover:shadow-[0_12px_24px_-10px_rgb(11_26_55/0.6)]"
                    >
                      Enroll
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {openFor && (
        <EnrollFormModal
          course={{ id: openFor.id, name: openFor.name }}
          courses={allCoursesForDropdown}
          prefill={prefill}
          onClose={() => setOpenFor(null)}
          onSubmitted={() => {
            const justEnrolled = openFor.id;
            setRequested((s) => new Set(s).add(justEnrolled));
            setOpenFor(null);
            router.refresh();
          }}
        />
      )}
    </>
  );
}
