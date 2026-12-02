import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getServerSession, type Session } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isYmd } from "@/lib/report-period";

export const dynamic = "force-dynamic";

// A class record: what the teacher noted about one booked class on one day
// (ClassRecord). Read and written by the class's teacher, or an admin.

const MAX_LEN = 2000;
const TEXT_FIELDS = ["lessonCovered", "homeworkSet", "revision", "comment"] as const;

// The booking, when this user may write its records
async function ownBooking(session: Session | null, bookingSlotId: string) {
  const user = session?.user;
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) return { error: "Unauthorized", status: 401 };
  const booking = await prisma.bookingSlot.findUnique({
    where: { id: bookingSlotId },
    select: { id: true, teacherId: true, enrollment: { select: { studentId: true } } },
  });
  if (!booking) return { error: "Class not found", status: 404 };
  if (user.role === "TEACHER" && booking.teacherId !== user.id) return { error: "Not your class", status: 403 };
  return { booking };
}

// GET /api/class-records?bookingSlotId=…&date=YYYY-MM-DD
export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  const { searchParams } = new URL(req.url);
  const bookingSlotId = searchParams.get("bookingSlotId") ?? "";
  const date = searchParams.get("date");
  if (!bookingSlotId || !isYmd(date)) {
    return NextResponse.json({ error: "bookingSlotId and date (YYYY-MM-DD) required" }, { status: 400 });
  }
  const own = await ownBooking(session, bookingSlotId);
  if ("error" in own) return NextResponse.json({ error: own.error }, { status: own.status });

  const record = await prisma.classRecord.findUnique({
    where: { bookingSlotId_date: { bookingSlotId, date: new Date(`${date}T00:00:00.000Z`) } },
    select: {
      lessonCovered: true,
      homeworkStatus: true,
      homeworkSet: true,
      revision: true,
      comment: true,
      updatedAt: true,
    },
  });
  return NextResponse.json({ record });
}

// PUT /api/class-records — save (or, with every field empty, remove) a record
// body: { bookingSlotId, date, lessonCovered?, homeworkStatus?: "DONE" | "NOT_DONE" | null,
//         homeworkSet?, revision?, comment? }
// Only for a class marked Present or Late: an absent child had no lesson.
export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const bookingSlotId = typeof body?.bookingSlotId === "string" ? body.bookingSlotId : "";
  const date = typeof body?.date === "string" ? body.date : null;
  if (!bookingSlotId || !isYmd(date)) {
    return NextResponse.json({ error: "bookingSlotId and date (YYYY-MM-DD) required" }, { status: 400 });
  }
  const own = await ownBooking(session, bookingSlotId);
  if ("error" in own) return NextResponse.json({ error: own.error }, { status: own.status });

  const fields: Record<(typeof TEXT_FIELDS)[number], string | null> = {
    lessonCovered: null,
    homeworkSet: null,
    revision: null,
    comment: null,
  };
  for (const f of TEXT_FIELDS) {
    const v = body?.[f];
    if (v !== undefined && v !== null && typeof v !== "string") {
      return NextResponse.json({ error: `${f} must be text` }, { status: 400 });
    }
    const text = typeof v === "string" ? v.trim() : "";
    if (text.length > MAX_LEN) {
      return NextResponse.json({ error: `Keep each box under ${MAX_LEN} characters` }, { status: 400 });
    }
    fields[f] = text || null;
  }
  const hw = body?.homeworkStatus ?? null;
  if (hw !== null && hw !== "DONE" && hw !== "NOT_DONE") {
    return NextResponse.json({ error: "Invalid homework status" }, { status: 400 });
  }
  const homeworkStatus = hw as "DONE" | "NOT_DONE" | null;

  const day = new Date(`${date}T00:00:00.000Z`);
  const where = { bookingSlotId_date: { bookingSlotId, date: day } };

  // Nothing filled in: no record
  if (!homeworkStatus && Object.values(fields).every((v) => v === null)) {
    await prisma.classRecord.deleteMany({ where: { bookingSlotId, date: day } });
    revalidatePath("/app/teacher/attendance");
    return NextResponse.json({ record: null });
  }

  const mark = await prisma.bookingAttendance.findUnique({ where, select: { status: true } });
  if (!mark || mark.status === "ABSENT") {
    return NextResponse.json(
      { error: "Mark the class Present or Late first. An absent class has no record." },
      { status: 409 }
    );
  }

  // The class's teacher, also when an admin fills it in
  const data = { ...fields, homeworkStatus, teacherId: own.booking.teacherId };
  const record = await prisma.classRecord.upsert({
    where,
    update: data,
    create: { ...data, bookingSlotId, date: day, studentId: own.booking.enrollment.studentId },
    select: { lessonCovered: true, homeworkStatus: true, homeworkSet: true, revision: true, comment: true },
  });
  revalidatePath("/app/teacher/attendance");
  return NextResponse.json({ record });
}
