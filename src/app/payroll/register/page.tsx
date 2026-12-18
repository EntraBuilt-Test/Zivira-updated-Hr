"use client";

// Dec 2026 -- Verify (greytHR style): Salary Register = every employee's earnings, deductions and net pay for
// the month with totals; Payroll Difference = net pay vs previous month, to catch mistakes before locking.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type RegisterRow, type PayrollPersonBase } from "@/lib/api-client";
import { PayrollFrame, SearchBox, StatusPill, Empty, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet } from "@/components/payroll-ui";

const n = (v: unknown) => Number(v) || 0;
const COLS: [string, (r: RegisterRow) => number][] = [
  ["Basic", (r) => n(r.basic)], ["HRA", (r) => n(r.hra)], ["Allowance", (r) => n(r.allowance)], ["Arrears", (r) => n(r.arrears)], ["Incentive", (r) => n(r.incentive)], ["OT", (r) => n(r.otAmount)],
  ["Gross", (r) => n(r.gross)], ["LOP Days", (r) => n(r.lwpDays)], ["LOP Ded.", (r) => n(r.lwpDeduction)], ["PF", (r) => n(r.pfEmployee)], ["ESI", (r) => n(r.esiEmployee)], ["PT", (r) => n(r.professionalTax)],
  ["TDS", (r) => n(r.estimatedTax)], ["Loan", (r) => n(r.loanDeduction)], ["Reimb.", (r) => n(r.reimbursement)], ["Net Pay", (r) => n(r.netPay)],
];

