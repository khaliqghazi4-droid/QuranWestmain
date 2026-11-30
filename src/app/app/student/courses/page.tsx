import Link from "next/link";
import { getStudentViewer } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader } from "@/components/dashboard/page-header";
import { BookMarked, BookOpen } from "lucide-react";
import { CoursesList } from "./courses-list";

export const revalidate = 30;

export default async function StudentCourses() {
  const viewer = await getStudentViewer();
  if (!viewer) return null;

  // Load enrollments + the published lessons for each enrolled course (with
  // the student's per-lesson completion flag) so the My Courses page can
  // expand each course inline into its full lesson list — no extra
  // navigation to /courses/[id] needed.
  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: viewer.id },
    include: {
      course: {
        include: {
          teacher: { select: { id: true, name: true } },
          lessons: {
            where: { isPublished: true },
            orderBy: { order: "asc" },
            include: {
              completions: {
                where: { studentId: viewer.id },
                select: { id: true },
              },
            },
          },
        },
      },
    },
    orderBy: { startedAt: "desc" },
  });

  return (
    <div className="space-y-3">
      <PageHeader
        title="My Courses"
        description={
          enrollments.length === 0
            ? "Browse the catalog and enroll in your first course"
            : `${enrollments.length} enrolled · Click a course to see its lessons`
        }
        action={
          <Link
            href="/app/student/catalog"
            // Same as the admin's "Add Course" button
            className="inline-flex items-center gap-[8px] rounded-full bg-gradient-to-r from-primary to-accent px-[18px] py-[10px] text-[13.5px] font-semibold leading-[18px] text-primary-foreground shadow-md transition-all hover:-translate-y-px hover:shadow-[0_12px_24px_-10px_rgb(11_26_55/0.6)]"
          >
            <BookMarked className="h-4 w-4" /> Browse Catalog
          </Link>
        }
      />

      {enrollments.length === 0 ? (
        <div className="adm-glass rounded-xl border border-border bg-card px-[16px] py-[40px] text-center">
          <div className="adm-icon mx-auto grid h-12 w-12 place-items-center rounded-lg bg-primary/10 text-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="mt-[12px] text-[15px] font-bold">No courses yet</h3>
          <p className="mt-[4px] text-[12px] text-muted-foreground">
            Explore our course catalog and enroll to start learning
          </p>
          <Link
            href="/app/student/catalog"
            className="adm-badge mt-[14px] inline-flex items-center gap-[6px] rounded-full px-[14px] py-[6px] text-[12px] font-semibold text-primary hover:text-accent transition-[filter,box-shadow]"
          >
            Browse Catalog
          </Link>
        </div>
      ) : (
        <CoursesList
          enrollments={enrollments.map((e) => ({
            id: e.id,
            progress: e.progress,
            course: {
              id: e.course.id,
              name: e.course.name,
              image: e.course.image,
              level: e.course.level,
              duration: e.course.duration,
              classDuration: e.course.classDuration,
              teacherName: e.course.teacher?.name ?? null,
              lessons: e.course.lessons.map((l) => ({
                id: l.id,
                title: l.title,
                description: l.description,
                content: l.content,
                videoUrl: l.videoUrl,
                audioUrl: l.audioUrl,
                fileUrl: l.fileUrl,
                duration: l.duration,
                order: l.order,
                completed: l.completions.length > 0,
              })),
            },
          }))}
        />
      )}
    </div>
  );
}
