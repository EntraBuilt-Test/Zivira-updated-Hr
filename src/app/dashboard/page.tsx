"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient, type HrDashboard, type Employee, type LeaveApplication, type Onboarding } from "@/lib/api-client";

function initials(name: string) {
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "?";
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<HrDashboard | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [pendingLeave, setPendingLeave] = useState<LeaveApplication[]>([]);
  const [onboardingRows, setOnboardingRows] = useState<Onboarding[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    Promise.all([
      apiClient.hrDashboard(),
      apiClient.employees(),
      apiClient.leaveApplications("PENDING"),
      apiClient.onboardingList()
    ])
      .then(([dashRes, empRes, leaveRes, onbRes]) => {
        setStats(dashRes.data);
        setEmployees(empRes.data);
        setPendingLeave(leaveRes.data.slice(0, 5));
        setOnboardingRows(onbRes.data.slice(0, 5));
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  const deptCounts = employees.reduce<Record<string, number>>((acc, e) => {
    const key = e.division || "Unassigned";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});

  const totalEmployees = stats?.totalEmployees || 0;
  
  // Custom chart calculation
  const getDeptWidth = (count: number) => {
    if (totalEmployees === 0) return 0;
    return (count / totalEmployees) * 100;
  };

  const attendanceTotal = (stats?.presentToday ?? 0) + (stats?.absentOrLeaveToday ?? 0);
  const attendancePct = attendanceTotal > 0 ? ((stats?.presentToday ?? 0) / attendanceTotal) * 100 : 0;

  return (
    <div className="flex flex-col w-full gap-space-xl font-body-md text-on-surface">
      
      {/* Top Greeting & Action Header Banner */}
      <div className="relative overflow-hidden rounded-xl bg-surface-container-lowest p-gutter-lg shadow-sm">
        <div className="absolute -right-16 -top-16 w-80 h-80 rounded-full bg-gradient-to-br from-primary-fixed/20 via-primary-container/10 to-transparent blur-3xl pointer-events-none"></div>
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-space-lg">
          <div className="flex flex-col gap-space-xs">
            <div className="flex items-center gap-space-sm flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary-fixed text-on-primary-fixed font-label-md text-label-md">
                <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse"></span>
                Live Command Center
              </span>
              <span className="inline-flex items-center gap-1 text-on-surface-variant font-label-md text-label-md bg-surface-container px-2.5 py-1 rounded-full">
                <span className="material-symbols-outlined text-[16px]">schedule</span>
                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} • General Shift
              </span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              Welcome back&nbsp;<span className="inline-block animate-bounce">👋</span>
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Real-time workforce health, active pipelines, and statutory compliance status for today.
            </p>
          </div>
          <div className="flex items-center gap-space-sm flex-wrap">
            <button className="group flex items-center gap-space-xs px-4 py-2.5 rounded-lg bg-surface-container-high text-on-surface font-label-lg text-label-lg hover:bg-surface-container-highest transition-all shadow-sm">
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant group-hover:scale-110 transition-transform">ios_share</span>
              <span>Generate Reports</span>
            </button>
            <Link href="/payroll/run" className="flex items-center gap-space-xs px-5 py-2.5 rounded-lg bg-gradient-to-r from-primary-container to-primary text-on-primary font-label-lg text-label-lg shadow-md hover:shadow-lg hover:brightness-105 active:scale-[0.98] transition-all">
              <span className="material-symbols-outlined text-[20px]">bolt</span>
              <span>Run Payroll</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Telemetry 4-Card Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-gutter">
        {/* Card 1: Total Workforce */}
        <div className="relative overflow-hidden rounded-xl bg-surface-container-lowest p-space-lg shadow-sm hover:shadow-md transition-all group flex flex-col justify-between">
          <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-primary-container"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Total Workforce</span>
              <div className="flex items-baseline gap-space-xs mt-1">
                <span className="font-metric-xl text-metric-xl text-on-surface font-bold">{isLoading ? "…" : stats?.totalEmployees ?? 0}</span>
                <span className="font-label-md text-label-md text-on-surface-variant">members</span>
              </div>
            </div>
            {stats?.newJoiners ? (
              <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-secondary-container/40 text-on-secondary-container font-label-md text-label-md font-semibold">
                <span className="material-symbols-outlined text-[14px]">trending_up</span>
                +{stats.newJoiners} this mo
              </span>
            ) : null}
          </div>
          <div className="mt-space-md pt-space-sm bg-surface-container-low/60 rounded-lg p-2.5 flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-label-md text-label-md text-on-surface font-semibold">{totalEmployees} Active</span>
            </div>
          </div>
        </div>

        {/* Card 2: Today's Attendance */}
        <div className="relative overflow-hidden rounded-xl bg-surface-container-lowest p-space-lg shadow-sm hover:shadow-md transition-all group flex flex-col justify-between">
          <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-secondary"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Today's Attendance</span>
              <div className="flex items-baseline gap-space-xs mt-1">
                <span className="font-metric-xl text-metric-xl text-on-surface font-bold">{isLoading ? "…" : `${attendancePct.toFixed(1)}%`}</span>
                <span className="font-label-md text-label-md text-secondary font-semibold">On Track</span>
              </div>
            </div>
            <div className="relative w-10 h-10 flex items-center justify-center">
              <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
                <path className="text-surface-container-high" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeWidth="3.5" />
                <path className="text-secondary" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" strokeDasharray={`${attendancePct}, 100`} strokeLinecap="round" strokeWidth="3.5" />
              </svg>
              <span className="material-symbols-outlined absolute text-[16px] text-secondary">check</span>
            </div>
          </div>
          <div className="mt-space-md flex items-center justify-between text-on-surface font-body-sm text-body-sm">
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-secondary"></span>{stats?.presentToday ?? 0} Present</span>
            <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-primary-container"></span>{stats?.absentOrLeaveToday ?? 0} Leave/Absent</span>
          </div>
        </div>

        {/* Card 3: Payroll Cycle */}
        <div className="relative overflow-hidden rounded-xl bg-surface-container-lowest p-space-lg shadow-sm hover:shadow-md transition-all group flex flex-col justify-between">
          <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-tertiary"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Payroll Rows</span>
              <div className="flex items-baseline gap-space-xs mt-1">
                <span className="font-metric-xl text-metric-xl text-on-surface font-bold">{isLoading ? "…" : stats?.payrollRowsGenerated ?? 0}</span>
                <span className="font-label-md text-label-md text-on-surface-variant">Generated</span>
              </div>
            </div>
            {stats?.payrollLocked && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-tertiary-fixed text-on-tertiary-fixed font-label-md text-label-md font-semibold">
                <span className="material-symbols-outlined text-[14px]">lock</span>
                Locked
              </span>
            )}
          </div>
          <div className="mt-space-md flex items-center justify-between bg-surface-container-low/60 rounded-lg p-2">
            <span className="font-body-sm text-body-sm text-on-surface flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px] text-tertiary">calendar_clock</span>
              For Month: {stats?.payrollMonth ?? "—"}
            </span>
          </div>
        </div>

        {/* Card 4: Action Required */}
        <div className="relative overflow-hidden rounded-xl bg-surface-container-lowest p-space-lg shadow-sm hover:shadow-md transition-all group flex flex-col justify-between">
          <div className="absolute top-0 left-0 bottom-0 w-1.5 bg-error"></div>
          <div className="flex items-start justify-between">
            <div>
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase tracking-wider">Attention Queue</span>
              <div className="flex items-baseline gap-space-xs mt-1">
                <span className="font-metric-xl text-metric-xl text-on-surface font-bold">{isLoading ? "…" : (stats?.pendingLeaveApprovals ?? 0) + (stats?.pendingOnboarding ?? 0)}</span>
                <span className="font-label-md text-label-md text-error font-semibold">Tasks pending</span>
              </div>
            </div>
            <div className="p-2 rounded-lg bg-error-container/70 text-on-error-container">
              <span className="material-symbols-outlined text-[20px]">notifications_active</span>
            </div>
          </div>
          <div className="mt-space-md grid grid-cols-2 gap-2">
            <div className="bg-primary-fixed/40 px-2.5 py-1.5 rounded-lg flex items-center justify-between">
              <span className="font-body-sm text-body-sm text-on-surface">Leaves</span>
              <span className="font-label-md text-label-md font-bold text-primary">{stats?.pendingLeaveApprovals ?? 0}</span>
            </div>
            <div className="bg-surface-container px-2.5 py-1.5 rounded-lg flex items-center justify-between">
              <span className="font-body-sm text-body-sm text-on-surface">Onboarding</span>
              <span className="font-label-md text-label-md font-bold text-on-surface">{stats?.pendingOnboarding ?? 0}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content 2-Column Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* LEFT COLUMN */}
        <div className="lg:col-span-8 flex flex-col gap-space-xl">
          
          {/* Quick Actions Hub Grid */}
          <div className="flex flex-col gap-space-sm">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-primary-container text-[20px]">flash_on</span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Executive Quick Actions</h2>
              </div>
              <span className="font-body-sm text-body-sm text-on-surface-variant">Hover for smart defaults</span>
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter">
              <Link href="/employees/add" className="relative text-left p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group flex items-start gap-space-md">
                <div className="p-3 rounded-xl bg-primary-fixed text-primary group-hover:bg-primary-container group-hover:text-on-primary transition-colors">
                  <span className="material-symbols-outlined text-[24px]">person_add</span>
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-headline-sm text-headline-sm text-on-surface truncate">Add Employee</span>
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:translate-x-1 group-hover:text-primary-container transition-all">arrow_forward</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Trigger onboarding invite</p>
                </div>
              </Link>
              
              <Link href="/leave" className="relative text-left p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group flex items-start gap-space-md">
                <div className="p-3 rounded-xl bg-secondary-container/50 text-secondary group-hover:bg-secondary group-hover:text-on-secondary transition-colors">
                  <span className="material-symbols-outlined text-[24px]">task_alt</span>
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-headline-sm text-headline-sm text-on-surface truncate">Approve Leaves</span>
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:translate-x-1 group-hover:text-secondary transition-all">arrow_forward</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Review staff requests</p>
                </div>
              </Link>

              <Link href="/settings/payroll" className="relative text-left p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group flex items-start gap-space-md">
                <div className="p-3 rounded-xl bg-tertiary-fixed text-tertiary group-hover:bg-tertiary group-hover:text-on-tertiary transition-colors">
                  <span className="material-symbols-outlined text-[24px]">settings</span>
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-headline-sm text-headline-sm text-on-surface truncate">Payroll Settings</span>
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:translate-x-1 group-hover:text-tertiary transition-all">arrow_forward</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Configure allowances & taxes</p>
                </div>
              </Link>

              <Link href="/attendance" className="relative text-left p-space-lg rounded-xl bg-surface-container-lowest shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group flex items-start gap-space-md">
                <div className="p-3 rounded-xl bg-surface-container text-on-surface group-hover:bg-primary-container group-hover:text-on-primary transition-colors">
                  <span className="material-symbols-outlined text-[24px]">sync_alt</span>
                </div>
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-headline-sm text-headline-sm text-on-surface truncate">Attendance</span>
                    <span className="material-symbols-outlined text-[18px] text-on-surface-variant group-hover:translate-x-1 group-hover:text-primary-container transition-all">arrow_forward</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Manage timesheets & sync</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Active Onboarding Pipeline Tracker */}
          <div className="flex flex-col gap-space-md rounded-xl bg-surface-container-lowest p-space-lg shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm pb-space-sm border-b border-surface-container">
              <div className="flex items-center gap-space-sm">
                <div className="p-2 rounded-lg bg-primary-fixed text-primary">
                  <span className="material-symbols-outlined text-[22px]">how_to_reg</span>
                </div>
                <div>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface">Active Onboarding Pipeline</h2>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">{onboardingRows.length} candidates pending</p>
                </div>
              </div>
              <Link href="/onboarding" className="inline-flex items-center gap-1 text-primary hover:text-on-primary-container font-label-lg text-label-lg self-start sm:self-auto">
                View All Pipeline
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </Link>
            </div>
            
            <div className="flex flex-col gap-space-md">
              {onboardingRows.length === 0 ? (
                <p className="text-on-surface-variant py-4">No active onboarding records.</p>
              ) : (
                onboardingRows.map((o) => (
                  <div key={o.id} className="p-space-md rounded-xl bg-surface-container-low/70 hover:bg-surface-container-low transition-colors flex flex-col md:flex-row md:items-center justify-between gap-space-md">
                    <div className="flex items-center gap-space-md min-w-[200px]">
                      <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary font-bold flex items-center justify-center text-sm shadow-sm">
                        {initials(o.employeeName ?? o.employeeCode)}
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label-lg text-label-lg text-on-surface">{o.employeeName ?? o.employeeCode}</span>
                        <span className="font-body-sm text-body-sm text-on-surface-variant">New Hire</span>
                      </div>
                    </div>
                    
                    <div className="flex-1 flex flex-col gap-1.5 max-w-md">
                      <div className="flex items-center justify-between text-body-sm font-body-sm text-on-surface-variant">
                        <span className="text-secondary font-semibold">{o.status.replace(/_/g, " ")}</span>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-space-sm justify-end">
                      <span className="px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface font-label-md text-label-md">{new Date(o.submittedAt || new Date().toISOString()).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Department Distribution */}
          <div className="rounded-xl bg-surface-container-lowest p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-tertiary text-[20px]">pie_chart</span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Workforce Distribution</h2>
              </div>
            </div>
            
            <div className="flex flex-col gap-2">
              <div className="w-full h-3.5 rounded-full overflow-hidden flex shadow-inner bg-surface-container-high">
                {Object.entries(deptCounts).map(([dept, count], idx) => {
                  const colors = ['bg-primary-container', 'bg-tertiary', 'bg-secondary', 'bg-primary-fixed-dim', 'bg-error', 'bg-tertiary-fixed'];
                  const color = colors[idx % colors.length];
                  const width = `${getDeptWidth(count)}%`;
                  return (
                    <div key={dept} className={`${color} h-full transition-all`} style={{ width }} title={`${dept}: ${count}`}></div>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-space-sm pt-2">
                {Object.entries(deptCounts).map(([dept, count], idx) => {
                   const colors = ['bg-primary-container', 'bg-tertiary', 'bg-secondary', 'bg-primary-fixed-dim', 'bg-error', 'bg-tertiary-fixed'];
                   const color = colors[idx % colors.length];
                   return (
                    <div key={dept} className="flex flex-col">
                      <div className="flex items-center gap-1.5 font-label-md text-label-md text-on-surface">
                        <span className={`w-2.5 h-2.5 rounded-sm ${color}`}></span>
                        <span className="truncate" title={dept}>{dept}</span>
                      </div>
                      <span className="font-body-sm text-body-sm text-on-surface-variant pl-4">{count} members</span>
                    </div>
                   );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN */}
        <div className="lg:col-span-4 flex flex-col gap-space-xl">
          
          {/* Pending Leave Requests Action Stream */}
          <div className="rounded-xl bg-surface-container-lowest p-space-lg shadow-sm flex flex-col gap-space-md">
            <div className="flex items-center justify-between pb-2 border-b border-surface-container">
              <div className="flex items-center gap-space-xs">
                <span className="material-symbols-outlined text-primary text-[20px]">event_busy</span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface">Leave Requests</h2>
              </div>
              {pendingLeave.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-error-container text-on-error-container font-label-md text-label-md font-bold">{pendingLeave.length} Pending</span>
              )}
            </div>
            
            <div className="flex flex-col gap-space-md">
              {pendingLeave.length === 0 ? (
                <p className="text-on-surface-variant py-2">No pending leave requests.</p>
              ) : (
                pendingLeave.map((leave) => (
                  <div key={leave.id} className="p-space-md rounded-xl bg-surface-container-low/60 hover:bg-surface-container-low transition-all flex flex-col gap-space-sm">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-space-sm">
                        <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary font-bold flex items-center justify-center font-label-md text-label-md">
                          {initials(leave.employeeName ?? leave.employeeCode)}
                        </div>
                        <div className="flex flex-col max-w-[120px]">
                          <span className="font-label-lg text-label-lg text-on-surface block leading-tight truncate" title={leave.employeeName ?? leave.employeeCode}>{leave.employeeName ?? leave.employeeCode}</span>
                          <span className="font-body-sm text-body-sm text-on-surface-variant">{leave.days} Day{leave.days === 1 ? "" : "s"}</span>
                        </div>
                      </div>
                      <span className={`font-label-xs-caps text-label-xs-caps px-2 py-0.5 rounded ${leave.isLWP ? 'bg-error-container text-on-error-container' : 'bg-primary-fixed text-on-primary-fixed'}`}>
                        {leave.leaveType}
                      </span>
                    </div>
                    {leave.reason && (
                      <p className="font-body-sm text-body-sm text-on-surface-variant bg-surface-container-lowest p-2 rounded-lg italic text-xs truncate">
                        "{leave.reason}"
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-body-sm text-body-sm text-on-surface-variant flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">calendar_today</span> 
                        {leave.fromDate?.slice(5, 10)}
                      </span>
                      <Link href="/leave" className="px-3 py-1 bg-secondary text-on-secondary font-label-md text-label-md rounded shadow-sm hover:opacity-90 transition-all">
                        Review
                      </Link>
                    </div>
                  </div>
                ))
              )}
            </div>
            {pendingLeave.length > 0 && (
              <Link href="/leave" className="w-full py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md text-label-md transition-colors text-center mt-2">
                View All Approvals
              </Link>
            )}
          </div>

          <div className="rounded-xl bg-gradient-to-br from-surface-container-lowest to-surface-container-low p-space-lg shadow-sm flex flex-col gap-space-sm">
            <div className="flex items-center justify-between">
              <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Reports</span>
              <span className="material-symbols-outlined text-[18px] text-tertiary">analytics</span>
            </div>
            <div className="flex items-baseline justify-between mt-1">
              <div>
                <span className="font-metric-xl text-metric-xl font-bold text-on-surface">Data</span>
                <span className="font-body-sm text-body-sm text-on-surface-variant block">Access analytics & telemetry</span>
              </div>
              <Link href="/reports" className="px-3 py-1.5 rounded-lg bg-tertiary text-on-tertiary font-label-md text-label-md hover:bg-on-tertiary-fixed-variant transition-colors shadow-sm">
                View Reports
              </Link>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
