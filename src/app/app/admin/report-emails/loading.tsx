import { ReportEmailsHeader, ReportEmailsShell } from "./shell";

export default function ReportEmailsLoading() {
  return (
    // adm-night: the page's black-and-gold dark mode, also while it loads
    <div className="adm-night space-y-6">
      <ReportEmailsHeader />
      <ReportEmailsShell />
    </div>
  );
}
