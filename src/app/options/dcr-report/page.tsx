"use client";

// HR Options > DCR Report (Dec 2026) - the same DCR reports as Admin > Activity Reports > DCR
// (same backend endpoints, so both portals always show the same numbers). Admin keeps its own copy.
import { Suspense, useState } from "react";
import { OptionsNav } from "@/components/OptionsNav";
import { DcrViewWorkspace, DcrStatusReport } from "@/components/dcr-reports/dcr-report-panels";
import { DcrNotApprovedReport, DcrNotSubmittedReport, DcrCountModewiseReport, DcrRejectApproveReport, DcrTimeStatusReport, DcrCheckinCheckoutReport } from "@/components/dcr-reports/dcr-report-panels-2";

const TABS = [
  { key: "view", label: "View", el: () => <Suspense fallback={<p className="text-sm text-gray-400">Loading...</p>}><DcrViewWorkspace /></Suspense> },
  { key: "status", label: "Status", el: () => <DcrStatusReport /> },
  { key: "not-approved", label: "Not Approved", el: () => <DcrNotApprovedReport /> },
  { key: "not-submitted", label: "Not Submitted", el: () => <DcrNotSubmittedReport /> },
  { key: "count-modewise", label: "Count Modewise", el: () => <DcrCountModewiseReport /> },
  { key: "approve-reject", label: "Approve / Reject", el: () => <DcrRejectApproveReport /> },
  { key: "time-status", label: "Time Status", el: () => <DcrTimeStatusReport /> },
  { key: "checkin-checkout", label: "Check-in / Check-out", el: () => <DcrCheckinCheckoutReport /> }
] as const;


// Admin design names used by the copied DCR screens, mapped to the HR look (only inside .hr-dcr).
const DCR_CSS = `
.hr-dcr { --ink:#111827; --muted:#6b7280; --panel:#ffffff; --border:#e5e7eb; color:#111827; font-size:14px; }
.hr-dcr .text-text-primary { color:#111827; } .hr-dcr .text-text-muted, .hr-dcr .text-text-secondary { color:#6b7280; }
.hr-dcr .text-status-danger { color:#dc2626; } .hr-dcr .text-status-warning { color:#b45309; } .hr-dcr .text-status-success { color:#047857; }
.hr-dcr .border-border-subtle { border-color:#e5e7eb; }
.hr-dcr .bg-surface-card, .hr-dcr .bg-surface-canvas { background:#ffffff; } .hr-dcr .bg-surface-subtle { background:#f9fafb; }
.hr-dcr .bg-brand-primary-subtle { background:#fff7ed; } .hr-dcr thead.bg-brand-primary-subtle th { color:#9a3412; font-weight:600; font-size:12px; text-transform:uppercase; letter-spacing:.03em; white-space:nowrap; }
.hr-dcr .bg-primary { background:#ea580c; } .hr-dcr .hover\\:bg-brand-primary-hover:hover { background:#c2410c; } .hr-dcr .text-on-primary { color:#fff; }
.hr-dcr .font-label-sm, .hr-dcr .text-label-sm { font-size:12px; line-height:16px; font-weight:600; color:#6b7280; text-transform:uppercase; letter-spacing:.04em; }
.hr-dcr .font-label-md, .hr-dcr .text-label-md { font-size:13px; line-height:18px; font-weight:600; }
.hr-dcr .font-body-sm, .hr-dcr .text-body-sm { font-size:13px; line-height:18px; } .hr-dcr .font-body-md, .hr-dcr .text-body-md { font-size:14px; line-height:20px; }
.hr-dcr .font-headline-sm, .hr-dcr .text-headline-sm { font-size:16px; line-height:22px; font-weight:700; }
.hr-dcr .font-table-cell, .hr-dcr .text-table-cell { font-size:13px; line-height:18px; }
.hr-dcr table { border-collapse:collapse; } .hr-dcr tbody tr:nth-child(even) { background:#fafafa; } .hr-dcr tbody tr:hover { background:#fff7ed; }
.hr-dcr .input { width:100%; height:40px !important; padding:0 12px; border:1px solid #d1d5db; border-radius:6px; background:#fff; font-size:13px; color:#111827; min-width:170px; }
.hr-dcr .input:hover { border-color:#fb923c; }
.hr-dcr input[type=date], .hr-dcr input[type=month], .hr-dcr input[type=text], .hr-dcr input[type=number] { height:40px; padding:0 10px; border:1px solid #d1d5db; border-radius:6px; background:#fff; font-size:13px; }
.hr-dcr input[type=radio], .hr-dcr input[type=checkbox] { accent-color:#ea580c; width:15px; height:15px; }
.hr-dcr label:has(> input[type=radio]) { cursor:pointer; }
.hr-dcr label.rounded.border:has(> input[type=radio]:checked) { border-color:#ea580c; background:#fff7ed; color:#9a3412; font-weight:600; }
.hr-dcr button.bg-primary { height:40px; padding:0 22px; border-radius:8px; font-weight:600; }
.hr-dcr .shadow-sm { box-shadow:none; }
.hr-dcr .rounded-xl.p-5 { padding:0; }
`;

export default function HrDcrReportPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("view");
  const cur = TABS.find((t) => t.key === tab) ?? TABS[0];
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Options · Activity Reports</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">DCR Report</h1>
        <p className="text-on-surface-variant mt-0.5">Daily Call Report - the same reports as Admin &gt; Activity Reports &gt; DCR.</p>
      </section>
      <OptionsNav />
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className="h-9 px-4 rounded-lg text-sm font-semibold border transition-colors"
            style={tab === t.key ? { background: "#ea580c", borderColor: "#ea580c", color: "#fff" } : { background: "#fff", borderColor: "#e5e7eb", color: "#374151" }}>
            {t.label}
          </button>
        ))}
      </div>
      <style>{DCR_CSS}</style>
      <div className="hr-dcr bg-white rounded-xl border border-gray-200 shadow-sm p-5 overflow-x-auto">{cur.el()}</div>
    </div>
  );
}
