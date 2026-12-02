import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions, isAdminSession } from "@/lib/auth";
import { isYmd } from "@/lib/report-period";
import { runReports } from "@/lib/report-emails";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/admin/report-emails/send
// body: { kind: "week" | "month", date: "YYYY-MM-DD", studentId?, force?, dryRun? }
// Everyone due (or one student, or a dry run that sends nothing). Reports
// already sent for the period are skipped unless `force` (a resend).
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!isAdminSession(session)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const kind = body?.kind === "month" ? "month" : body?.kind === "week" ? "week" : null;
  const date = typeof body?.date === "string" ? body.date : null;
  if (!kind || !isYmd(date)) return NextResponse.json({ error: "kind and date are required" }, { status: 400 });
  const studentId = typeof body?.studentId === "string" && body.studentId ? body.studentId : undefined;

  try {
    const result = await runReports({
      kind,
      periodStart: date,
      trigger: studentId ? "single" : "manual",
      by: { id: session!.user.id, name: session!.user.name ?? "Admin" },
      studentId,
      force: body?.force === true,
      dryRun: body?.dryRun === true,
    });
    if ("busy" in result) {
      return NextResponse.json(
        { error: `Reports are already being sent by ${result.busy}. Try again in a minute.` },
        { status: 409 }
      );
    }
    return NextResponse.json(result);
  } catch (e) {
    console.error("report send failed:", e);
    return NextResponse.json({ error: e instanceof Error ? e.message : "Sending failed" }, { status: 500 });
  }
}
