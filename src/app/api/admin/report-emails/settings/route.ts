import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

// PUT /api/admin/report-emails/settings
// body: { autoSend?, skipEmpty?, includeParents?, opening?, closing? }
// (opening / closing: text, or empty for the default wording)
export async function PUT(req: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminSession(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const data: { autoSend?: boolean; skipEmpty?: boolean; includeParents?: boolean; opening?: string | null; closing?: string | null } =
    {};
  for (const k of ["autoSend", "skipEmpty", "includeParents"] as const) {
    if (body[k] === undefined) continue;
    if (typeof body[k] !== "boolean") return NextResponse.json({ error: `${k} must be true or false` }, { status: 400 });
    data[k] = body[k] as boolean;
  }
  for (const k of ["opening", "closing"] as const) {
    if (body[k] === undefined) continue;
    if (body[k] !== null && typeof body[k] !== "string") return NextResponse.json({ error: `${k} must be text` }, { status: 400 });
    const text = ((body[k] as string | null) ?? "").trim();
    if (text.length > 1000) return NextResponse.json({ error: "Keep each paragraph under 1000 characters" }, { status: 400 });
    data[k] = text || null;
  }

  const settings = await prisma.reportEmailSettings.upsert({
    where: { id: "default" },
    update: data,
    create: { id: "default", ...data },
  });
  return NextResponse.json({ settings });
}
