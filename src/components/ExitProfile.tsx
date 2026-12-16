"use client";

// Dec 2026 -- profile of a resigned / inactive employee (opened from the Exit tab or the Directory).
// Only what HR needs for the exit: name, code, Head Quarter, joining date, end date, total tenure,
// and tabs Payroll (last month salary, bonus, LTA), Leave Balance, Deduction (loans / advances), PF / ESI.
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient, type Employee, type ExitSummary } from "@/lib/api-client";

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const d10 = (v: unknown) => (v ? s(v).slice(0, 10) : "");
const showDate = (v: unknown) => { const d = d10(v); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : "—"; };
const rs = (n: number | null | undefined) => (n === null || n === undefined ? "—" : `₹ ${Math.round(n).toLocaleString("en-IN")}`);
const monthName = (m?: string | null) => { if (!m) return "—"; try { return new Date(`${m}-01T00:00:00`).toLocaleString("en-IN", { month: "long", year: "numeric" }); } catch { return m; } };
function tenure(join: unknown, end: unknown) {
  const a = d10(join), b = d10(end) || new Date().toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a)) return "—";
  const [y1, m1, x1] = a.split("-").map(Number); const [y2, m2, x2] = b.split("-").map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1) - (x2 < x1 ? 1 : 0);
  if (months < 0) return "—";
  const y = Math.floor(months / 12); months %= 12;
  const parts = [y ? `${y} year${y > 1 ? "s" : ""}` : "", months ? `${months} month${months > 1 ? "s" : ""}` : ""].filter(Boolean);
  return parts.length ? parts.join(" ") : "Less than a month";
}

type Tab = "payroll" | "ctc" | "leave" | "deduction" | "pfesi";
const TABS: { key: Tab; label: string }[] = [
  { key: "payroll", label: "Payroll" }, { key: "ctc", label: "Salary (CTC)" }, { key: "leave", label: "Leave Balance" }, { key: "deduction", label: "Deduction" }, { key: "pfesi", label: "PF / ESI" }
];

