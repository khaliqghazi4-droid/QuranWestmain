import { NextResponse } from "next/server";
import { getServerSession, type Session } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseTargetInput, TARGET_SELECT, toTargetJson } from "@/lib/targets";

export const dynamic = "force-dynamic";

// One target: changed or removed by the teacher who set it, or an admin
async function editable(session: Session | null, id: string) {
  const user = session?.user;
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) return { error: "Unauthorized", status: 401 };
  const target = await prisma.studentTarget.findUnique({ where: { id }, select: { setById: true, status: true } });
  if (!target) return { error: "Target not found", status: 404 };
  if (user.role === "TEACHER" && target.setById !== user.id) {
    return { error: "Only the teacher who set this target can change it", status: 403 };
  }
  return { target };
}

// PATCH /api/targets/[id] — body: any of { title, detail, dueDate, status }.
// Completed / Not completed stamps closedAt (the weekly report counts it in
// that week); back to Pending clears it.
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const check = await editable(session, params.id);
  if ("error" in check) return NextResponse.json({ error: check.error }, { status: check.status });

  const input = parseTargetInput(await req.json().catch(() => null), false);
  if ("error" in input) return NextResponse.json({ error: input.error }, { status: 400 });

  const statusChanged = input.status !== undefined && input.status !== check.target.status;
  const target = await prisma.studentTarget.update({
    where: { id: params.id },
    data: {
      ...input,
      ...(statusChanged ? { closedAt: input.status === "PENDING" ? null : new Date() } : {}),
    },
    select: TARGET_SELECT,
  });
  return NextResponse.json({ target: toTargetJson(target, session!.user) });
}

// DELETE /api/targets/[id]
export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const check = await editable(session, params.id);
  if ("error" in check) return NextResponse.json({ error: check.error }, { status: check.status });
  await prisma.studentTarget.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
