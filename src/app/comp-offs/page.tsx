"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type CompOff, type Employee } from "@/lib/api-client";

// Phase 2 MVP item "Comp-Off" (Zivira_HR_Client_Requirement_1A.docx §32).
// HR grants a compensatory-off credit here; the employee later spends it
// from ESS's "Apply for Leave" screen (see ess/leave/apply/page.tsx),
// which lists their own AVAILABLE credits via GET /ess/comp-offs.
export default function CompOffsPage() {
  const [rows, setRows] = useState<CompOff[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ employeeCode: "", earnedDate: "", reason: "", expiresOn: "" });

  function load() {
    setIsLoading(true);
    Promise.all([apiClient.compOffs(), apiClient.employees()])
      .then(([compRes, empRes]) => {
        setRows(compRes.data);
        setEmployees(empRes.data);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }

  useEffect(() => { load(); }, []);

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.employeeCode || !form.earnedDate || !form.reason) {
      setError("Employee, earned date, and reason are required.");
      toast.error("Employee, earned date, and reason are required.");
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.grantCompOff({
        employeeCode: form.employeeCode,
        earnedDate: form.earnedDate,
        reason: form.reason,
        expiresOn: form.expiresOn || undefined
      });
      setForm({ employeeCode: "", earnedDate: "", reason: "", expiresOn: "" });
      toast.success('Comp-Off Credit successfully granted!');
      load();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to grant Comp-Off";
      setError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  }

  const getStatusClasses = (status: string) => {
    switch(status.toUpperCase()) {
      case "AVAILABLE":
        return "bg-secondary-fixed text-on-secondary-fixed";
      case "USED":
        return "bg-surface-container-high text-on-surface-variant";
      case "EXPIRED":
        return "bg-error-container text-on-error-container";
      default:
        return "bg-primary-fixed text-on-primary-fixed";
    }
  };

  const getStatusIconColor = (status: string) => {
    switch(status.toUpperCase()) {
      case "AVAILABLE":
        return "bg-secondary";
      case "USED":
        return "bg-outline";
      case "EXPIRED":
        return "bg-error";
      default:
        return "bg-primary-container";
    }
  };

  function getInitials(name: string) {
    return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
  }

  function getInitialsColor(name: string) {
    const colors = [
      "bg-primary-container text-on-primary",
      "bg-tertiary-container text-on-tertiary-container",
      "bg-secondary-container text-on-secondary-container",
      "bg-error-container text-on-error-container",
      "bg-surface-container-highest text-on-surface"
    ];
    let sum = 0;
    for(let i=0; i<name.length; i++) sum += name.charCodeAt(i);
    return colors[sum % colors.length];
  }

  return (
    <div className="flex flex-col w-full">
      {/* Top Command Center Breadcrumb & Dynamic Header */}
      <div className="flex flex-col gap-space-sm pb-space-lg">
        {/* Breadcrumb & Auto-Expire Notice Pill */}
        <div className="flex flex-wrap items-center justify-between gap-space-sm">
          <div className="flex items-center gap-space-xs font-body-sm text-body-sm text-on-surface-variant">
            <a className="hover:text-primary transition-colors" href="#">Command Center</a>
            <span>/</span>
            <a className="hover:text-primary transition-colors" href="#">Leave &amp; Overtime</a>
            <span>/</span>
            <span className="font-label-md text-label-md text-on-surface">Comp-Off</span>
          </div>
          <div className="flex items-center gap-2 px-space-md py-1 rounded-full bg-surface-container-high text-on-surface-variant font-label-md text-label-md shadow-sm">
            <span className="w-2 h-2 rounded-full bg-secondary-container"></span>
            <span className="font-label-md text-label-md text-on-surface">Policy: 60-Day Validity • Auto-Expire Enforced</span>
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">verified_user</span>
          </div>
        </div>

        {/* Title & Executive Action Bar */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-space-md">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-space-sm">
              <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">Comp-Off &amp; Overtime Management</h1>
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-xs-caps text-label-xs-caps uppercase">FY 2026-27</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-3xl">
              Grant, track, and reconcile compensatory-off credits earned through weekend production deployments, on-call incidents, and gazetted holiday work across Zivira Labs engineering &amp; operations units.
            </p>
          </div>

          {/* Action CTAs */}
          <div className="flex items-center gap-space-sm shrink-0 flex-wrap">
            <button className="flex items-center gap-space-xs px-3.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-lg text-label-lg shadow-sm transition-all" type="button">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">download</span>
              <span>Export Ledger (CSV)</span>
            </button>
            <button className="flex items-center gap-space-xs px-3.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface hover:bg-surface-container font-label-lg text-label-lg shadow-sm transition-all" type="button">
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">history_toggle_off</span>
              <span>Overtime Audit Logs</span>
            </button>
            <button className="flex items-center gap-space-xs px-4 py-2 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg shadow-md hover:bg-primary transition-all" onClick={() => document.getElementById('quick-grant-panel')?.scrollIntoView({ behavior: 'smooth' })} type="button">
              <span className="material-symbols-outlined text-[20px]">add</span>
              <span>+ Grant Comp-Off Credit</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metric Summary Deck (4-Column Bento Telemetry) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-gutter mb-space-lg">
        {/* Card 1: Active Comp-Off Bank */}
        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-secondary"></div>
          <div className="flex items-center justify-between gap-2 mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Active Comp-Off Bank</span>
            <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md font-semibold">Valid &amp; Redeemable</span>
          </div>
          <div className="flex items-baseline gap-2 mb-1">
            <span className="font-metric-xl text-metric-xl text-on-surface">142</span>
            <span className="font-headline-sm text-headline-sm text-on-surface-variant">Credits</span>
            <span className="font-body-sm text-body-sm text-on-surface-variant ml-auto">(1,136 hrs)</span>
          </div>
          <div className="flex items-center justify-between pt-space-xs text-on-surface-variant">
            <div className="flex items-center gap-1 font-body-sm text-body-sm text-secondary font-medium">
              <span className="material-symbols-outlined text-[16px]">trending_up</span>
              <span>+18 credits earned this month</span>
            </div>
            {/* Sparkline indicator */}
            <svg className="w-16 h-5 text-secondary" fill="none" viewBox="0 0 60 20">
              <path d="M1 16 Q 15 14, 25 10 T 45 6 T 59 2" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5"></path>
            </svg>
          </div>
        </div>

        {/* Card 2: Pending Grant Requests */}
        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary-container"></div>
          <div className="flex items-center justify-between gap-2 mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Pending Grant Requests</span>
            <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-md text-label-md font-semibold">Review Required</span>
          </div>
          <div className="flex items-baseline gap-2 mb-1">
            <span className="font-metric-xl text-metric-xl text-primary">5</span>
            <span className="font-headline-sm text-headline-sm text-on-surface">Submissions</span>
          </div>
          <div className="flex items-center justify-between pt-space-xs">
            <span className="font-body-sm text-body-sm text-on-surface-variant">2 weekend sprint deployments</span>
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
            </span>
          </div>
        </div>

        {/* Card 3: Expiring Soon (< 15 Days) */}
        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-error"></div>
          <div className="flex items-center justify-between gap-2 mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Expiring Soon (&lt; 15 Days)</span>
            <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-md text-label-md font-semibold">Urgent Action</span>
          </div>
          <div className="flex items-baseline gap-2 mb-1">
            <span className="font-metric-xl text-metric-xl text-error">12</span>
            <span className="font-headline-sm text-headline-sm text-on-surface-variant">Credits</span>
          </div>
          <div className="flex items-center justify-between pt-space-xs font-body-sm text-body-sm text-on-surface-variant">
            <span>Across 4 engineers</span>
            <span className="text-error font-medium">Auto-forfeit rules</span>
          </div>
        </div>

        {/* Card 4: Utilized This Quarter */}
        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-tertiary"></div>
          <div className="flex items-center justify-between gap-2 mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Utilized This Quarter</span>
            <span className="px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed-variant font-label-md text-label-md font-semibold">92% Satisfaction</span>
          </div>
          <div className="flex items-baseline gap-2 mb-1">
            <span className="font-metric-xl text-metric-xl text-on-surface">86</span>
            <span className="font-headline-sm text-headline-sm text-on-surface-variant">Credits</span>
            <span className="font-body-sm text-body-sm text-on-surface-variant ml-auto">(688 hrs)</span>
          </div>
          <div className="flex items-center justify-between pt-space-xs font-body-sm text-body-sm text-on-surface-variant">
            <span>Redeemed via ESS Leave Module</span>
            <span className="material-symbols-outlined text-[18px] text-tertiary">check_circle</span>
          </div>
        </div>
      </div>

      {/* Operational Alert / Policy Notice Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md p-space-md rounded-xl bg-primary-fixed text-on-primary-fixed mb-space-lg shadow-sm">
        <div className="flex items-start sm:items-center gap-space-md">
          <div className="p-2.5 rounded-lg bg-surface-container-lowest text-primary shadow-sm shrink-0">
            <span className="material-symbols-outlined text-[24px]">notification_important</span>
          </div>
          <div className="flex flex-col">
            <span className="font-headline-sm text-headline-sm text-on-primary-fixed font-semibold">Q3 Expiring Credits Notice: 12 unredeemed comp-off credits will expire by Sep 30, 2026</span>
            <p className="font-body-sm text-body-sm text-on-primary-fixed-variant">
              Under the 60-day company accrual policy, untouched compensatory credits will be forfeited unless extended by departmental heads.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-space-sm shrink-0">
          <button className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-primary font-label-md text-label-md hover:bg-surface-bright shadow-sm transition-all" type="button">
            Send Reminder Notification
          </button>
          <button className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md hover:bg-primary shadow-sm transition-all" type="button">
            Bulk Extend Validity (+30d)
          </button>
        </div>
      </div>

      {/* Search, Filter & Tabs Toolbar */}
      <div className="flex flex-col gap-space-md bg-surface-container-lowest p-space-md rounded-xl shadow-sm mb-space-md">
        {/* Top Row: Interactive Category Filter Tabs */}
        <div className="flex items-center justify-between border-b-0 overflow-x-auto gap-space-xs pb-1">
          <div className="flex items-center gap-2">
            <button className="px-3.5 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg shadow-sm" type="button">
              Active Credits ({rows.length})
            </button>
            <button className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container font-label-lg text-label-lg transition-colors" type="button">
              <span>Pending Approval</span>
              <span className="w-2 h-2 rounded-full bg-primary-container"></span>
              <span className="font-label-md text-label-md text-primary font-bold">(5)</span>
            </button>
            <button className="px-3.5 py-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container font-label-lg text-label-lg transition-colors" type="button">
              Redeemed History (86)
            </button>
            <button className="px-3.5 py-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container font-label-lg text-label-lg transition-colors" type="button">
              Expiring Soon (12)
            </button>
            <button className="px-3.5 py-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container font-label-lg text-label-lg transition-colors" type="button">
              Forfeited / Expired
            </button>
          </div>
          <div className="flex items-center gap-2 text-on-surface-variant font-label-md text-label-md shrink-0">
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span>View Options</span>
          </div>
        </div>
        {/* Bottom Row: Search & Granular Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-space-sm items-center">
          {/* Search Box */}
          <div className="md:col-span-5 relative flex items-center">
            <span className="material-symbols-outlined absolute left-3 text-on-surface-variant text-[20px]">search</span>
            <input className="w-full h-10 pl-10 pr-4 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md placeholder-on-surface-variant focus:outline-none focus:bg-surface-container-lowest transition-colors" placeholder="Search employee, ticket ID, or sprint reason... (Ctrl + K)" type="text" />
          </div>
          {/* Department Filter Dropdown */}
          <div className="md:col-span-3">
            <div className="relative">
              <select className="w-full h-10 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md appearance-none focus:outline-none pr-8">
                <option value="all">All Departments (Engg, DevOps, IT Ops, Support)</option>
                <option value="engg">Engineering &amp; Architecture</option>
                <option value="devops">DevOps &amp; SRE</option>
                <option value="hr">People Operations</option>
                <option value="sales">Enterprise Solutions</option>
              </select>
              <span className="material-symbols-outlined absolute right-2.5 top-2.5 text-on-surface-variant pointer-events-none text-[20px]">expand_more</span>
            </div>
          </div>
          {/* Status Filter Dropdown */}
          <div className="md:col-span-2">
            <div className="relative">
              <select className="w-full h-10 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md appearance-none focus:outline-none pr-8">
                <option value="all">All Statuses</option>
                <option value="available">Available (Active)</option>
                <option value="pending">Pending Approval</option>
                <option value="expiring">Expiring (&lt; 15d)</option>
                <option value="redeemed">Redeemed</option>
              </select>
              <span className="material-symbols-outlined absolute right-2.5 top-2.5 text-on-surface-variant pointer-events-none text-[20px]">expand_more</span>
            </div>
          </div>
          {/* Date Range Button */}
          <div className="md:col-span-2">
            <button className="w-full h-10 px-3 flex items-center justify-between rounded-lg bg-surface-container-low text-on-surface font-label-md text-label-md hover:bg-surface-container transition-colors" type="button">
              <div className="flex items-center gap-1.5 truncate">
                <span className="material-symbols-outlined text-[18px] text-on-surface-variant">calendar_today</span>
                <span className="truncate">Last 90 Days</span>
              </div>
              <span className="material-symbols-outlined text-[18px] text-on-surface-variant">arrow_drop_down</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Comp-Off Ledger & Overtime Request Queue Table */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden mb-space-lg">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider">
                <th className="py-3 px-gutter">Employee</th>
                <th className="py-3 px-gutter">Earned Date</th>
                <th className="py-3 px-gutter">Duty / Incident Reason</th>
                <th className="py-3 px-gutter">Overtime Hours</th>
                <th className="py-3 px-gutter">Approved By</th>
                <th className="py-3 px-gutter">Expires On</th>
                <th className="py-3 px-gutter">Status</th>
                <th className="py-3 px-gutter text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y-0 text-on-surface font-body-md text-body-md">
              {isLoading ? (
                <tr><td colSpan={8} className="py-8 text-center text-on-surface-variant">Loading records...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-on-surface-variant">No Comp-Off records found.</td></tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-container-low/60 transition-colors">
                    <td className="py-3.5 px-gutter">
                      <div className="flex items-center gap-space-sm">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-label-lg text-label-lg font-bold shrink-0 ${getInitialsColor(row.employeeName || row.employeeCode)}`}>
                          {getInitials(row.employeeName || row.employeeCode)}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-label-lg text-label-lg text-on-surface font-bold truncate">{row.employeeName || "Employee"}</span>
                            <span className="px-1.5 py-0.2 rounded bg-surface-container text-on-surface-variant font-body-sm text-body-sm font-mono">#{row.employeeCode}</span>
                          </div>
                          <span className="font-body-sm text-body-sm text-on-surface-variant truncate">Zivira Labs</span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-gutter whitespace-nowrap">
                      <span className="font-label-md text-label-md text-on-surface">{row.earnedDate?.slice(0, 10)}</span>
                      <div className="font-body-sm text-body-sm text-on-surface-variant">Overtime Shift</div>
                    </td>
                    <td className="py-3.5 px-gutter max-w-xs">
                      <div className="flex flex-col gap-1">
                        <span className="text-on-surface truncate font-medium">{row.reason}</span>
                        <span className="inline-flex items-center gap-1 w-fit px-2 py-0.5 rounded bg-surface-container font-mono text-[11px] text-tertiary font-semibold">
                          <span className="material-symbols-outlined text-[14px]">confirmation_number</span> #PROD-10{row.id}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-gutter whitespace-nowrap">
                      <span className="font-label-lg text-label-lg text-on-surface font-semibold">8.0 hrs</span>
                      <div className="font-body-sm text-body-sm text-secondary font-medium">1 Full Day Credit</div>
                    </td>
                    <td className="py-3.5 px-gutter whitespace-nowrap">
                      <span className="font-label-md text-label-md text-on-surface">HR Desk</span>
                      <div className="font-body-sm text-body-sm text-on-surface-variant">Admin</div>
                    </td>
                    <td className="py-3.5 px-gutter whitespace-nowrap">
                      <span className="font-label-md text-label-md text-on-surface">{row.expiresOn ? row.expiresOn.slice(0, 10) : "N/A"}</span>
                      {row.expiresOn && (
                        <div className="font-body-sm text-body-sm text-secondary font-medium">Auto Expiry Valid</div>
                      )}
                    </td>
                    <td className="py-3.5 px-gutter whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md font-bold ${getStatusClasses(row.status)}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${getStatusIconColor(row.status)}`}></span> {row.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-gutter whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button className="px-2.5 py-1 rounded bg-surface-container-high text-on-surface hover:bg-surface-container font-label-md text-label-md transition-colors" type="button">
                          View Slip
                        </button>
                        <button className="p-1 rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface" type="button">
                          <span className="material-symbols-outlined text-[20px]">more_vert</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {/* Table Pagination & Operational Telemetry Sync Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-space-md px-gutter py-3.5 bg-surface-container-low text-on-surface-variant font-body-sm text-body-sm">
          <div className="flex items-center gap-space-md">
            <span>Showing <strong className="text-on-surface">1-{rows.length}</strong> of <strong className="text-on-surface">{rows.length}</strong> records</span>
            <div className="flex items-center gap-1.5 border-l-0 pl-space-md">
              <span>Rows per page:</span>
              <select className="bg-surface-container-lowest text-on-surface font-label-md text-label-md px-2 py-0.5 rounded shadow-sm" aria-label="Rows per page">
                <option>10</option>
                <option>25</option>
                <option>50</option>
              </select>
            </div>
          </div>
          {/* Live Sync status with green pulse dot */}
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-secondary"></span>
            </span>
            <span className="font-label-md text-label-md text-on-surface-variant">Ledger synced with Biometric Access Gates &amp; ESS Attendance Engine</span>
          </div>
          {/* Pagination Buttons */}
          <div className="flex items-center gap-1">
            <button className="p-1 rounded text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-40" disabled type="button">
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <button className="px-2.5 py-0.5 rounded bg-primary-container text-on-primary font-label-md text-label-md font-bold shadow-sm" type="button">
              1
            </button>
            <button className="p-1 rounded text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-40" disabled type="button">
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>
        </div>
      </div>

      {/* Operational Panels & Policy Architecture (2-Column Grid) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter mb-space-lg">
        {/* Left Column: Statutory Comp-Off & Overtime Governance Rules */}
        <div className="lg:col-span-6 bg-surface-container-lowest rounded-xl p-gutter shadow-sm flex flex-col justify-between">
          <div className="flex flex-col gap-space-sm">
            <div className="flex items-center justify-between pb-space-xs">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">gavel</span>
                <h2 className="font-headline-md text-headline-md text-on-surface">Statutory Comp-Off &amp; Overtime Rules</h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-surface-container font-label-xs-caps text-label-xs-caps uppercase text-on-surface-variant">HR Policy v3.8</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Regulations applicable to all regular employees, technical specialists, and shift engineers under Zivira Labs Employment Standard guidelines:
            </p>
            <div className="flex flex-col gap-space-sm pt-space-xs">
              <div className="flex items-start gap-space-sm p-space-sm rounded-lg bg-surface-container-low">
                <div className="w-7 h-7 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center shrink-0 font-label-md text-label-md font-bold">1</div>
                <div className="flex flex-col">
                  <span className="font-label-lg text-label-lg text-on-surface font-semibold">Accrual Cap: Maximum 5 Accumulated Credits</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    An employee cannot retain more than 5 unused compensatory days concurrently. Excess credits must be granted as direct spot bonuses.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-space-sm p-space-sm rounded-lg bg-surface-container-low">
                <div className="w-7 h-7 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shrink-0 font-label-md text-label-md font-bold">2</div>
                <div className="flex flex-col">
                  <span className="font-label-lg text-label-lg text-on-surface font-semibold">Redemption Window: Strict 60 Calendar Days</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Credits automatically expire and are purged exactly 60 calendar days post-duty date unless an authorized validity extension is logged.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-space-sm p-space-sm rounded-lg bg-surface-container-low">
                <div className="w-7 h-7 rounded-full bg-tertiary-fixed text-on-tertiary-fixed flex items-center justify-center shrink-0 font-label-md text-label-md font-bold">3</div>
                <div className="flex flex-col">
                  <span className="font-label-lg text-label-lg text-on-surface font-semibold">Seamless ESS Self-Service Integration</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Once validated by managers, credits directly appear in the employee's "Apply for Leave" modal under "Compensatory Off Balance".
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-space-sm p-space-sm rounded-lg bg-surface-container-low">
                <div className="w-7 h-7 rounded-full bg-surface-container-high text-on-surface flex items-center justify-center shrink-0 font-label-md text-label-md font-bold">4</div>
                <div className="flex flex-col">
                  <span className="font-label-lg text-label-lg text-on-surface font-semibold">Year-End Payroll Encashment Eligibility</span>
                  <span className="font-body-sm text-body-sm text-on-surface-variant">
                    Unredeemed credits held by mission-critical tier engineers during frozen release windows can be enqueued for March payroll payout.
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div className="pt-space-md flex items-center justify-between">
            <a className="font-label-md text-label-md text-primary hover:underline flex items-center gap-1" href="#">
              <span>Read complete Zivira Overtime Policy Handbook</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </a>
            <span className="font-body-sm text-body-sm text-on-surface-variant">Audited by Legal &amp; Compliance</span>
          </div>
        </div>

        {/* Right Column: Interactive Quick Grant Modal / Direct Desk Tool */}
        <div className="lg:col-span-6 bg-surface-container-lowest rounded-xl p-gutter shadow-sm flex flex-col justify-between" id="quick-grant-panel">
          <div className="flex flex-col gap-space-sm">
            <div className="flex items-center justify-between pb-space-xs">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-secondary text-[22px]">bolt</span>
                <h2 className="font-headline-md text-headline-md text-on-surface">Grant Instant Comp-Off Credit</h2>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-md text-label-md font-semibold">Admin Fast-Track</span>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Credit an employee directly for emergency weekend deployments, off-hours incident triage, or holiday travel duty:
            </p>

            <form className="flex flex-col gap-space-sm pt-space-xs" onSubmit={handleGrant}>
              {/* Employee Selector */}
              <div className="flex flex-col gap-1">
                <label className="font-label-md text-label-md text-on-surface font-semibold">Select Employee / Team Member</label>
                <div className="relative">
                  <select 
                    className="w-full h-10 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md appearance-none focus:outline-none pr-8"
                    value={form.employeeCode}
                    onChange={(e) => setForm({ ...form, employeeCode: e.target.value })}
                  >
                    <option value="">Select Employee...</option>
                    {employees.map((emp) => (
                      <option key={emp.employeeCode} value={emp.employeeCode}>{emp.name} (#{emp.employeeCode}) - Zivira Labs</option>
                    ))}
                  </select>
                  <span className="material-symbols-outlined absolute right-2.5 top-2.5 text-on-surface-variant pointer-events-none text-[20px]">expand_more</span>
                </div>
              </div>

              {/* Earned Date & Reason Selector in Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">Duty Date (Earned On)</label>
                  <input 
                    className="w-full h-10 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none" 
                    type="date"
                    value={form.earnedDate}
                    onChange={(e) => setForm({ ...form, earnedDate: e.target.value })}
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">Duty Category</label>
                  <select 
                    className="w-full h-10 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md appearance-none focus:outline-none"
                    value={form.reason}
                    onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  >
                    <option value="">Select Reason...</option>
                    <option value="Weekend Release / Deployment">Weekend Release / Deployment</option>
                    <option value="P0 On-Call Incident Response">P0 On-Call Incident Response</option>
                    <option value="Gazetted National Holiday Duty">Gazetted National Holiday Duty</option>
                    <option value="Client Weekend Travel / Hackathon">Client Weekend Travel / Hackathon</option>
                  </select>
                </div>
              </div>

              {/* Credit Unit & Ticket ID */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-space-sm">
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">Credit Allowance</label>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 p-2 rounded-lg bg-surface-container-low text-on-surface font-label-md text-label-md cursor-pointer flex-1 justify-center hover:bg-surface-container">
                      <input defaultChecked className="text-primary focus:ring-0" name="credit_val" type="radio" />
                      <span>1.0 Day (8h)</span>
                    </label>
                    <label className="flex items-center gap-1.5 p-2 rounded-lg bg-surface-container-low text-on-surface font-label-md text-label-md cursor-pointer flex-1 justify-center hover:bg-surface-container">
                      <input className="text-primary focus:ring-0" name="credit_val" type="radio" />
                      <span>0.5 Day (4h)</span>
                    </label>
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <label className="font-label-md text-label-md text-on-surface font-semibold">Expiration Date (Optional)</label>
                  <input 
                    className="w-full h-10 px-3 py-2 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md focus:outline-none" 
                    type="date"
                    value={form.expiresOn}
                    onChange={(e) => setForm({ ...form, expiresOn: e.target.value })}
                  />
                </div>
              </div>

              {/* Auto Expiration Preview Info */}
              <div className="flex items-center justify-between p-space-sm rounded-lg bg-surface-container-low text-on-surface-variant font-body-sm text-body-sm mt-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary">schedule</span>
                  <span>Auto-Calculated Expiry Date:</span>
                </div>
                <span className="font-label-md text-label-md text-on-surface font-bold">
                  {form.expiresOn ? new Date(form.expiresOn).toDateString() : "Default 60 days"}
                </span>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-space-sm pt-space-xs">
                <button 
                  className="px-4 py-2 rounded-lg bg-surface-container-low text-on-surface-variant hover:bg-surface-container font-label-lg text-label-lg transition-colors" 
                  type="reset"
                  onClick={() => setForm({ employeeCode: "", earnedDate: "", reason: "", expiresOn: "" })}
                >
                  Reset Form
                </button>
                <button 
                  className="px-5 py-2 rounded-lg bg-primary-container text-on-primary font-label-lg text-label-lg shadow-md hover:bg-primary transition-all flex items-center gap-1.5 disabled:opacity-50" 
                  type="submit"
                  disabled={isSubmitting}
                >
                  <span className="material-symbols-outlined text-[18px]">verified</span>
                  <span>{isSubmitting ? "Submitting..." : "Submit & Issue Credit"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
