import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SURAH_COUNT } from "@/lib/surahs";

export const dynamic = "force-dynamic";

// May this teacher see and mark this student's hifz? Yes when they teach
// them: the course's lead teacher, the enrollment's teacher, or the teacher
// of one of their booked classes.
async function teachesStudent(teacherId: string, studentId: string) {
  const link = await prisma.enrollment.findFirst({
    where: {
      studentId,
      OR: [
        { course: { teacherId } },
        { teacherId },
        { bookings: { some: { teacherId } } },
      ],
    },
    select: { id: true },
  });
  return !!link;
}

// GET /api/students/[id]/hifz — the student's surah list
// (admins, the student's teachers, and the student themself)
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const allowed =
    user.role === "ADMIN" ||
    (user.role === "STUDENT" && user.id === params.id) ||
    (user.role === "TEACHER" && (await teachesStudent(user.id, params.id)));
  if (!allowed) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const rows = await prisma.surahProgress.findMany({
    where: { studentId: params.id },
    select: { surah: true, status: true, memorizedAt: true },
    orderBy: { surah: "asc" },
  });
  return NextResponse.json({
    surahs: rows.map((r) => ({ ...r, memorizedAt: r.memorizedAt?.toISOString() ?? null })),
  });
}

// PUT /api/students/[id]/hifz — set one surah
// body: { surah: 1–114, status: "LEARNING" | "MEMORIZED" | null }  (null = not started)
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (user.role === "TEACHER" && !(await teachesStudent(user.id, params.id))) {
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  }

  let body: { surah?: unknown; status?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const surah = Number(body.surah);
  const status = body.status;
  if (!Number.isInteger(surah) || surah < 1 || surah > SURAH_COUNT) {
    return NextResponse.json({ error: `surah must be 1–${SURAH_COUNT}` }, { status: 400 });
  }
  if (status !== null && status !== "LEARNING" && status !== "MEMORIZED") {
    return NextResponse.json({ error: "status must be LEARNING, MEMORIZED or null" }, { status: 400 });
  }

  const student = await prisma.user.findUnique({ where: { id: params.id }, select: { role: true } });
  if (student?.role !== "STUDENT") {
    return NextResponse.json({ error: "Student not found" }, { status: 404 });
  }

  try {
    if (status === null) {
      await prisma.surahProgress.deleteMany({ where: { studentId: params.id, surah } });
    } else {
      const existing = await prisma.surahProgress.findUnique({
        where: { studentId_surah: { studentId: params.id, surah } },
        select: { status: true, memorizedAt: true },
      });
      // Keep the first memorized date; clear it if moved back to learning
      const memorizedAt =
        status === "MEMORIZED" ? (existing?.status === "MEMORIZED" ? existing.memorizedAt : new Date()) : null;
      await prisma.surahProgress.upsert({
        where: { studentId_surah: { studentId: params.id, surah } },
        update: { status, memorizedAt, markedById: user.id },
        create: { studentId: params.id, surah, status, memorizedAt, markedById: user.id },
      });
    }
  } catch (e) {
    console.error("[hifz] save failed", e);
    return NextResponse.json({ error: "Couldn't save. Try again." }, { status: 500 });
  }

  revalidatePath("/app/student/progress");
  return NextResponse.json({ ok: true });
}
