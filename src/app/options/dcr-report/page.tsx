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
      <div className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md overflow-x-auto">{cur.el()}</div>
    </div>
  );
}
