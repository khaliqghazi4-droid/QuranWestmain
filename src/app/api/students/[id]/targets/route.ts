import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { staffCanSeeStudent } from "@/lib/teacher-students";
import { parseTargetInput, TARGET_SELECT, toTargetJson } from "@/lib/targets";

export const dynamic = "force-dynamic";

// GET /api/students/[id]/targets — the student's targets, open ones first
// (admins, and the student's teachers). `canEdit`: the teacher who set it, or an admin.
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!(await staffCanSeeStudent(session?.user, params.id))) {
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  }
  const rows = await prisma.studentTarget.findMany({
    where: { studentId: params.id },
    select: TARGET_SELECT,
    orderBy: [{ createdAt: "desc" }],
  });
  return NextResponse.json({ targets: rows.map((t) => toTargetJson(t, session!.user)) });
}

// POST /api/students/[id]/targets — body: { title, detail?, dueDate?: "YYYY-MM-DD" | null }
export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!(await staffCanSeeStudent(session?.user, params.id))) {
    return NextResponse.json({ error: "Not your student" }, { status: 403 });
  }
  const input = parseTargetInput(await req.json().catch(() => null), true);
  if ("error" in input) return NextResponse.json({ error: input.error }, { status: 400 });

  const target = await prisma.studentTarget.create({
    data: {
      studentId: params.id,
      setById: session!.user.id,
      title: input.title!,
      detail: input.detail ?? null,
      dueDate: input.dueDate ?? null,
    },
    select: TARGET_SELECT,
  });
  return NextResponse.json({ target: toTargetJson(target, session!.user) }, { status: 201 });
}
