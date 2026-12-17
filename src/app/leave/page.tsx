"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type LeaveApplication } from "@/lib/api-client";

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
}

export default function LeaveManagementPage() {
  const [requests, setRequests] = useState<LeaveApplication[]>([]);
  const [approved, setApproved] = useState<LeaveApplication[]>([]);
  const [activeTab, setActiveTab] = useState<"Pending Approvals" | "Approved Leaves">("Pending Approvals");
  const [isLoading, setIsLoading] = useState(true);

  const load = () => {
    setIsLoading(true);
    Promise.all([apiClient.leaveApplications("PENDING"), apiClient.leaveApplications("APPROVED")])
      .then(([pendingRes, approvedRes]) => {
        setRequests(pendingRes.data);
        setApproved(approvedRes.data);
      })
      .catch(() => { })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => { load(); }, []);

  // QA-47: "Upcoming Holiday" was fixed text (Gandhi Jayanti, Oct 02); read the real holiday master.
  const [nextHoliday, setNextHoliday] = useState<{ name: string; date: string } | null>(null);
  useEffect(() => {
    apiClient.holidays().then((res) => {
      const today = new Date().toISOString().slice(0, 10);
      const next = res.data
        .filter((h) => h.status === "ACTIVE" && h.otherHolidayDate && h.otherHolidayDate.slice(0, 10) >= today)
        .sort((x, y) => String(x.otherHolidayDate).localeCompare(String(y.otherHolidayDate)))[0];
      if (next) setNextHoliday({ name: next.otherHolidayDescription || next.stateName, date: new Date(String(next.otherHolidayDate)).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) });
    }).catch(() => { });
  }, []);

  const handleApprove = async (id: string, name: string) => {
    try {
      await apiClient.approveLeave(id);
      toast.success(`Leave request for ${name} approved!`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to approve leave");
    }
  };

  const handleReject = async (id: string, name: string) => {
    try {
      await apiClient.rejectLeave(id);
      toast.error(`Leave request for ${name} rejected.`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to reject leave");
    }
  };

  return (
    <div className="flex flex-col w-full gap-space-lg font-body-md text-on-surface">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-md mb-gutter-lg">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-space-sm">
            <span className="font-headline-lg text-headline-lg text-on-surface tracking-tight">Leave Management</span>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-label-md text-label-md">
              <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse"></span>
              Approvals & Quotas
            </span>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
            Review and triage pending employee leave applications, monitor cross-hub availability, and reconcile statutory annual entitlements.
          </p>
        </div>
        {/* Actions */}
        <div className="flex items-center gap-space-sm self-start md:self-auto flex-wrap">
        </div>
      </div>

      {/* KPI Metric Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter mb-gutter-lg">
        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-primary-container"></div>
          <div>
            <div className="flex items-center justify-between mb-space-sm">
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Pending Approvals</span>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-container opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-primary"></span>
              </span>
            </div>
            <div className="flex items-baseline gap-space-xs mb-1">
              <span className="font-metric-xl text-metric-xl text-on-surface font-bold">{requests.length} Requests</span>
            </div>
            {requests.length > 0 && (
              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-md text-label-md">
                <span className="material-symbols-outlined text-[14px]">priority_high</span>
                <span>Needs action</span>
              </div>
            )}
          </div>
        </div>

        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-secondary"></div>
          <div>
            <div className="flex items-center justify-between mb-space-sm">
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Currently Out of Office</span>
              <span className="p-1 rounded-md bg-secondary-container text-on-secondary-container">
                <span className="material-symbols-outlined text-[16px]">flight_takeoff</span>
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-1">
              <span className="font-metric-xl text-metric-xl text-on-surface font-bold">-- Staff</span>
            </div>
          </div>
        </div>

        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-tertiary"></div>
          <div>
            <div className="flex items-center justify-between mb-space-sm">
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Upcoming Holiday</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-bold uppercase bg-surface-container-high text-tertiary">Holiday</span>
            </div>
            <div className="flex flex-col mb-1">
              <span className="font-headline-sm text-headline-sm text-on-surface font-bold leading-snug truncate">{nextHoliday ? nextHoliday.name : "None scheduled"}</span>
              <span className="font-label-md text-label-md text-tertiary font-semibold">{nextHoliday ? nextHoliday.date : "—"}</span>
            </div>
          </div>
        </div>

        <div className="relative bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-secondary-fixed-dim"></div>
          <div>
            <div className="flex items-center justify-between mb-space-sm">
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Availability Index</span>
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-md text-label-md">
                <span className="material-symbols-outlined text-[14px]">trending_up</span>
                Not tracked yet
              </span>
            </div>
            <div className="flex items-baseline gap-2 mb-2">
              <span className="font-metric-xl text-metric-xl text-on-surface font-bold">—</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant"></span>
            </div>
            <div className="w-full bg-surface-container-high rounded-full h-2 overflow-hidden flex">
              <div className="bg-secondary h-full rounded-full transition-all duration-500" style={{ width: '0%' }}></div>
            </div>
          </div>
        </div>
      </div>

      {/* Primary Tab Bar & Search Context Filter */}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm mb-gutter p-space-md flex flex-col gap-space-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          {/* Interactive Tab Pills */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 lg:pb-0">
            <button
              onClick={() => setActiveTab("Pending Approvals")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg whitespace-nowrap transition-colors ${activeTab === "Pending Approvals"
                  ? "bg-primary-container text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
            >
              <span>Pending Approvals</span>
              {requests.length > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full font-bold text-[11px] ${activeTab === "Pending Approvals" ? "bg-white/20 text-white" : "bg-surface-container-high text-on-surface-variant"
                  }`}>
                  {requests.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab("Approved Leaves")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg whitespace-nowrap transition-colors ${activeTab === "Approved Leaves"
                  ? "bg-primary-container text-on-primary shadow-sm"
                  : "text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                }`}
            >
              <span>Approved Leaves</span>
              {approved.length > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full font-bold text-[11px] ${activeTab === "Approved Leaves" ? "bg-white/20 text-white" : "bg-surface-container-high text-on-surface-variant"
                  }`}>
                  {approved.length}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {isLoading && <p className="text-center text-on-surface-variant py-12">Loading…</p>}

      {!isLoading && activeTab === "Pending Approvals" && (
        <div className="flex flex-col gap-gutter mb-gutter-lg">
          <div className="flex items-center justify-between px-space-xs">
            <div className="flex items-center gap-space-xs">
              <h2 className="font-headline-md text-headline-md text-on-surface">Action Required: Pending Approvals</h2>
              <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-label-md text-label-md">{requests.length} Queue Items</span>
            </div>
            <div className="flex items-center gap-space-md text-on-surface-variant font-body-sm text-body-sm">
              <span className="hidden sm:inline">Priority Sorted: Earliest Departure Date First</span>
            </div>
          </div>

          <div className="flex flex-col gap-space-md">
            {requests.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-xl p-space-lg text-center shadow-sm">
                <p className="text-on-surface-variant">All caught up!</p>
              </div>
            ) : (
              requests.map((req) => (
                <div key={req.id} className="bg-surface-container-lowest rounded-xl p-space-lg shadow-sm hover:shadow-md transition-all flex flex-col gap-space-md">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
                    <div className="flex items-start gap-space-md">
                      <div className="relative">
                        <div className={`w-12 h-12 rounded-full flex items-center justify-center font-headline-sm text-headline-sm font-bold shadow-inner ${req.isLWP ? "bg-error-container text-on-error-container" : "bg-primary-fixed text-on-primary-fixed"}`}>
                          {initials(req.employeeName ?? req.employeeCode)}
                        </div>
                      </div>
                      <div className="flex flex-col">
                        <div className="flex items-center gap-space-xs flex-wrap">
                          <span className="font-headline-sm text-headline-sm text-on-surface font-semibold">{req.employeeName ?? req.employeeCode}</span>
                          <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface-variant font-mono text-[11px] font-bold">#{req.employeeCode}</span>
                          <span className={`px-2.5 py-0.5 rounded-full font-label-md text-label-md font-semibold ${req.isLWP ? 'bg-error-container text-on-error-container' : 'bg-surface-container-high text-primary'}`}>
                            {req.leaveType}
                          </span>
                        </div>
                        <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">
                          {req.isLWP ? "Leave Without Pay requested" : "Standard leave request"}
                        </p>
                      </div>
                    </div>
                    <div className={`flex items-center gap-space-lg px-space-md py-2 rounded-lg self-start lg:self-auto ${req.isLWP ? 'bg-error-container/30' : 'bg-surface-container-low'}`}>
                      <div className="flex flex-col text-left">
                        <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Duration</span>
                        <span className={`font-headline-sm text-headline-sm font-bold ${req.isLWP ? 'text-error' : 'text-primary-container'}`}>
                          {req.days} Day{req.days === 1 ? "" : "s"}
                        </span>
                      </div>
                      <div className="w-px h-8 bg-surface-container-high"></div>
                      <div className="flex flex-col text-left">
                        <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Timeline</span>
                        <span className="font-body-md text-body-md text-on-surface font-medium">
                          {req.fromDate?.slice(0, 10)} – {req.toDate?.slice(0, 10)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {req.reason && (
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-space-md pt-space-xs">
                      <div className="md:col-span-12 flex flex-col gap-2 bg-surface-container-low/60 rounded-lg p-space-md">
                        <div className="flex items-start gap-2">
                          <span className="material-symbols-outlined text-[18px] text-on-surface-variant mt-0.5">chat</span>
                          <div>
                            <span className="font-label-md text-label-md text-on-surface font-semibold">Reason: </span>
                            <span className="font-body-md text-body-md text-on-surface">"{req.reason}"</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pt-space-xs">
                    <div className="flex items-center gap-space-sm text-on-surface-variant font-body-sm text-body-sm">
                      {req.isLWP && (
                        <>
                          <span className="material-symbols-outlined text-[16px] text-error">notification_important</span>
                          <span className="text-on-error-container font-medium">Will deduct from this month's payroll</span>
                        </>
                      )}
                    </div>
                    {req.approverCode ? (
                      <div className="flex items-center gap-2 self-end sm:self-auto px-3 py-1.5 rounded-lg text-sm" style={{ background: "#eff6ff", color: "#1e40af" }} title="Leave is approved or declined by the reporting manager">
                        <span className="material-symbols-outlined text-[18px]">hourglass_top</span>
                        <span>Waiting for <strong>{req.approverName} ({req.approverCode})</strong> · {req.approverWhere}</span>
                      </div>
                    ) : (
                    <div className="flex items-center gap-space-sm self-end sm:self-auto">
                      <span className="text-xs text-on-surface-variant mr-1">No reporting manager - HR decides</span>
                      <button
                        onClick={() => handleReject(req.id, req.employeeName ?? req.employeeCode)}
                        className="px-3 py-1.5 rounded-lg bg-error-container text-on-error-container hover:bg-error hover:text-on-error transition-colors font-label-md text-label-md font-semibold"
                      >
                        Reject
                      </button>
                      <button
                        onClick={() => handleApprove(req.id, req.employeeName ?? req.employeeCode)}
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-secondary text-on-secondary hover:bg-secondary/90 transition-all font-label-lg text-label-lg shadow-sm"
                      >
                        <span className="material-symbols-outlined text-[18px]">done</span>
                        <span>Approve Leave</span>
                      </button>
                    </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {!isLoading && activeTab === "Approved Leaves" && (
        <div className="flex flex-col gap-gutter mb-gutter-lg">
          <div className="flex flex-col gap-space-md">
            {approved.length === 0 ? (
              <div className="bg-surface-container-lowest rounded-xl p-space-lg text-center shadow-sm">
                <p className="text-on-surface-variant">No approved leaves yet.</p>
              </div>
            ) : (
              <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
                <table className="w-full text-left text-sm font-body-md">
                  <thead className="bg-surface-container-low/80 text-on-surface-variant font-label-xs-caps uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3 font-semibold">Employee</th>
                      <th className="px-6 py-3 font-semibold">Type</th>
                      <th className="px-6 py-3 font-semibold">Dates</th>
                      <th className="px-6 py-3 font-semibold">Days</th>
                      <th className="px-6 py-3 font-semibold">LWP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-high">
                    {approved.map((req) => (
                      <tr key={req.id} className="hover:bg-surface-container-low/50">
                        <td className="px-6 py-3 font-medium text-on-surface">{req.employeeName ?? req.employeeCode}</td>
                        <td className="px-6 py-3 text-on-surface-variant">{req.leaveType}</td>
                        <td className="px-6 py-3 text-on-surface-variant">{req.fromDate?.slice(0, 10)} to {req.toDate?.slice(0, 10)}</td>
                        <td className="px-6 py-3 text-on-surface-variant">{req.days}</td>
                        <td className="px-6 py-3">
                          {req.isLWP ? <span className="text-error font-bold text-xs">LWP</span> : <span className="text-on-surface-variant text-xs">Paid</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
}
