"use client";

// Payroll > Verify > Salary Statement (Dec 2026) - like greytHR "Quick Statement": one row per employee,
// every earning and deduction column, filters, compare with last month, Export to Excel.
import { useCallback, useEffect, useMemo, useState } from "react";
import { PayrollFrame } from "@/components/payroll-ui";
import { Dropdown } from "@/components/Dropdown";
import { apiClient, type SalaryStatementRow } from "@/lib/api-client";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const lastMonth = () => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const money = (v: unknown) => (typeof v === "number" ? v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "-");
const dmy = (v: unknown) => { const d = String(v ?? "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "-"; };
const STATUS: Record<string, string> = { PROBATION: "Probation", TRAINEE: "Trainee", CONFIRMED: "Confirmed" };

type Col = { k: keyof SalaryStatementRow | "diff"; label: string; kind?: "money" | "days" | "date" | "text" };
const BASE_COLS: Col[] = [
  { k: "joinDate", label: "Join Date", kind: "date" },
  { k: "workingDays", label: "Working Days", kind: "days" },
  { k: "lopDays", label: "LOP", kind: "days" },
  { k: "effectiveDays", label: "Emp Effective Workdays", kind: "days" },
  { k: "basic", label: "Basic" }, { k: "hra", label: "HRA" },
  { k: "edu", label: "Education" }, { k: "medical", label: "Medical Allowance" }, { k: "uniform", label: "Uniform" },
  { k: "bonus", label: "Bonus" }, { k: "lta", label: "Monthly LTA" }, { k: "supplementary", label: "Supplementary Allowance" },
  { k: "otherAllowance", label: "Other Allowance" },
  { k: "arrears", label: "Arrears" }, { k: "incentive", label: "Incentive" }, { k: "ot", label: "OT" },
  { k: "gross", label: "Gross" },
  { k: "pf", label: "PF" }, { k: "esi", label: "ESI" }, { k: "profTax", label: "Prof Tax" }, { k: "incomeTax", label: "Income Tax" }, { k: "loan", label: "Loan" },
  { k: "totalDeductions", label: "Total Deductions" },
  { k: "reimbursement", label: "Reimbursement" },
  { k: "netPay", label: "Net Pay" }
];

export default function SalaryStatementPage() {
  const [month, setMonth] = useState("");
  // ?month=YYYY-MM (from "View Salary Statement" after processing), else last month
  useEffect(() => { let m = ""; try { m = new URLSearchParams(window.location.search).get("month") || ""; } catch { /* ignore */ } setMonth(/^\d{4}-\d{2}$/.test(m) ? m : lastMonth()); }, []);
  const [rows, setRows] = useState<SalaryStatementRow[] | null>(null);
  const [error, setError] = useState("");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [q, setQ] = useState("");
  const [compare, setCompare] = useState(false);

  const load = useCallback(async (m: string) => {
    setRows(null); setError("");
    try { const r = await apiClient.payrollStatement(m); setRows(r.data.rows); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load"); setRows([]); }
  }, []);
  useEffect(() => { if (month) void load(month); }, [month, load]);

  const categories = useMemo(() => Array.from(new Set((rows ?? []).map((r) => r.division).filter(Boolean))).sort(), [rows]);
  const shown = useMemo(() => (rows ?? []).filter((r) =>
    (category === "ALL" || r.division.toLowerCase() === category.toLowerCase())
    && (status === "ALL" || r.employmentStatus === status)
    && (!q || `${r.employeeCode} ${r.name}`.toLowerCase().includes(q.toLowerCase()))), [rows, category, status, q]);
  // hide component columns that are 0 for everybody (e.g. Other Allowance when CTC is loaded)
  const cols = useMemo(() => {
    const list = BASE_COLS.filter((c) => {
      if (c.kind) return true;
      if (["basic", "hra", "gross", "totalDeductions", "netPay", "pf", "esi", "profTax", "loan"].includes(String(c.k))) return true;
      return (rows ?? []).some((r) => Number(r[c.k as keyof SalaryStatementRow] || 0) !== 0);
    });
    return compare ? [...list, { k: "prevNetPay", label: "Last Month Net Pay" } as Col, { k: "diff", label: "Difference" } as Col] : list;
  }, [rows, compare]);
  const cell = (r: SalaryStatementRow, c: Col) => {
    if (c.k === "diff") return r.prevNetPay === null ? "-" : money(r.netPay - r.prevNetPay);
    const v = r[c.k as keyof SalaryStatementRow];
    if (c.kind === "date") return dmy(v);
    if (c.kind === "days") return Number(v ?? 0).toFixed(2);
    return v === null || v === undefined ? "-" : money(v);
  };
  const totals = useMemo(() => {
    const t: Record<string, number> = {};
    for (const c of cols) if (!c.kind && c.k !== "diff") t[c.k] = shown.reduce((s, r) => s + Number(r[c.k as keyof SalaryStatementRow] || 0), 0);
    return t;
  }, [cols, shown]);

  async function exportExcel() {
    const XLSX = await import("xlsx");
    const head = ["#", "Employee No", "Name", "Category", "Employment Status", ...cols.map((c) => c.label)];
    const body = shown.map((r, i) => [i + 1, r.employeeCode, r.name, r.division, STATUS[r.employmentStatus] ?? r.employmentStatus, ...cols.map((c) => {
      if (c.k === "diff") return r.prevNetPay === null ? "" : r.netPay - r.prevNetPay;
      const v = r[c.k as keyof SalaryStatementRow];
      return c.kind === "date" ? dmy(v) : v ?? "";
    })]);
    const ws = XLSX.utils.aoa_to_sheet([head, ...body]);
    ws["!cols"] = head.map((h, i) => ({ wch: i === 2 ? 28 : Math.max(10, String(h).length + 2) }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Salary Statement");
    XLSX.writeFile(wb, `Salary_Statement_${month}.xlsx`);
  }

  const [y, mm] = (month || lastMonth()).split("-").map(Number);
  const btn = "h-10 px-4 rounded-md text-sm font-semibold border";
  return (
    <PayrollFrame title={`Salary Statement - ${MON[mm - 1]} ${y}`} month={month || lastMonth()} onMonth={setMonth}>
      <section className="flex flex-wrap items-center gap-2">
        <div className="w-48"><Dropdown value={category} onChange={(e) => setCategory(e.target.value)}><option value="ALL">Category: All</option>{categories.map((c) => <option key={c} value={c}>Category: {c}</option>)}</Dropdown></div>
        <div className="w-60"><Dropdown value={status} onChange={(e) => setStatus(e.target.value)}><option value="ALL">Employment Status: All</option><option value="PROBATION">Probation</option><option value="TRAINEE">Trainee</option><option value="CONFIRMED">Confirmed</option></Dropdown></div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Employee: name or code" className="h-10 w-60 px-3 rounded-md border border-gray-300 text-sm bg-white" />
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => setCompare((c) => !c)} className={btn} style={compare ? { background: "#ea580c", color: "#fff", borderColor: "#ea580c" } : { color: "#ea580c", borderColor: "#ea580c", background: "#fff" }}>{compare ? "Hide Comparison" : "Compare Monthly Salary Statement"}</button>
          <button type="button" onClick={() => void exportExcel()} disabled={!shown.length} className={`${btn} disabled:opacity-50`} style={{ color: "#2563eb", borderColor: "#2563eb", background: "#fff" }}>Export to Excel</button>
        </div>
      </section>
      {error && <p className="text-sm text-red-600">{error}</p>}
      <section className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-auto" style={{ maxHeight: "65vh" }}>
          <table className="text-[13px] border-collapse min-w-full">
            <thead>
              <tr>
                {["#", "Employee No", "Name"].map((h, i) => (
                  <th key={h} className="sticky top-0 z-20 px-3 py-3 text-left text-[12px] font-semibold uppercase tracking-wide whitespace-nowrap border-b border-gray-200"
                    style={{ background: "#f1f5f9", color: "#475569", left: i === 0 ? 0 : i === 1 ? 44 : 144, position: "sticky", minWidth: i === 0 ? 44 : i === 1 ? 100 : 200 }}>{h}</th>
                ))}
                {cols.map((c) => <th key={String(c.k)} className="sticky top-0 z-10 px-3 py-3 text-right text-[12px] font-semibold uppercase tracking-wide border-b border-gray-200" style={{ background: "#f1f5f9", color: "#475569", minWidth: 120 }}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows === null ? <tr><td colSpan={cols.length + 3} className="p-8 text-center text-gray-400">Loading...</td></tr>
                : shown.length === 0 ? <tr><td colSpan={cols.length + 3} className="p-8 text-center text-gray-500">No payroll rows for this month. Process payroll first.</td></tr>
                : shown.map((r, i) => (
                  <tr key={r.employeeCode} className="group">
                    <td className="sticky left-0 z-[5] px-3 py-2.5 bg-white group-hover:bg-orange-50 border-b border-gray-100 text-gray-500" style={{ minWidth: 44 }}>{i + 1}</td>
                    <td className="sticky z-[5] px-3 py-2.5 bg-white group-hover:bg-orange-50 border-b border-gray-100 font-mono" style={{ left: 44, minWidth: 100 }}>{r.employeeCode.toUpperCase()}</td>
                    <td className="sticky z-[5] px-3 py-2.5 bg-white group-hover:bg-orange-50 border-b border-gray-100 whitespace-nowrap" style={{ left: 144, minWidth: 200, boxShadow: "2px 0 0 #e5e7eb" }}>{r.name}</td>
                    {cols.map((c) => (
                      <td key={String(c.k)} className={`px-3 py-2.5 text-right whitespace-nowrap border-b border-gray-100 group-hover:bg-orange-50 ${["gross", "netPay"].includes(String(c.k)) ? "font-semibold" : ""}`}
                        style={c.k === "totalDeductions" || c.k === "lopAmount" ? { color: "#b91c1c" } : c.k === "diff" && r.prevNetPay !== null ? { color: r.netPay - r.prevNetPay < 0 ? "#b91c1c" : "#047857" } : undefined}>{cell(r, c)}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
            {shown.length > 0 && (
              <tfoot>
                <tr className="font-bold">
                  <td colSpan={3} className="sticky left-0 bottom-0 z-20 px-3 py-3 border-t-2 border-gray-300" style={{ background: "#fff7ed" }}>Total ({shown.length})</td>
                  {cols.map((c) => <td key={String(c.k)} className="sticky bottom-0 z-10 px-3 py-3 text-right whitespace-nowrap border-t-2 border-gray-300" style={{ background: "#fff7ed" }}>{c.kind || c.k === "diff" || c.k === "prevNetPay" ? "" : money(totals[c.k] ?? 0)}</td>)}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
      <p className="text-sm text-gray-600">Total Items: {shown.length}{rows && shown.length !== rows.length ? ` (of ${rows.length})` : ""}</p>
    </PayrollFrame>
  );
}
