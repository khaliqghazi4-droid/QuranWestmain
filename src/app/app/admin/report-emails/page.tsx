import { ReportEmailsHeader } from "./shell";
import { ReportEmailsManager } from "./report-emails-manager";

export const dynamic = "force-dynamic";

// Weekly and monthly report emails: who gets the report for a period and
// who is skipped, preview, dry run, send, resend, parent emails, settings
// and the recent sends. The data loads in the browser (it changes with
// every send).
export default function AdminReportEmailsPage() {
  return (
    // adm-night: the black-and-gold dark mode (globals.css), page by page
    <div className="adm-night space-y-6">
      <ReportEmailsHeader />
      <ReportEmailsManager />
    </div>
  );
}
