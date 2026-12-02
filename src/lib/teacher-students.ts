import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

// The enrollments a teacher teaches: the course's lead teacher, the
// enrollment's own teacher, or the teacher of one of its booked classes.
// Shared by the hifz marks, the report API and the teacher's Reports page.
export function taughtBy(teacherId: string): Prisma.EnrollmentWhereInput {
  return {
    OR: [{ course: { teacherId } }, { teacherId }, { bookings: { some: { teacherId } } }],
  };
}

// Admins: any student. Teachers: the students they teach. Everyone else: no.
// For the report, weekly report and targets APIs.
export async function staffCanSeeStudent(
  user: { id: string; role: string } | undefined,
  studentId: string
): Promise<boolean> {
  if (!user) return false;
  if (user.role === "ADMIN") return true;
  return user.role === "TEACHER" && (await teachesStudent(user.id, studentId));
}

// May this teacher see this student's hifz and report? Yes when they teach them.
export async function teachesStudent(teacherId: string, studentId: string) {
  const link = await prisma.enrollment.findFirst({
    where: { studentId, ...taughtBy(teacherId) },
    select: { id: true },
  });
  return !!link;
}
