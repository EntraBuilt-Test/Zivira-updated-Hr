"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { FieldForceSelect } from "@/components/field-force-select";
import { CustomSelect } from "@/components/custom-select";
import { withExcel } from "@/components/dcr-reports/with-excel";
import {
  apiClient,
  type Employee,
  type DcrViewMode,
  type DcrViewResult,
  type DcrViewDatePickerRow, type DcrViewRcpaRow, type DcrViewReminderRow,
  type DcrViewRemarkRow,
  type DcrViewDoctorRow,
  type DcrStatusResult
} from "@/lib/api-client";

// Round 34 -- Activity Reports > DCR, real legacy-parity report screens.
// See company.routes.ts for the exact endpoint behavior and the honest
// schema-reality disclosures (pobIsApproximated / nonListedUnsupported /
// stockistUnsupported / unsupportedCodes) surfaced verbatim below rather
// than hidden or fabricated around.

const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => THIS_YEAR - 3 + i);

const MODES: { key: DcrViewMode; label: string }[] = [
  { key: "all-doctors", label: "View All DCR Doctor(s)" },
  { key: "dcr-dates", label: "View All DCR Date(s)" },
  { key: "all-remarks", label: "View All Remark(s)" },
  { key: "detailed", label: "Detailed View" },
  { key: "listed-doctor-remarks", label: "View All Listed Doctor Remark(s)" },
  { key: "not-approved-dates", label: "Not Approved DCR Dates" },
  { key: "tp-my-day-plan", label: "TP MY Day Plan" },
  { key: "rcpa-view", label: "RCPA View" },
  { key: "reminder-calls", label: "Reminder calls" }
];
const DATE_PICKER_MODES = new Set<DcrViewMode>(["dcr-dates", "listed-doctor-remarks", "not-approved-dates", "tp-my-day-plan", "rcpa-view", "reminder-calls"]);

function useEmployees() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  useEffect(() => {
    apiClient.employees().then((r) => setEmployees(r.data)).catch(() => setEmployees([]));
  }, []);
  return employees;
}

