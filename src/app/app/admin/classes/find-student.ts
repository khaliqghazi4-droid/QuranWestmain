import { prisma } from "@/lib/prisma";

// A schedule page's student: name, contact and photo, from the account or,
// for someone still on a free trial ("trial-<request id>"), from the trial
// request. Shared by the admin's and the teacher's student schedule pages.
export async function findStudent(studentKey: string) {
  if (studentKey.startsWith("trial-")) {
    const request = await prisma.enrollmentRequest.findUnique({
      where: { id: studentKey.slice("trial-".length) },
      select: { fullName: true, email: true, country: true },
    });
    return request && { name: request.fullName, email: request.email, country: request.country, image: null, trial: true };
  }
  const user = await prisma.user.findUnique({
    where: { id: studentKey },
    select: { name: true, email: true, country: true, image: true, role: true },
  });
  return user?.role === "STUDENT" ? { ...user, trial: false } : null;
}
