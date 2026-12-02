import { markMissedClassesAbsent } from "@/lib/auto-absent";
import { runScheduledReports } from "@/lib/report-emails";

// Called by Vercel Cron every day at 8 PM PKT (vercel.json, 15:00 UTC):
// 1. marks Absent every booked class nobody marked within 24 hours of its
//    end (src/lib/auto-absent.ts; the pages also do this when they load);
// 2. on Mondays emails last week's reports, on the 1st last month's, when
//    automatic sending is on (src/lib/report-emails.ts).
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization");
  if (process.env.CRON_SECRET && authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const start = Date.now();
  const marked = await markMissedClassesAbsent();
  const reports = await runScheduledReports();
  return Response.json({ ok: true, marked, reports, ms: Date.now() - start, ts: new Date().toISOString() });
}
