import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// PUT /api/admin/students/:id/parent-emails — body: { emails: string[] } (up to 2)
// Where the student's report emails also go
export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!isAdminSession(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as { emails?: unknown } | null;
  if (!body || !Array.isArray(body.emails)) {
    return NextResponse.json({ error: "emails must be a list" }, { status: 400 });
  }
  const emails = Array.from(
    new Set(
      body.emails
        .filter((x): x is string => typeof x === "string")
        .map((x) => x.trim().toLowerCase())
        .filter(Boolean)
    )
  );
  if (emails.length > 2) return NextResponse.json({ error: "Up to two parent emails" }, { status: 400 });
  const bad = emails.find((x) => !EMAIL_RE.test(x));
  if (bad) return NextResponse.json({ error: `"${bad}" is not an email address` }, { status: 400 });

  const student = await prisma.user.findUnique({ where: { id: params.id }, select: { role: true } });
  if (student?.role !== "STUDENT") return NextResponse.json({ error: "Student not found" }, { status: 404 });

  const updated = await prisma.user.update({
    where: { id: params.id },
    data: { parentEmails: emails },
    select: { parentEmails: true },
  });
  return NextResponse.json(updated);
}