export default function SalaryRegisterPage() {
  const [month, setMonth] = useState(thisMonth());
  const [tab, setTab] = useState<"register" | "difference">("register");
  const [rows, setRows] = useState<RegisterRow[]>([]);
  const [dropped, setDropped] = useState<(PayrollPersonBase & { prevNet: number })[]>([]);
  const [prevMonth, setPrevMonth] = useState("");
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [onlyBig, setOnlyBig] = useState(true);

  useEffect(() => { const t = new URLSearchParams(window.location.search).get("tab"); if (t === "difference") setTab("difference"); }, []);
  const load = useCallback(async (m: string) => {
    setLoading(true);
    try { const r = await apiClient.payrollRegister(m); setRows(r.data.rows); setDropped(r.data.droppedOut); setPrevMonth(r.data.previousMonth); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);

  const list = useMemo(() => rows.filter((r) => matches(q, r.name, r.employeeCode, r.territory, r.designation)), [rows, q]);
  const totals = useMemo(() => COLS.map(([, f]) => list.reduce((s, r) => s + f(r), 0)), [list]);
  const diffs = useMemo(() => list.map((r) => ({ r, diff: r.prevNet === null ? null : n(r.netPay) - r.prevNet })).filter(({ r, diff }) => !onlyBig || diff === null || Math.abs(diff) >= 1 || n(r.lwpDays) !== n(r.prevLwp)), [list, onlyBig]);

  function excel() {
    if (tab === "register") void exportSheet(`Salary_Register_${month}`, `Salary Register - ${monthLabel(month)}`, ["Employee No", "Name", "Designation", "HQ", "Working Days", ...COLS.map(([l]) => l), "Status"], [...list.map((r) => [r.employeeCode, r.name, r.designation, r.territory, n(r.workingDays), ...COLS.map(([, f]) => f(r)), r.status]), ["", "TOTAL", "", "", "", ...totals, ""]], "Salary Register");
    else void exportSheet(`Payroll_Difference_${month}`, `Payroll Difference - ${monthLabel(month)} vs ${prevMonth ? monthLabel(prevMonth) : ""}`, ["Employee No", "Name", "HQ", "Previous Net", "This Month Net", "Difference", "Previous LOP", "This LOP", "Note"], [...diffs.map(({ r, diff }) => [r.employeeCode, r.name, r.territory, r.prevNet, n(r.netPay), diff, r.prevLwp, n(r.lwpDays), r.prevNet === null ? "New this month" : ""]), ...dropped.map((d) => [d.employeeCode, d.name, d.territory, d.prevNet, null, null, null, null, "Not in this month"])]);
  }

  return (
    <PayrollFrame title={tab === "register" ? "Salary Register" : "Payroll Difference"} crumb="Verify" month={month} onMonth={setMonth}
      help={tab === "register" ? <>Every employee&apos;s earnings, deductions and <strong>net pay</strong> for {monthLabel(month)}, with totals. Check it before you lock the payroll.</> : <>Net pay of {monthLabel(month)} compared with {prevMonth ? monthLabel(prevMonth) : "the previous month"}. Big changes, new employees and people missing this month are shown so mistakes are caught before locking.</>}
      actions={<button type="button" className={cls.btn} onClick={excel}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>}>
      <div className="flex gap-1.5">
        {([["register", "Salary Register", "table_view"], ["difference", "Payroll Difference", "compare_arrows"]] as const).map(([k, l, i]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg ${tab === k ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant"}`}><span className="material-symbols-outlined text-[18px]">{i}</span>{l}</button>
        ))}
      </div>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <div className="flex items-center gap-3"><SearchBox value={q} onChange={setQ} />{tab === "difference" && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyBig} onChange={(e) => setOnlyBig(e.target.checked)} />Only changes</label>}</div>
          <div className="text-sm text-on-surface-variant">{rows.length} employee(s) · Net <strong>{inr(rows.reduce((s, r) => s + n(r.netPay), 0))}</strong></div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : rows.length === 0 ? <Empty text={`Payroll is not processed for ${monthLabel(month)} yet.`} /> : tab === "register" ? (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr><th className={`${cls.th} sticky left-0 bg-surface-container-low`}>Employee</th><th className={cls.th}>HQ</th><th className={`${cls.th} text-right`}>Days</th>{COLS.map(([l]) => <th key={l} className={`${cls.th} text-right`}>{l}</th>)}<th className={cls.th}>Status</th></tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className={cls.tr}>
                    <td className={`${cls.td} sticky left-0 bg-surface-container-lowest`}><div className="font-semibold whitespace-nowrap">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode}</div></td>
                    <td className={cls.td}>{r.territory || "—"}</td><td className={cls.num}>{n(r.workingDays)}</td>
                    {COLS.map(([l, f]) => <td key={l} className={cls.num} style={l === "Net Pay" ? { fontWeight: 700, color: f(r) < 0 ? "#b91c1c" : undefined } : l === "Gross" ? { fontWeight: 600 } : undefined}>{l === "LOP Days" ? f(r) || "–" : f(r) ? inr(f(r)) : "–"}</td>)}
                    <td className={cls.td}><StatusPill status={r.status} /></td>
                  </tr>
                ))}
                <tr className="bg-surface-container-low font-bold sticky bottom-0"><td className={`${cls.td} sticky left-0 bg-surface-container-low`}>TOTAL ({list.length})</td><td /><td />{totals.map((t, i) => <td key={i} className={cls.num}>{COLS[i][0] === "LOP Days" ? t : inr(t)}</td>)}<td /></tr>
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr><th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={`${cls.th} text-right`}>{prevMonth ? monthLabel(prevMonth) : "Previous"} Net</th><th className={`${cls.th} text-right`}>{monthLabel(month)} Net</th><th className={`${cls.th} text-right`}>Difference</th><th className={`${cls.th} text-right`}>LOP (prev → now)</th><th className={cls.th}>Note</th></tr></thead>
              <tbody>
                {diffs.map(({ r, diff }) => (
                  <tr key={r.id} className={cls.tr}>
                    <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode}</div></td>
                    <td className={cls.td}>{r.territory || "—"}</td>
                    <td className={cls.num}>{r.prevNet === null ? "—" : inr(r.prevNet)}</td><td className={cls.num}><strong>{inr(n(r.netPay))}</strong></td>
                    <td className={cls.num}>{diff === null ? "—" : <span className="font-semibold" style={{ color: diff > 0 ? "#047857" : diff < 0 ? "#b91c1c" : "#94a3b8" }}>{diff > 0 ? "+" : ""}{inr(diff)}</span>}</td>
                    <td className={cls.num}>{r.prevLwp === null ? "—" : `${r.prevLwp} → ${n(r.lwpDays)}`}</td>
                    <td className={cls.td}>{r.prevNet === null ? <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#dbeafe", color: "#1e40af" }}>New this month</span> : ""}</td>
                  </tr>
                ))}
                {dropped.map((d) => (
                  <tr key={`d-${d.employeeCode}`} className={cls.tr} style={{ background: "#fef2f2" }}>
                    <td className={cls.td}><div className="font-semibold">{d.name}</div><div className="text-[12px] text-on-surface-variant">#{d.employeeCode}</div></td>
                    <td className={cls.td}>{d.territory || "—"}</td><td className={cls.num}>{inr(d.prevNet)}</td><td className={cls.num}>—</td><td className={cls.num}>—</td><td className={cls.num}>—</td>
                    <td className={cls.td}><span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#fee2e2", color: "#991b1b" }}>Not in this month</span></td>
                  </tr>
                ))}
                {diffs.length === 0 && dropped.length === 0 && <tr><td colSpan={7}><Empty icon="task_alt" text="No changes from last month." /></td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PayrollFrame>
  );
}