export function ExitProfile({ employee }: { employee: Employee }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("payroll");
  const [data, setData] = useState<ExitSummary | null>(null);
  const [error, setError] = useState("");
  const [ctc, setCtc] = useState<Array<Record<string, unknown>> | null>(null);
  useEffect(() => {
    apiClient.employeeCtc(s(employee.employeeCode)).then((r) => setCtc(r.data as Array<Record<string, unknown>>)).catch(() => setCtc([]));
  }, [employee.employeeCode]);
  useEffect(() => {
    apiClient.exitSummary(s(employee.employeeCode)).then((r) => setData(r.data)).catch((e) => setError(e instanceof Error ? e.message : "Unable to load"));
  }, [employee.employeeCode]);
  const endDate = data?.leftDate ?? (employee as Record<string, unknown>).leftDate ?? null;

  const box = "bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-6 mt-6";
  const label = "text-sm text-gray-500 dark:text-gray-400 mb-1";
  const value = "font-medium text-gray-900 dark:text-gray-100";
  const stat = (l: string, v: string, note?: string, color?: string) => (
    <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4">
      <p className={label}>{l}</p>
      <p className="text-2xl font-bold" style={{ color: color ?? undefined }}>{v}</p>
      {note ? <p className="text-xs text-gray-500 mt-1">{note}</p> : null}
    </div>
  );
  const empty = (t: string) => <p className="text-gray-500 dark:text-gray-400 text-center py-6">{t}</p>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button type="button" onClick={() => (window.history.length > 1 ? router.back() : router.push("/exit"))}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
          <span aria-hidden>←</span> Back
        </button>
        <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-200">Employee Profile</h1>
      </div>

      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm overflow-hidden">
        <div className="p-8 flex items-start gap-8 border-b border-gray-100 dark:border-gray-800">
          <div className="w-24 h-24 bg-gray-100 text-gray-500 rounded-full flex items-center justify-center text-3xl font-bold">{s(employee.name).slice(0, 1).toUpperCase()}</div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100">{employee.name}</h2>
            <p className="text-gray-500 dark:text-gray-400 font-medium">{employee.employeeCode}</p>
            <div className="flex gap-3 mt-4 text-sm">
              <span className="px-3 py-1 rounded-full font-medium" style={{ background: "#fee2e2", color: "#b91c1c" }}>Left the company</span>
            </div>
          </div>
        </div>
        <div className="p-8 grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-12">
          <div><p className={label}>Head Quarter</p><p className={value}>{s(employee.territory) || "—"}</p></div>
          <div><p className={label}>Joining Date</p><p className={value}>{showDate(employee.joinDate)}</p></div>
          <div><p className={label}>End Date</p><p className={value}>{showDate(endDate)}</p></div>
          <div><p className={label}>Total Tenure</p><p className={value}>{tenure(employee.joinDate, endDate)}</p></div>
        </div>
      </div>

      <div className="flex border-b border-gray-200 dark:border-gray-800 mt-6 overflow-x-auto">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)}
            className={`px-6 py-3 font-medium whitespace-nowrap ${tab === t.key ? "border-b-2 border-orange-600 text-orange-600" : "text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {error ? <div className="px-4 py-2 rounded-lg text-sm" style={{ background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>{error}</div> : null}
      {!data && !error ? <div className={box}>{empty("Loading…")}</div> : null}

      {data && tab === "payroll" && (
        <div className={box}>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {stat("Pending Salary", rs(data.payroll.pending.total), data.payroll.pending.items.length ? `${data.payroll.pending.items.length} month(s) not paid yet${data.payroll.pending.hasEstimate ? " (includes estimate)" : ""}` : "Nothing pending", data.payroll.pending.total ? "#b45309" : undefined)}
            {stat("Last Month Salary", rs(data.payroll.lastMonth?.netPay), data.payroll.lastMonth ? `${monthName(data.payroll.lastMonth.month)} · net pay (gross ${rs(data.payroll.lastMonth.gross)})` : "No payroll run yet")}
            {stat("Bonus", rs(data.payroll.bonusAnnual), data.payroll.bonusMonthly !== null ? `Per year (${rs(data.payroll.bonusMonthly)} per month) - from CTC` : "No CTC loaded")}
            {stat("LTA", rs(data.payroll.ltaAnnual), data.payroll.ltaMonthly !== null ? `Per year (${rs(data.payroll.ltaMonthly)} per month) - from CTC` : "No CTC loaded")}
          </div>
          {data.payroll.lastMonth ? (
            <p className="text-xs text-gray-500 mt-4">
              Last payroll: {monthName(data.payroll.lastMonth.month)} · {data.payroll.lastMonth.workingDays ?? "—"} working days
              {data.payroll.lastMonth.lwpDays ? ` · ${data.payroll.lastMonth.lwpDays} loss-of-pay day(s)` : ""}
              {data.payroll.lastMonth.incentive ? ` · incentive ${rs(data.payroll.lastMonth.incentive)}` : ""}
              {` · ${data.payroll.lastMonth.status === "LOCKED" ? "paid" : data.payroll.lastMonth.status === "HR_APPROVED" ? "approved" : "draft"}`}
            </p>
          ) : null}
          {data.payroll.pending.items.length > 0 && (
            <div className="mt-5">
              <h4 className="font-semibold text-gray-800 dark:text-gray-200 mb-2">Pending salary</h4>
              <table className="w-full text-left text-sm">
                <thead className="text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                  <tr><th className="py-2">Month</th><th className="py-2">Status</th><th className="py-2 text-right">Amount</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {data.payroll.pending.items.map((p) => (
                    <tr key={p.month + p.status} className="text-gray-800 dark:text-gray-200">
                      <td className="py-2">{monthName(p.month)}{p.days ? <span className="text-xs text-gray-500"> · {p.days} day(s)</span> : null}</td>
                      <td className="py-2">{p.status === "NOT_RUN" ? "Payroll not run yet (estimate from CTC)" : p.status === "HR_APPROVED" ? "Approved, not paid" : "Draft, not paid"}</td>
                      <td className="py-2 text-right font-semibold">{p.amount === null ? "—" : rs(p.amount)}</td>
                    </tr>
                  ))}
                  <tr className="font-bold text-gray-900 dark:text-gray-100"><td className="py-2" colSpan={2}>Total pending</td><td className="py-2 text-right">{rs(data.payroll.pending.total)}</td></tr>
                </tbody>
              </table>
              {data.payroll.pending.noCtcForEstimate ? <p className="text-xs mt-2" style={{ color: "#b45309" }}>No CTC loaded, so months without a payroll run cannot be estimated. Load the CTC or run payroll for these months.</p> : null}
              {data.payroll.pending.hasEstimate && !data.payroll.pending.noCtcForEstimate ? <p className="text-xs text-gray-500 mt-2">Estimate = CTC gross monthly × days worked ÷ days in month (before LOP / deductions). Only months from when payroll started in the system are counted (only the exit month if payroll was never run). Run payroll for the exact amount.</p> : null}
            </div>
          )}
        </div>
      )}

      {tab === "ctc" && (() => {
        const rows: [string, string, boolean?][] = [
          ["Basic", "basic"], ["HRA", "hra"], ["Edu", "edu"], ["Medical", "medical"], ["Uniform", "uniform"], ["Bonus", "bonus"], ["LTA", "lta"],
          ["Supplementary Allowance", "supplementary"], ["Gross Monthly", "grossMonthly", true], ["Gross Annual", "grossAnnual", true],
          ["PF (annual)", "pf"], ["Bonus (annual)", "bonusAnnual"], ["Gratuity (annual)", "gratuityAnnual"], ["LTA (annual)", "ltaAnnual"], ["Total CTC (annual)", "totalCtc", true]
        ];
        const cols = (ctc ?? []).slice().sort((a, b) => (a.version === "CURRENT" ? -1 : 1) - (b.version === "CURRENT" ? -1 : 1));
        const money = (v: unknown) => (typeof v === "number" ? `₹ ${Math.round(v).toLocaleString("en-IN")}` : "—");
        return (
          <div className={box}>
            {ctc === null ? empty("Loading…") : cols.length === 0 ? empty("No CTC loaded for this employee.") : (
              <table className="w-full text-left text-sm">
                <thead className="text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                  <tr>
                    <th className="py-2">Component</th>
                    {cols.map((c) => (
                      <th key={String(c.version)} className="py-2 text-right">
                        {c.version === "CURRENT" ? "Current" : "Revised"}
                        {c.effectiveFrom ? <span className="block text-xs font-normal">from {showDate(c.effectiveFrom)}</span> : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {rows.map(([lbl, k, strong]) => (
                    <tr key={k} className={strong ? "font-semibold text-gray-900 dark:text-gray-100" : "text-gray-700 dark:text-gray-300"}>
                      <td className="py-2">{lbl}</td>
                      {cols.map((c) => <td key={String(c.version)} className="py-2 text-right">{money(c[k])}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        );
      })()}

      {data && tab === "leave" && (
        <div className={box}>
          {!data.leave ? empty("No leave entitlement found for this employee (Leave Entitlement - Entry).") : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                {stat("Balance Leave", String(data.leave.rows.reduce((t, r) => t + r.balance, 0)), `Total days left${data.leave.year ? ` in ${data.leave.year}` : ""}`, "#047857")}
                {data.leave.rows.map((r) => stat(r.label, String(r.balance), `${r.taken} taken of ${r.quota}`))}
              </div>
              <table className="w-full text-left text-sm">
                <thead className="text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                  <tr><th className="py-2">Leave Type</th><th className="py-2 text-right">Allowed</th><th className="py-2 text-right">Taken</th><th className="py-2 text-right">Balance</th></tr>
                </thead>
                <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                  {data.leave.rows.map((r) => (
                    <tr key={r.type} className="text-gray-800 dark:text-gray-200"><td className="py-2">{r.label} ({r.type})</td><td className="py-2 text-right">{r.quota}</td><td className="py-2 text-right">{r.taken}</td><td className="py-2 text-right font-semibold">{r.balance}</td></tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </div>
      )}

      {data && tab === "deduction" && (
        <div className={box}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            {stat("Amount to Recover", rs(data.deductions.outstanding), "Loans / advances still to be repaid", data.deductions.outstanding ? "#b91c1c" : undefined)}
          </div>
          {data.deductions.loans.length === 0 ? empty("No loans or advances on record.") : (
            <table className="w-full text-left text-sm">
              <thead className="text-gray-500 dark:text-gray-400 border-b border-gray-100 dark:border-gray-800">
                <tr><th className="py-2">Loan / Advance</th><th className="py-2">Started</th><th className="py-2 text-right">Amount</th><th className="py-2 text-right">EMI</th><th className="py-2 text-right">Balance</th><th className="py-2">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-50 dark:divide-gray-800">
                {data.deductions.loans.map((l) => (
                  <tr key={l.id} className="text-gray-800 dark:text-gray-200">
                    <td className="py-2">{l.reason || "Loan"}</td><td className="py-2">{l.startMonth}</td>
                    <td className="py-2 text-right">{rs(l.principal)}</td><td className="py-2 text-right">{rs(l.emiAmount)}</td>
                    <td className="py-2 text-right font-semibold">{rs(l.remainingBalance)}</td><td className="py-2">{l.status === "ACTIVE" ? "Active" : "Closed"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {data && tab === "pfesi" && (
        <div className={box}>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            {stat("PF - Employee", rs(data.pfEsi.pfEmployee), `${data.pfEsi.months} month(s) of payroll`)}
            {stat("PF - Employer", rs(data.pfEsi.pfEmployer))}
            {stat("ESI - Employee", rs(data.pfEsi.esiEmployee))}
            {stat("ESI - Employer", rs(data.pfEsi.esiEmployer))}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-y-4 gap-x-12 text-sm">
            <div><p className={label}>PF UAN</p><p className={value}>{data.pfEsi.uan || "—"}</p></div>
            <div><p className={label}>ESI Number</p><p className={value}>{data.pfEsi.esiNumber || "—"}</p></div>
            <div><p className={label}>PF as per CTC (per year)</p><p className={value}>{rs(data.pfEsi.ctcPfAnnual)}</p></div>
          </div>
          {data.pfEsi.lastMonth ? (
            <p className="text-xs text-gray-500 mt-4">Last month ({monthName(data.pfEsi.lastMonth.month)}): PF {rs(data.pfEsi.lastMonth.pfEmployee)} + {rs(data.pfEsi.lastMonth.pfEmployer)} · ESI {rs(data.pfEsi.lastMonth.esiEmployee)} + {rs(data.pfEsi.lastMonth.esiEmployer)} (employee + employer)</p>
          ) : <p className="text-xs text-gray-500 mt-4">No payroll run yet, so no PF / ESI deducted.</p>}
        </div>
      )}
    </div>
  );
}