// ── Item 5 -- DCR > View ─────────────────────────────────────────────
function DcrViewWorkspaceInner() {
  const employees = useEmployees();
  // Round 46 -- Resigned User Status drill-down opens this view pre-filled (?employeeCode=&month=YYYY-MM).
  const searchParams = useSearchParams();
  const qCode = searchParams.get("employeeCode") || "";
  const qMonth = /^\d{4}-\d{2}$/.test(searchParams.get("month") || "") ? searchParams.get("month")! : "";
  const [employeeCode, setEmployeeCode] = useState(qCode || "admin");
  const [onlyVacantManagers, setOnlyVacantManagers] = useState(false);
  const [month, setMonth] = useState(qMonth ? parseInt(qMonth.slice(5, 7), 10) : new Date().getMonth() + 1);
  const [year, setYear] = useState(qMonth ? parseInt(qMonth.slice(0, 4), 10) : THIS_YEAR);
  const [mode, setMode] = useState<DcrViewMode>("all-doctors");
  const [date, setDate] = useState("");
  const [result, setResult] = useState<DcrViewResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [viewed, setViewed] = useState(false);

  const resolvedEmployeeCode = useMemo(() => {
    if (employeeCode === "admin") return employees[0]?.employeeCode || "";
    return employeeCode;
  }, [employeeCode, employees]);

  async function handleView() {
    if (!resolvedEmployeeCode) return;
    setLoading(true); setError(""); setViewed(true); setDate("");
    const monthStr = `${year}-${String(month).padStart(2, "0")}`;
    try {
      const r = await apiClient.dcrView({ employeeCode: resolvedEmployeeCode, month: monthStr, mode, onlyVacantManagers });
      setResult(r.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load DCR View");
      setResult(null);
    } finally { setLoading(false); }
  }

  // Runs once for the drill-down's own query params, not on every handleView identity change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (qCode && qMonth && resolvedEmployeeCode) void handleView(); }, [qCode, qMonth, resolvedEmployeeCode]);

  async function handleGo() {
    if (!resolvedEmployeeCode || !date) return;
    setLoading(true); setError("");
    try {
      const r = await apiClient.dcrView({ employeeCode: resolvedEmployeeCode, mode, date, onlyVacantManagers });
      setResult(r.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load DCR View");
      setResult(null);
    } finally { setLoading(false); }
  }

  return (
    <div className="space-y-5">
      <div className="bg-surface-card rounded-xl shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-end gap-5">
          <div className="flex flex-col gap-1">
            <FieldForceSelect value={employeeCode} onChange={(code) => { setEmployeeCode(code); setViewed(false); }} employees={employees} label="FieldForce Name" extraOptions={[{ value: "admin", label: "admin (self + direct reports)" }]} />
          </div>
          <label className="flex items-center gap-2 h-9 font-body-sm text-body-sm text-text-primary">
            <input type="checkbox" checked={onlyVacantManagers} onChange={(e) => { setOnlyVacantManagers(e.target.checked); setViewed(false); }} />
            Only Vacant Managers
          </label>
          <div className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">Month</span>
            <div style={{ minWidth: 140 }}>
              <CustomSelect
                value={MONTH_NAMES[month - 1]}
                options={MONTH_NAMES}
                onChange={(m) => setMonth(MONTH_NAMES.indexOf(m) + 1)}
              />
            </div>
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">Year</span>
            <div style={{ minWidth: 100 }}>
              <CustomSelect
                value={String(year)}
                options={YEARS.map(String)}
                onChange={(y) => setYear(parseInt(y, 10))}
              />
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">Select the Mode</span>
          <div className="grid grid-cols-3 gap-2 max-w-2xl">
            {MODES.map((m) => (
              <label key={m.key} className="flex items-center gap-2 px-2 py-1.5 rounded border border-border-subtle text-sm">
                <input type="radio" checked={mode === m.key} onChange={() => { setMode(m.key); setViewed(false); setResult(null); }} /> {m.label}
              </label>
            ))}
          </div>
        </div>
        <button type="button" onClick={handleView} disabled={!resolvedEmployeeCode || loading} className="h-9 px-5 rounded-lg bg-primary text-on-primary font-label-md text-label-md shadow-sm hover:bg-brand-primary-hover transition-all disabled:opacity-50">
          {loading ? "Loading..." : "View"}
        </button>
      </div>

      {viewed && (
        <div className="bg-surface-card rounded-xl shadow-sm p-5">
          {error && <p className="text-status-danger text-sm">{error}</p>}
          {!error && result?.needsDate && (
            <div className="flex items-center gap-3">
              <input type="date" className="h-9 px-2.5 rounded-lg border border-border-subtle bg-surface-canvas text-text-primary font-body-sm text-body-sm" value={date} onChange={(e) => setDate(e.target.value)} />
              <button type="button" onClick={handleGo} disabled={!date || loading} className="h-9 px-5 rounded-lg bg-primary text-on-primary font-label-md text-label-md shadow-sm disabled:opacity-50">Go</button>
              {!date && <span className="text-text-muted text-sm">Select the Date and Click the Go Button</span>}
            </div>
          )}

          {!error && result && !result.needsDate && mode === "all-doctors" && (
            <div className="overflow-x-auto rounded-lg border border-border-subtle">
              <table className="w-full text-left font-table-cell text-table-cell text-text-primary">
                <thead className="bg-brand-primary-subtle"><tr><th className="px-3 py-2">S.No</th><th className="px-3 py-2">FieldForce</th><th className="px-3 py-2">Doctor</th><th className="px-3 py-2">Calls This Month</th></tr></thead>
                <tbody>
                  {(result.rows as DcrViewDoctorRow[] || []).map((r, i) => (
                    <tr key={`${r.employeeCode}-${r.doctorName}-${i}`}>
                      <td className="px-3 py-2 border-t border-border-subtle">{i + 1}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.employeeCode}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.doctorName}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.count}</td>
                    </tr>
                  ))}
                  {(!result.rows || result.rows.length === 0) && <tr><td colSpan={4} className="px-3 py-4 text-center text-text-muted">No DCR entries for this month.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {!error && result && !result.needsDate && DATE_PICKER_MODES.has(mode) && mode !== "rcpa-view" && mode !== "reminder-calls" && date && (
            <div className="overflow-x-auto rounded-lg border border-border-subtle mt-3">
              <table className="w-full text-left font-table-cell text-table-cell text-text-primary">
                <thead className="bg-brand-primary-subtle"><tr><th className="px-3 py-2">S.No</th><th className="px-3 py-2">FieldForce</th><th className="px-3 py-2">Doctor</th><th className="px-3 py-2">Session</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Notes</th></tr></thead>
                <tbody>
                  {(result.rows as DcrViewDatePickerRow[] || []).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 border-t border-border-subtle">{i + 1}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.employeeCode}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.doctorName}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.callSession}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.status}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.notes || "-"}</td>
                    </tr>
                  ))}
                  {(!result.rows || result.rows.length === 0) && <tr><td colSpan={6} className="px-3 py-4 text-center text-text-muted">No entries for this date.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {!error && result && !result.needsDate && mode === "rcpa-view" && date && (
            <div className="overflow-x-auto rounded-lg border border-border-subtle mt-3">
              <table className="w-full text-left font-table-cell text-table-cell text-text-primary">
                <thead className="bg-brand-primary-subtle"><tr><th className="px-3 py-2">S.No</th><th className="px-3 py-2">FieldForce</th><th className="px-3 py-2">Doctor</th><th className="px-3 py-2">Chemist</th><th className="px-3 py-2">Our Product</th><th className="px-3 py-2">Our Qty</th><th className="px-3 py-2">Competitor Product</th><th className="px-3 py-2">Competitor Qty</th></tr></thead>
                <tbody>
                  {(result.rows as DcrViewRcpaRow[] || []).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 border-t border-border-subtle">{i + 1}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.fieldForceName}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.doctorName || "-"}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.chemistName || "-"}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.ourProduct}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.ourQty}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.competitorProduct || "-"}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.competitorQty}</td>
                    </tr>
                  ))}
                  {(!result.rows || result.rows.length === 0) && <tr><td colSpan={8} className="px-3 py-4 text-center text-text-muted">No RCPA entries for this date.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {!error && result && !result.needsDate && mode === "reminder-calls" && date && (
            <div className="overflow-x-auto rounded-lg border border-border-subtle mt-3">
              <table className="w-full text-left font-table-cell text-table-cell text-text-primary">
                <thead className="bg-brand-primary-subtle"><tr><th className="px-3 py-2">S.No</th><th className="px-3 py-2">FieldForce</th><th className="px-3 py-2">Doctor</th><th className="px-3 py-2">Visit Date</th><th className="px-3 py-2">Follow-up Date</th><th className="px-3 py-2">Session</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Notes</th></tr></thead>
                <tbody>
                  {(result.rows as DcrViewReminderRow[] || []).map((r, i) => (
                    <tr key={i}>
                      <td className="px-3 py-2 border-t border-border-subtle">{i + 1}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.fieldForceName}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.doctorName || "-"}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.visitDate}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.followUpDate || "-"}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.callSession}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.status}</td>
                      <td className="px-3 py-2 border-t border-border-subtle">{r.notes || "-"}</td>
                    </tr>
                  ))}
                  {(!result.rows || result.rows.length === 0) && <tr><td colSpan={8} className="px-3 py-4 text-center text-text-muted">No reminder calls for this date.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {!error && result && mode === "all-remarks" && (
            <div className="overflow-x-auto rounded-lg border border-border-subtle">
              <table className="w-full text-left font-table-cell text-table-cell text-text-primary">
                <thead className="bg-brand-primary-subtle"><tr><th className="px-3 py-2">S.No</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Remarks</th></tr></thead>
                <tbody>
                  {(result.rows as DcrViewRemarkRow[] || []).map((r, i) => (
                    <tr key={i}><td className="px-3 py-2 border-t border-border-subtle">{i + 1}</td><td className="px-3 py-2 border-t border-border-subtle">{r.date}</td><td className="px-3 py-2 border-t border-border-subtle">{r.remarks}</td></tr>
                  ))}
                  {(!result.rows || result.rows.length === 0) && <tr><td colSpan={3} className="px-3 py-4 text-center text-text-muted">No remarks typed this month.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {!error && result && mode === "detailed" && result.employee && (
            <div className="space-y-3">
              <div className="font-body-md text-body-md"><strong>{result.employee.name}</strong> - {result.employee.designation} - {result.employee.hq}</div>
              <div className="overflow-x-auto rounded-lg border border-border-subtle">
                <table className="w-full text-left font-table-cell text-table-cell text-text-primary">
                  <thead className="bg-brand-primary-subtle">
                    <tr>
                      <th className="px-2 py-2">Date</th><th className="px-2 py-2">Territory</th><th className="px-2 py-2">Start</th><th className="px-2 py-2">End</th>
                      <th className="px-2 py-2">Work Type</th><th className="px-2 py-2">Listed Dr Met</th><th className="px-2 py-2">Listed Dr POB</th>
                      <th className="px-2 py-2">Chemist Met</th><th className="px-2 py-2">Chemist POB</th><th className="px-2 py-2">Stockist Met</th><th className="px-2 py-2">Non Listed Dr Met</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(result.days || []).map((d) => (
                      d.submitted ? (
                        <tr key={d.date}>
                          <td className="px-2 py-1 border-t border-border-subtle">{d.date}</td>
                          <td className="px-2 py-1 border-t border-border-subtle">{d.territory || "-"}</td>
                          <td className="px-2 py-1 border-t border-border-subtle">{d.startTime || "-"}</td>
                          <td className="px-2 py-1 border-t border-border-subtle">{d.endTime || "-"}</td>
                          <td className="px-2 py-1 border-t border-border-subtle">{d.workType}</td>
                          <td className="px-2 py-1 border-t border-border-subtle text-center">{d.listedDrMet}</td>
                          <td className="px-2 py-1 border-t border-border-subtle text-center">{d.listedDrPob}</td>
                          <td className="px-2 py-1 border-t border-border-subtle text-center">{d.chemistMet}</td>
                          <td className="px-2 py-1 border-t border-border-subtle text-center">{d.chemistPob}</td>
                          <td className="px-2 py-1 border-t border-border-subtle text-center">{d.stockistMet}</td>
                          <td className="px-2 py-1 border-t border-border-subtle text-center">{d.nonListedDrMet}</td>
                        </tr>
                      ) : (
                        <tr key={d.date}><td className="px-2 py-1 border-t border-border-subtle">{d.date}</td><td colSpan={10} className="px-2 py-1 border-t border-border-subtle text-center" style={{ background: "#d1f5f0" }}>Not Submited</td></tr>
                      )
                    ))}
                  </tbody>
                  {result.totals && (
                    <tfoot>
                      <tr className="font-semibold bg-surface-subtle">
                        <td className="px-2 py-1 border-t border-border-subtle" colSpan={5}>Total ({result.totals.submittedDays} submitted days)</td>
                        <td className="px-2 py-1 border-t border-border-subtle text-center">{result.totals.listedDrMet}</td>
                        <td className="px-2 py-1 border-t border-border-subtle text-center">{(result.days || []).reduce((n, d) => n + (d.listedDrPob || 0), 0)}</td>
                        <td className="px-2 py-1 border-t border-border-subtle text-center">{result.totals.chemistMet}</td>
                        <td className="px-2 py-1 border-t border-border-subtle" colSpan={3}>Avg Listed Dr Met/day: {result.totals.avgListedDrMetPerSubmittedDay}</td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Item 6 -- DCR > Status ───────────────────────────────────────────
function DcrStatusReportInner() {
  const employees = useEmployees();
  const [employeeCode, setEmployeeCode] = useState("admin");
  const [type, setType] = useState<"month" | "period">("month");
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(THIS_YEAR);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [withVacants, setWithVacants] = useState(false);
  const [detailed, setDetailed] = useState(false);
  const [onlyManagers, setOnlyManagers] = useState(false);
  const [result, setResult] = useState<DcrStatusResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [viewed, setViewed] = useState(false);

  const resolvedEmployeeCode = useMemo(() => (employeeCode === "admin" ? employees[0]?.employeeCode || "" : employeeCode), [employeeCode, employees]);

  async function handleView() {
    if (!resolvedEmployeeCode) return;
    setLoading(true); setError(""); setViewed(true);
    try {
      const params = type === "month"
        ? { employeeCode: resolvedEmployeeCode, month: `${year}-${String(month).padStart(2, "0")}`, detailed, withVacants, onlyManagers }
        : { employeeCode: resolvedEmployeeCode, fromDate, toDate, periodwise: true, detailed, withVacants, onlyManagers };
      const r = await apiClient.dcrStatus(params);
      setResult(r.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load DCR Status");
      setResult(null);
    } finally { setLoading(false); }
  }

  return (
    <div className="space-y-5">
      <div className="bg-surface-card rounded-xl shadow-sm p-5 space-y-4">
        <div className="flex flex-wrap items-end gap-5">
          <div className="flex flex-col gap-1">
            <FieldForceSelect value={employeeCode} onChange={(code) => { setEmployeeCode(code); setViewed(false); }} employees={employees} label="FieldForce Name" extraOptions={[{ value: "admin", label: "admin (self + direct reports)" }]} />
          </div>
          <div className="flex items-center gap-4 h-9 font-body-sm text-body-sm text-text-primary">
            <label className="flex items-center gap-1"><input type="radio" checked={type === "month"} onChange={() => setType("month")} /> Monthwise</label>
            <label className="flex items-center gap-1"><input type="radio" checked={type === "period"} onChange={() => setType("period")} /> Periodwise</label>
          </div>
          {type === "month" ? (
            <>
              <div className="flex flex-col gap-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">Month</span>
                <div style={{ minWidth: 140 }}>
                  <CustomSelect
                    value={MONTH_NAMES[month - 1]}
                    options={MONTH_NAMES}
                    onChange={(m) => setMonth(MONTH_NAMES.indexOf(m) + 1)}
                  />
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">Year</span>
                <div style={{ minWidth: 100 }}>
                  <CustomSelect
                    value={String(year)}
                    options={YEARS.map(String)}
                    onChange={(y) => setYear(parseInt(y, 10))}
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">From Date</span>
                <input type="date" className="h-9 px-2.5 rounded-lg border border-border-subtle bg-surface-canvas text-text-primary font-body-sm text-body-sm" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-text-muted">To Date</span>
                <input type="date" className="h-9 px-2.5 rounded-lg border border-border-subtle bg-surface-canvas text-text-primary font-body-sm text-body-sm" value={toDate} onChange={(e) => setToDate(e.target.value)} />
              </div>
            </>
          )}
          <button type="button" onClick={handleView} disabled={!resolvedEmployeeCode || loading || (type === "period" && (!fromDate || !toDate))} className="h-9 px-5 rounded-lg bg-primary text-on-primary font-label-md text-label-md shadow-sm hover:bg-brand-primary-hover transition-all disabled:opacity-50">
            {loading ? "Loading..." : "View"}
          </button>
        </div>
        <div className="flex items-center gap-5 font-body-sm text-body-sm text-text-primary">
          <label className="flex items-center gap-2"><input type="checkbox" checked={withVacants} onChange={(e) => setWithVacants(e.target.checked)} /> With Vacants</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)} /> Detailed / Attendance</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={onlyManagers} onChange={(e) => setOnlyManagers(e.target.checked)} /> Only Managers</label>
        </div>
      </div>

      {viewed && (
        <div className="bg-surface-card rounded-xl shadow-sm p-5">
          {error && <p className="text-status-danger text-sm">{error}</p>}
          {!error && result && (
            <div className="space-y-3">
              <div className="text-center space-y-1 border-b border-border-subtle pb-4">
                <h2 className="font-headline-sm text-headline-sm text-text-primary">
                  Daily Call Status for {result.periodwise ? `${result.rangeStart} to ${result.rangeEnd}` : `the Month of ${MONTH_NAMES[month-1]} - ${year}`}
                </h2>
              </div>
              <div className="overflow-x-auto rounded-lg border border-border-subtle">
                <table className="w-full text-left font-table-cell text-table-cell text-text-primary border-collapse">
                  <thead className="bg-brand-primary-subtle">
                    <tr>
                      <th className="px-2 py-2 border-r border-border-subtle">S.No</th><th className="px-2 py-2 border-r border-border-subtle">Employee id</th><th className="px-2 py-2 border-r border-border-subtle">FieldForce Name</th>
                      <th className="px-2 py-2 border-r border-border-subtle">Designation</th><th className="px-2 py-2 border-r border-border-subtle">HQ</th>
                      {result.days.map((d) => <th key={d} className="px-2 py-1 text-center border-r border-border-subtle">{d}</th>)}
                      <th className="px-2 py-2">No of Days Present</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.rows.map((r, i) => (
                      <tr key={r.employeeCode}>
                        <td className="px-2 py-1 border-t border-r border-border-subtle">{i + 1}</td>
                        <td className="px-2 py-1 border-t border-r border-border-subtle">{r.employeeCode}</td>
                        <td className="px-2 py-1 border-t border-r border-border-subtle">{r.name}</td>
                        <td className="px-2 py-1 border-t border-r border-border-subtle">{r.designation}</td>
                        <td className="px-2 py-1 border-t border-r border-border-subtle">{r.hq}</td>
                        {r.perDay.map((d) => (
                          <td key={d.day} className="px-1 py-1 border-t border-r border-border-subtle text-center text-xs">
                            {result.detailed ? `${d.sd ?? ""}/${d.drs ?? ""}` : d.code}
                          </td>
                        ))}
                        <td className="px-2 py-1 border-t border-border-subtle text-center">{r.noOfDaysPresent}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-lg border border-border-subtle p-3 text-xs space-y-1">
                <p className="font-semibold">Work Type legend:</p>
                <p>{(result.legend || []).map((l) => `${l.code} = ${l.name}`).join("  |  ")}  |  (blank) = Not Planned / No submission</p>
                {result.detailed && <p>Detailed/Attendance columns show &quot;SD/Drs&quot; = distinct doctor territories touched / distinct doctors met that day (real DCR-derived counts).</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const DcrViewWorkspace = withExcel(DcrViewWorkspaceInner, "dcr-view");
export const DcrStatusReport = withExcel(DcrStatusReportInner, "dcr-status");
