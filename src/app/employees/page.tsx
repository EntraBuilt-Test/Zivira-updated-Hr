"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient, type Employee } from "@/lib/api-client";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .employees()
      .then((res) => setEmployees(res.data))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load employees"))
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface">
      {/* Page Header & Global Controls Block */}
      <section className="flex flex-col gap-space-lg w-full mb-space-lg">
        {/* Top Bar: Title & High Priority Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md">
          <div className="flex flex-col">
            <div className="flex items-center gap-space-xs mb-1">
              <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">
                Workforce Intelligence
              </span>
              <span className="text-on-surface-variant font-label-md">•</span>
              <span className="inline-flex items-center gap-1 font-label-md text-label-md text-secondary">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                Realtime Directory Sync
              </span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              Employee Directory
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
              Manage team members, organization hierarchy, access roles, and workforce operational status across all business hubs.
            </p>
          </div>
          {/* Action Group */}
          <div className="flex flex-wrap items-center gap-space-sm">
            <button
              className="opacity-60 pointer-events-none flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-surface-container text-on-surface font-label-lg text-label-lg transition-all"
              id="batch-action-button"
            >
              <span className="material-symbols-outlined text-[18px]">checklist</span>
              <span>Batch Actions</span>
            </button>
            <button className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-surface-container text-on-surface font-label-lg text-label-lg hover:bg-surface-container-high transition-colors shadow-sm">
              <span className="material-symbols-outlined text-[18px]">file_download</span>
              <span>Export Directory</span>
            </button>
            <div className="relative inline-flex">
              <Link
                href="/employees/add"
                className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg hover:brightness-105 transition-all shadow-[0_4px_12px_rgba(234,88,12,0.22)]"
              >
                <span className="material-symbols-outlined text-[20px]">person_add</span>
                <span>Add Employee</span>
                <span className="material-symbols-outlined text-[18px] ml-0.5">arrow_drop_down</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Quick Stat & Telemetry Ribbon */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
          <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-container"></div>
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">
                  Total Personnel
                </span>
                <span className="font-metric-xl text-metric-xl text-on-surface mt-1">
                  {employees.length > 0 ? employees.length : "0"}
                </span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary-fixed/40 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[22px]">badge</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-space-md pt-space-xs">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Core: <strong className="text-on-surface">210</strong> • Vendors: <strong className="text-on-surface">38</strong>
              </span>
              <span className="inline-flex items-center gap-0.5 font-label-md text-label-md text-secondary bg-secondary-container/30 px-2 py-0.5 rounded-full">
                <span className="material-symbols-outlined text-[14px]">arrow_upward</span>
                +8 this mo
              </span>
            </div>
          </div>
          <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-tertiary"></div>
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">
                  Organization Spread
                </span>
                <span className="font-metric-xl text-metric-xl text-on-surface mt-1">
                  6 Divisions
                </span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-tertiary-fixed flex items-center justify-center text-tertiary">
                <span className="material-symbols-outlined text-[22px]">domain</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-space-md pt-space-xs">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                BLR, Pune, HYD, Remote
              </span>
              <span className="font-label-md text-label-md text-tertiary bg-tertiary-fixed/60 px-2 py-0.5 rounded-full">
                4 Global Hubs
              </span>
            </div>
          </div>
          <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-secondary"></div>
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">
                  Today's Presence
                </span>
                <span className="font-metric-xl text-metric-xl text-on-surface mt-1">94.2%</span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-secondary-fixed/50 flex items-center justify-center text-secondary">
                <span className="material-symbols-outlined text-[22px]">how_to_reg</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-space-md pt-space-xs">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                232 check-ins registered
              </span>
              <span className="font-label-md text-label-md text-error bg-error-container/40 text-on-error-container px-2 py-0.5 rounded-full">
                14 on leave
              </span>
            </div>
          </div>
          <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-container"></div>
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">
                  Onboarding Queue
                </span>
                <span className="font-metric-xl text-metric-xl text-on-surface mt-1">3 Joinees</span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[22px]">rocket_launch</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-space-md pt-space-xs">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Orientation schedule set
              </span>
              <span className="font-label-md text-label-md text-primary bg-primary-fixed px-2 py-0.5 rounded-full">
                Target: Friday
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Control Surface Toolbar */}
      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm mb-space-md flex flex-col gap-space-md">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-space-md">
          <div className="relative flex-1 min-w-[280px]">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
              search
            </span>
            <input
              className="w-full h-11 pl-11 pr-24 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md placeholder-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary-container transition-all"
              placeholder="Search by name, employee ID, role, department, or skill tag... (Ctrl + K)"
              type="text"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <span className="px-2 py-0.5 rounded bg-surface-container-high font-label-md text-label-md text-on-surface-variant shadow-xs">
                Ctrl K
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-space-sm">
            <div className="relative">
              <select className="appearance-none h-11 pl-3.5 pr-9 rounded-lg bg-surface-container-low text-on-surface font-label-lg text-label-lg focus:outline-none focus:ring-2 focus:ring-primary-container cursor-pointer transition-all">
                <option value="All Divisions">All Divisions</option>
                <option>Engineering & DevOps</option>
                <option>Product & UX Design</option>
                <option>Sales & Business Dev</option>
                <option>HR & People Operations</option>
                <option>Operations & Finance</option>
              </select>
              <span className="material-symbols-outlined pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant">
                unfold_more
              </span>
            </div>
            <button className="flex items-center gap-2 h-11 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-lg text-label-lg transition-colors">
              <span className="material-symbols-outlined text-[18px]">filter_list</span>
              <span>Filters</span>
              <span className="w-5 h-5 rounded-full bg-primary-container text-on-primary font-label-md text-label-md flex items-center justify-center">
                3
              </span>
            </button>
            <div className="flex items-center bg-surface-container-low p-1 rounded-lg">
              <button className="flex items-center gap-1 px-3 py-1.5 rounded-md bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-xs" title="Table View">
                <span className="material-symbols-outlined text-[18px] text-primary">view_list</span>
                <span>Table</span>
              </button>
              <button className="flex items-center gap-1 px-3 py-1.5 rounded-md text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-colors" title="Grid View">
                <span className="material-symbols-outlined text-[18px]">grid_view</span>
                <span className="hidden sm:inline">Cards</span>
              </button>
              <button className="flex items-center gap-1 px-3 py-1.5 rounded-md text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-colors" title="Org Chart">
                <span className="material-symbols-outlined text-[18px]">account_tree</span>
                <span className="hidden sm:inline">Org Chart</span>
              </button>
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between pt-space-xs overflow-x-auto">
          <div className="flex items-center gap-1.5">
            <button className="px-3.5 py-1.5 rounded-full bg-primary-container text-on-primary font-label-md text-label-md shadow-xs">
              All Personnel ({employees.length})
            </button>
            <button className="px-3.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-colors">
              Active ({employees.length})
            </button>
            <button className="px-3.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-colors">
              On Leave (0)
            </button>
            <button className="px-3.5 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface font-label-md text-label-md transition-colors">
              Probation (0)
            </button>
          </div>
          <div className="hidden md:flex items-center gap-space-sm text-on-surface-variant font-label-md text-label-md">
            <span>Sort by:</span>
            <span className="font-label-lg text-label-lg text-on-surface cursor-pointer flex items-center">
              Name (A-Z)
              <span className="material-symbols-outlined text-[16px]">arrow_drop_down</span>
            </span>
          </div>
        </div>
      </section>

      {/* Modern Enterprise Directory Table Canvas */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-on-surface table-fixed">
            <thead className="bg-surface-container-low/70 text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider sticky top-0 z-10 backdrop-blur-md">
              <tr>
                <th className="py-3.5 pl-space-lg pr-space-md w-[22%]" scope="col">Employee Code</th>
                <th className="py-3.5 px-space-md w-[22%]" scope="col">Name</th>
                <th className="py-3.5 px-space-md w-[20%]" scope="col">Designation</th>
                <th className="py-3.5 px-space-md w-[13%]" scope="col">Division</th>
                <th className="py-3.5 px-space-md w-[13%]" scope="col">Status</th>
                <th className="py-3.5 pr-space-lg pl-space-md text-right w-[10%]" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y-0 text-body-md font-body-md">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-on-surface-variant">
                    Loading employees...
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-error">
                    {error}
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-on-surface-variant">
                    No employees found.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-surface-container-low/50 transition-colors group border-b border-surface-container-high last:border-b-0">
                    <td className="py-3.5 pl-space-lg pr-space-md">
                      <span className="px-2 py-1 rounded font-label-md text-label-md bg-surface-container text-on-surface-variant font-mono">
                        #{emp.employeeCode}
                      </span>
                    </td>
                    <td className="py-3.5 px-space-md">
                      <div className="flex items-center gap-space-md">
                        <div className="relative flex-shrink-0">
                          <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-headline-md">
                            {emp.name.charAt(0).toUpperCase()}
                          </div>
                          <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-surface-container-lowest ${emp.status === "ACTIVE" ? "bg-secondary" : "bg-error"}`}></span>
                        </div>
                        <div className="flex flex-col min-w-0">
                          <Link href={`/employees/${emp.employeeCode}`} className="font-label-lg text-label-lg text-on-surface hover:text-primary transition-colors text-left truncate">
                            {emp.name}
                          </Link>
                          <span className="font-body-sm text-body-sm text-on-surface-variant truncate">
                            {emp.name.toLowerCase().replace(/\s+/g, '.')}@ziviralabs.com
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-space-md">
                      <span className="font-label-lg text-label-lg text-on-surface">{emp.designation || "N/A"}</span>
                    </td>
                    <td className="py-3.5 px-space-md">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md bg-primary-fixed text-on-primary-fixed-variant">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                        {emp.division || "N/A"}
                      </span>
                    </td>
                    <td className="py-3.5 px-space-md">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md ${emp.status === "ACTIVE" ? "bg-secondary-fixed/50 text-secondary" : "bg-error-container/50 text-error"}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${emp.status === "ACTIVE" ? "bg-secondary" : "bg-error"}`}></span>
                        {emp.status === "ACTIVE" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="py-3.5 pr-space-lg pl-space-md text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Link href={`/employees/${emp.employeeCode}`} className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors" title="Quick View">
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </Link>
                        <button className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors" title="Direct Message">
                          <span className="material-symbols-outlined text-[18px]">chat</span>
                        </button>
                        <button className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors" title="More Actions">
                          <span className="material-symbols-outlined text-[18px]">more_vert</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
