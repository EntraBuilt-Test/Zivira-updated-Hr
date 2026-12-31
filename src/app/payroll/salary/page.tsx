"use client";

// Dec 2026 -- Payroll Inputs > Salary, built like greytHR: pick one employee and see the month's
// NET PAY, GROSS, TOTAL DEDUCTIONS, SALARY MASTER and the calculation / CTC / PF / ESI / PT / Income Tax
// groups (each can be expanded), with Preview Payslip, Update Salary and Process Payroll (this employee only).
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Employee, type PayrollRun, type PayrollMonthSettings } from "@/lib/api-client";
import { PayrollNav } from "@/components/PayrollNav";
import { ProcessPayrollChoice } from "@/components/ProcessPayrollChoice";

const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
const amt = (v: number) => v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
function dmy(v: unknown) { const d = s(v).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "—"; return `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`; }
function age(v: unknown) {
  const d = s(v).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "";
  const b = new Date(d); const now = new Date();
  let months = (now.getFullYear() - b.getFullYear()) * 12 + now.getMonth() - b.getMonth(); if (now.getDate() < b.getDate()) months--;
  return ` (${Math.floor(months / 12)} Yrs ${months % 12} Months)`;
}
function when(v: unknown) {
  const t = s(v); if (!t) return "—";
  const d = new Date(t); if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

type Line = { label: string; value: number; note?: string };
type Group = { key: string; label: string; total: number; lines: Line[]; level: 0 | 1; plain?: boolean };

function EmployeePicker({ emps, value, onChange }: { emps: Employee[]; value: Employee | null; onChange: (e: Employee | null) => void }) {
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: PointerEvent) => { if (ref.current && !ref.current.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close); return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const list = emps.filter((e) => !q || `${e.name} ${e.employeeCode} ${e.territory}`.toLowerCase().includes(q.toLowerCase())).slice(0, 50);
  return (
    <div ref={ref} className="relative w-full md:w-[400px]">
      <div className="flex items-center gap-3 h-14 pl-2 pr-3 rounded-full border-2" style={{ borderColor: value || open ? "#ea580c" : "#e5e7eb" }}>
        <span className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-on-surface-variant">person</span></span>
        {value && !open ? (
          <button type="button" onClick={() => setOpen(true)} className="flex-1 text-left min-w-0">
            <div className="font-semibold truncate">{value.name}</div><div className="text-[13px] text-on-surface-variant">#{value.employeeCode}</div>
          </button>
        ) : (
          <input autoFocus={open} value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} placeholder="Search by Emp No / Name" className="flex-1 bg-transparent focus:outline-none" />
        )}
        {value ? <button type="button" onClick={() => { onChange(null); setQ(""); setOpen(true); }} title="Clear"><span className="material-symbols-outlined">close</span></button> : <span className="material-symbols-outlined text-on-surface-variant">search</span>}
      </div>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white dark:bg-gray-900 border border-gray-200 rounded-lg max-h-80 overflow-y-auto py-1" style={{ boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
          {list.map((e) => (
            <button key={e.employeeCode} type="button" onClick={() => { onChange(e); setOpen(false); setQ(""); }} className="w-full text-left px-4 py-2 text-sm hover:bg-gray-100">
              <strong>{e.name}</strong> <span className="text-on-surface-variant">#{e.employeeCode} · {e.territory} · {e.designation}</span>
            </button>
          ))}
          {list.length === 0 && <div className="px-4 py-3 text-sm text-gray-400">{emps.length ? "Nothing found" : "Loading…"}</div>}
        </div>
      )}
    </div>
  );
}

export default function PayrollSalaryPage() {
  const [month, setMonth] = useState(thisMonth());
  const [emps, setEmps] = useState<Employee[]>([]);
  const [emp, setEmp] = useState<Employee | null>(null);
  const [runs, setRuns] = useState<PayrollRun[]>([]);
  const [settings, setSettings] = useState<PayrollMonthSettings | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(true);
  const [q, setQ] = useState("");
  const [openG, setOpenG] = useState<Set<string>>(new Set());
  const [lopOpen, setLopOpen] = useState(false);
  const [lopDays, setLopDays] = useState("");
  const [lopReason, setLopReason] = useState("");
  const [lopBusy, setLopBusy] = useState(false);
  // Dec 2026 -- ARREARS > LOP Reversal
  type RevData = Awaited<ReturnType<typeof apiClient.lopReversal>>["data"];
  const [rev, setRev] = useState<RevData | null>(null);
  const [revOpen, setRevOpen] = useState(false);
  const [revSrc, setRevSrc] = useState("");
  const [revDays, setRevDays] = useState("");
  const [revReason, setRevReason] = useState("");
  const [revBusy, setRevBusy] = useState(false);

  useEffect(() => { apiClient.employees().then((r) => setEmps(r.data.filter((e) => e.status === "ACTIVE" && !e.codePending).sort((a, b) => a.name.localeCompare(b.name)))).catch(() => setEmps([])); }, []);
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (code && emps.length && !emp) setEmp(emps.find((e) => e.employeeCode === code) ?? null);
  }, [emps, emp]);
  async function load(m: string) {
    setLoading(true);
    try {
      const [r, o] = await Promise.all([apiClient.payrollRuns(m), apiClient.payrollOverview(m)]);
      setRuns(r.data); setSettings(o.data.settings);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed to load"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(month); }, [month]);
  const loadRev = () => { if (!emp) { setRev(null); return; } apiClient.lopReversal(month, emp.employeeCode).then((r) => setRev(r.data)).catch(() => setRev(null)); };
  useEffect(loadRev, [month, emp]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = emp ? runs.find((r) => r.employeeCode === emp.employeeCode) ?? null : null;
  const stopped = emp ? settings?.stopSalary.find((x) => x.employeeCode === emp.employeeCode) : undefined;
  const [y, mm] = month.split("-").map(Number);

  const groups: Group[] = useMemo(() => {
    if (!run) return [];
    const basic = n(run.basic), hra = n(run.hra), allow = n(run.allowance);
    const earn: Line[] = [
      { label: "Basic", value: basic }, { label: "HRA", value: hra }, { label: "Allowance", value: allow },
      ...(n(run.arrears) ? [{ label: "Arrears (incl. LOP Reversal)", value: n(run.arrears) }] : []),
      ...(n(run.incentive) ? [{ label: "Incentive", value: n(run.incentive), note: s(run.incentiveNote) }] : []),
      ...(n(run.otAmount) ? [{ label: `Overtime (${n(run.otHours)} hrs)`, value: n(run.otAmount) }] : []),
    ];
    const ded: Line[] = [
      { label: `Loss of Pay (${n(run.lwpDays)} day${n(run.lwpDays) === 1 ? "" : "s"})`, value: -n(run.lwpDeduction) },
      { label: "PF (Employee)", value: -n(run.pfEmployee) },
      { label: "ESI (Employee)", value: -n(run.esiEmployee) },
      { label: "Professional Tax", value: -n(run.professionalTax) },
      { label: "Income Tax (TDS)", value: -n(run.estimatedTax) },
      { label: "Loan EMI", value: -n(run.loanDeduction) },
    ];
    const sum = (l: Line[]) => l.reduce((a, b) => a + b.value, 0);
    return [
      { key: "net", label: "NET PAY", total: n(run.netPay), lines: [], level: 0, plain: true },
      { key: "gross", label: "GROSS", total: sum(earn), lines: earn, level: 1 },
      { key: "ded", label: "TOTAL DEDUCTIONS", total: sum(ded), lines: ded, level: 1 },
      { key: "arrears", label: "ARREARS", total: n(run.arrears), level: 1, lines: [
        ...((rev?.current ?? []).length
          ? rev!.current.map((c) => ({ label: `LOP Reversal - ${c.days} day${c.days === 1 ? "" : "s"} of ${MON[Number(c.sourceMonth.slice(5, 7)) - 1]} ${c.sourceMonth.slice(0, 4)}${c.status === "PENDING" ? " (pending - Process with arrears)" : ""}`, value: c.amount }))
          : [{ label: "LOP Reversal", value: 0 }]),
        ...(n(run.arrears) - (rev?.current ?? []).filter((c) => c.status === "APPLIED").reduce((t, c) => t + c.amount, 0) ? [{ label: "Other arrears", value: n(run.arrears) - (rev?.current ?? []).filter((c) => c.status === "APPLIED").reduce((t, c) => t + c.amount, 0) }] : [])
      ] },
      { key: "master", label: "SALARY MASTER", total: basic + hra + allow, lines: [{ label: "Basic", value: basic }, { label: "HRA", value: hra }, { label: "Allowance", value: allow }], level: 1 },
      { key: "calc", label: "CALCULATION FIELDS", total: 0, lines: [], level: 0, plain: true },
      { key: "days", label: "DAYS", total: n(run.workingDays) - n(run.lwpDays), lines: [{ label: "Working Days", value: n(run.workingDays) }, { label: "LOP Days", value: n(run.lwpDays) }, { label: "Paid Days", value: n(run.workingDays) - n(run.lwpDays) }], level: 1 },
      { key: "ctc", label: "CTC ITEMS", total: n(run.pfEmployer) + n(run.esiEmployer), lines: [{ label: "PF (Employer)", value: n(run.pfEmployer) }, { label: "ESI (Employer)", value: n(run.esiEmployer) }], level: 1 },
      { key: "pf", label: "PF RELATED ITEMS", total: n(run.pfEmployee) + n(run.pfEmployer), lines: [{ label: "PF (Employee)", value: n(run.pfEmployee) }, { label: "PF (Employer)", value: n(run.pfEmployer) }], level: 1 },
      { key: "esi", label: "ESI RELATED ITEMS", total: n(run.esiEmployee) + n(run.esiEmployer), lines: [{ label: "ESI (Employee)", value: n(run.esiEmployee) }, { label: "ESI (Employer)", value: n(run.esiEmployer) }], level: 1 },
      { key: "pt", label: "PROF TAX RELATED ITEMS", total: n(run.professionalTax), lines: [{ label: "Professional Tax", value: n(run.professionalTax) }], level: 1 },
      { key: "it", label: "INCOME TAX RELATED ITEMS", total: n(run.estimatedTax), lines: [{ label: "Income Tax (TDS) this month", value: n(run.estimatedTax) }], level: 1 },
      { key: "loan", label: "LOAN ITEMS", total: n(run.loanDeduction), lines: [{ label: "Loan EMI this month", value: n(run.loanDeduction) }], level: 1 },
      { key: "reimb", label: "REIMBURSEMENT (added to net pay)", total: n(run.reimbursement), lines: [{ label: "Approved claims paid this month", value: n(run.reimbursement) }], level: 1 },
    ];
  }, [run, rev]);

  const shown = groups.map((g) => ({ ...g, lines: q ? g.lines.filter((l) => l.label.toLowerCase().includes(q.toLowerCase())) : g.lines }))
    .filter((g) => !q || g.lines.length || g.label.toLowerCase().includes(q.toLowerCase()));
  const allOpen = groups.filter((g) => g.lines.length).every((g) => openG.has(g.key));

  const [askProcess, setAskProcess] = useState(false);
  async function processOne(includeArrears = true) {
    if (!emp) return;
    setAskProcess(false);
    setBusy(true);
    try {
      const r = await apiClient.generatePayrollRun(month, emp.employeeCode, includeArrears);
      const refreshed = Array.isArray((r as { refreshed?: unknown }).refreshed) ? ((r as { refreshed?: unknown[] }).refreshed ?? []).length : 0;
      toast.success(r.data.length ? `Payroll processed for ${emp.name}.` : refreshed ? "LWP updated." : run ? "Already processed - nothing changed (approved / locked rows are not changed)." : "Not processed - check the employee has an active salary structure (Update Salary).");
      await load(month);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed to process"); }
    finally { setBusy(false); }
  }

  const lopOverride = emp ? settings?.lopOverrides?.find((o) => o.employeeCode === emp.employeeCode) : undefined;
  const canEditLop = Boolean(run && run.status === "DRAFT" && !settings?.inputsLocked && !settings?.payrollLocked);
  async function saveLop(clear = false) {
    if (!emp) return;
    const d = clear ? null : Number(lopDays);
    if (!clear && (!Number.isFinite(d) || (d as number) < 0 || (d as number) > 31)) { toast.error("Enter days between 0 and 31"); return; }
    setLopBusy(true);
    try { await apiClient.setPayrollLopDays(month, emp.employeeCode, d, lopReason || undefined); toast.success(clear ? "LOP back to automatic." : "LOP days saved - net pay updated."); setLopOpen(false); await load(month); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setLopBusy(false); }
  }

  const openRev = () => {
    const first = (rev?.current ?? [])[0];
    const src = first?.sourceMonth ?? rev?.sources.find((x) => x.available > 0)?.month ?? rev?.sources[0]?.month ?? "";
    setRevSrc(src); setRevDays(first ? String(first.days) : ""); setRevReason(first?.reason ?? ""); setRevOpen(true);
  };
  async function saveRev() {
    if (!emp || !revSrc) return;
    const d = Number(revDays || 0);
    if (!Number.isFinite(d) || d < 0) { toast.error("Enter the days to reverse"); return; }
    setRevBusy(true);
    try {
      const r = await apiClient.setLopReversal(month, { employeeCode: emp.employeeCode, sourceMonth: revSrc, days: d, reason: revReason || undefined });
      toast.success(d ? `LOP reversal saved: ${d} day(s) = ₹${r.data.amount.toLocaleString("en-IN")}. Click Process Payroll > With arrears to add it to ${FULL[mm - 1]} salary.` : "LOP reversal removed.");
      setRevOpen(false); await load(month); loadRev();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setRevBusy(false); }
  }

  const btnO = "h-11 px-5 rounded-lg border-2 font-label-lg text-label-lg flex items-center";
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <PayrollNav />
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-space-sm">
        <div className="text-[15px]"><Link href="/dashboard" className="text-on-surface-variant hover:underline">Home</Link><span className="text-on-surface-variant"> › </span><Link href="/payroll" className="text-on-surface-variant hover:underline">Payroll</Link><span className="text-on-surface-variant"> › </span><span className="font-semibold">Salary</span></div>
        <label className="flex items-center gap-2 h-11 px-3 rounded-lg bg-surface-container-lowest shadow-sm">
          <span className="material-symbols-outlined text-[20px] text-on-surface-variant">calendar_month</span>
          <span className="text-sm text-on-surface-variant">Payroll Month:</span>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="bg-transparent text-sm font-semibold focus:outline-none" />
        </label>
      </section>

      {help && (
        <section className="rounded-xl p-space-md text-sm flex justify-between gap-4" style={{ background: "#f0f9ff", border: "1px solid #bae6fd" }}>
          <p>The <strong>Salary</strong> page shows one employee&apos;s salary for the chosen payroll month: Net Pay, Gross, Total Deductions and Loss of Pay. Use <strong>Update Salary</strong> to change the salary structure, loans or arrears, then <strong>Process Payroll</strong> for this employee.</p>
          <button type="button" onClick={() => setHelp(false)} className="font-semibold whitespace-nowrap" style={{ color: "#0369a1" }}>Hide Help</button>
        </section>
      )}

      <section className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col xl:flex-row xl:items-center gap-space-md">
        <div className="flex flex-col md:flex-row md:items-center gap-space-md flex-1">
          <EmployeePicker emps={emps} value={emp} onChange={setEmp} />
          <div className="rounded-lg px-4 py-2 min-w-[190px]" style={{ background: "#f1f5f9" }}>
            <div className="text-[13px] text-on-surface-variant">Payroll Processed On</div>
            <div className="font-semibold">{run ? when((run as { updatedAt?: string }).updatedAt ?? (run as { createdAt?: string }).createdAt) : "-"}</div>
          </div>
          {run && <span className="text-sm font-semibold px-3 py-1 rounded-full self-start md:self-center" style={run.status === "LOCKED" ? { background: "#dcfce7", color: "#166534" } : run.status === "HR_APPROVED" ? { background: "#dbeafe", color: "#1e40af" } : { background: "#ffedd5", color: "#9a3412" }}>{run.status === "HR_APPROVED" ? "HR Approved" : run.status === "LOCKED" ? "Locked" : "Draft"}</span>}
        </div>
        {emp && (
          <div className="flex flex-wrap gap-2">
            <Link href={`/employees/${encodeURIComponent(emp.employeeCode)}/payslip`} className={`${btnO} text-on-primary bg-gradient-to-br from-primary-container to-primary border-transparent`}>Preview Payslip</Link>
            <Link href={`/employees/${encodeURIComponent(emp.employeeCode)}/payroll`} className={btnO} style={{ borderColor: "#ea580c", color: "#ea580c" }}>Update Salary</Link>
            {askProcess && <ProcessPayrollChoice title={`Process payroll · ${emp.name} · ${FULL[mm - 1]} ${y}`} onPick={(w) => void processOne(w)} onClose={() => setAskProcess(false)} />}
            <button type="button" onClick={() => setAskProcess(true)} disabled={busy || Boolean(stopped) || Boolean(settings?.inputsLocked || settings?.payrollLocked)}
              title={stopped ? "Salary processing is stopped for this month" : settings?.inputsLocked || settings?.payrollLocked ? "Payroll is locked for this month" : ""}
              className={`${btnO} text-on-primary bg-gradient-to-br from-primary-container to-primary border-transparent disabled:opacity-50`}>{busy ? "Processing…" : "Process Payroll"}</button>
          </div>
        )}
      </section>

      {lopOpen && emp && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setLopOpen(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">LOP days · {emp.name} · {FULL[mm - 1]} {y}</h3>
            <p className="text-sm text-on-surface-variant">Now {n(run?.lwpDays)} day(s){lopOverride ? " (corrected by HR)" : " (automatic: absent + Loss of Pay leave + leave beyond balance)"}. The deduction and net pay update at once.</p>
            <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">LOP days</span>
              <input autoFocus value={lopDays} onChange={(e) => setLopDays(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" className="h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" /></label>
            <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">Reason</span>
              <input value={lopReason} onChange={(e) => setLopReason(e.target.value)} placeholder="e.g. attendance correction" className="h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" /></label>
            <div className="flex justify-end gap-2">
              {lopOverride && <button type="button" disabled={lopBusy} onClick={() => void saveLop(true)} className="h-10 px-4 rounded-lg bg-surface-container-low">Use automatic</button>}
              <button type="button" onClick={() => setLopOpen(false)} className="h-10 px-4 rounded-lg bg-surface-container-low">Cancel</button>
              <button type="button" disabled={lopBusy} onClick={() => void saveLop()} className="h-10 px-4 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-semibold disabled:opacity-50">{lopBusy ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {revOpen && emp && (() => {
        const src = rev?.sources.find((x) => x.month === revSrc);
        const d = Number(revDays || 0);
        const mLabel = (m: string) => `${FULL[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;
        return (
          <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setRevOpen(false)}>
            <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-lg font-bold">LOP Reversal · {emp.name} · {FULL[mm - 1]} {y}</h3>
              {!rev?.sources.length ? (
                <p className="text-sm text-on-surface-variant">No Loss of Pay in the last 6 payroll months for this employee, so there is nothing to reverse.</p>
              ) : (
                <>
                  <p className="text-sm text-on-surface-variant">Pay back LOP days of an earlier month in {FULL[mm - 1]} salary. Amount = that month&apos;s gross ÷ its days × days reversed.</p>
                  <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">LOP month</span>
                    <select value={revSrc} onChange={(e) => { setRevSrc(e.target.value); const c = rev.current.find((x) => x.sourceMonth === e.target.value); setRevDays(c ? String(c.days) : ""); }} className="h-10 px-3 rounded-lg bg-surface-container-low text-sm">
                      {rev.sources.map((x) => <option key={x.month} value={x.month}>{mLabel(x.month)} - {x.lopDays} LOP day(s){x.reversedEarlier ? `, ${x.reversedEarlier} reversed earlier` : ""}</option>)}
                    </select></label>
                  <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">Days to reverse (max {src?.available ?? 0}) - 0 removes it</span>
                    <input autoFocus value={revDays} onChange={(e) => setRevDays(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" className="h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" /></label>
                  <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">Reason</span>
                    <input value={revReason} onChange={(e) => setRevReason(e.target.value)} placeholder="e.g. attendance regularised" className="h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" /></label>
                  <div className="rounded-lg p-3 text-sm" style={{ background: "#fff7ed", color: "#9a3412" }}>
                    Per day ₹{(src?.perDay ?? 0).toLocaleString("en-IN")} × {d || 0} day(s) = <strong>₹{Math.round((src?.perDay ?? 0) * (d || 0)).toLocaleString("en-IN")}</strong> added to {FULL[mm - 1]} salary
                  </div>
                </>
              )}
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRevOpen(false)} className="h-10 px-4 rounded-lg bg-surface-container-low">Cancel</button>
                {Boolean(rev?.sources.length) && <button type="button" disabled={revBusy} onClick={() => void saveRev()} className="h-10 px-4 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-semibold disabled:opacity-50">{revBusy ? "Saving…" : "Save"}</button>}
              </div>
            </div>
          </div>
        );
      })()}

      {!emp ? (
        <section className="bg-surface-container-lowest rounded-xl shadow-sm p-12 text-center text-on-surface-variant">
          <span className="material-symbols-outlined text-[44px]" style={{ color: "#ea580c" }}>person_search</span>
          <p className="mt-2">Search an employee by number or name to see their salary for {FULL[mm - 1]} {y}.</p>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-space-md items-start">
          <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
            <div className="px-space-md py-3 bg-surface-container-low text-sm text-on-surface-variant flex items-center gap-1"><span>Component Group</span><span className="material-symbols-outlined text-[16px]">filter_alt</span></div>
            <div className="px-space-md py-3 flex items-center gap-6 border-b border-surface-container-high">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by component" className="h-10 w-72 px-3 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" />
              {run && <button type="button" onClick={() => setOpenG(allOpen ? new Set() : new Set(groups.map((g) => g.key)))} className="text-sm font-semibold" style={{ color: "#ea580c" }}>{allOpen ? "Collapse All" : "Expand All"}</button>}
            </div>
            {loading ? <div className="p-10 text-center text-on-surface-variant">Loading…</div> : stopped ? (
              <div className="p-10 text-center text-on-surface-variant">Salary processing is <strong>stopped</strong> for {emp.name} in {FULL[mm - 1]} {y}{stopped.reason ? ` (${stopped.reason})` : ""}. Remove it in <Link href="/payroll#stop-salary" className="underline" style={{ color: "#ea580c" }}>Payroll Overview</Link> to process.</div>
            ) : !run ? (
              <div className="p-10 text-center text-on-surface-variant">Payroll is not processed for {emp.name} in {FULL[mm - 1]} {y}. Click <strong>Process Payroll</strong>.</div>
            ) : (
              <div>
                {shown.map((g) => {
                  const open = openG.has(g.key) || Boolean(q);
                  return (
                    <div key={g.key}>
                      <button type="button" disabled={!g.lines.length} onClick={() => setOpenG((p) => { const nx = new Set(p); if (nx.has(g.key)) nx.delete(g.key); else nx.add(g.key); return nx; })}
                        className="w-full flex items-center justify-between py-4 pr-space-md border-b border-surface-container-high text-left hover:bg-surface-container-low/50 disabled:hover:bg-transparent"
                        style={{ paddingLeft: g.level ? 36 : 16 }}>
                        <span className="flex items-center gap-3">
                          <span className="material-symbols-outlined text-[18px] text-on-surface-variant">{g.plain && !g.lines.length ? "indeterminate_check_box" : open ? "indeterminate_check_box" : "add_box"}</span>
                          <span className={g.level ? "font-medium" : "font-semibold"}>{g.label}</span>
                        </span>
                        <span className="tabular-nums" style={g.key === "net" ? { fontWeight: 700, color: g.total < 0 ? "#b91c1c" : undefined } : undefined}>{g.key === "calc" ? "" : amt(g.total)}</span>
                      </button>
                      {open && g.lines.map((l) => (
                        <div key={l.label} className="flex items-center justify-between py-2.5 pr-space-md border-b border-surface-container-high text-sm bg-surface-container-low/30" style={{ paddingLeft: 72 }}>
                          <span className="text-on-surface-variant flex items-center gap-2">{l.label}{l.note ? <span className="text-[12px]"> · {l.note}</span> : null}
                            {l.label.startsWith("Loss of Pay") && lopOverride && <span className="text-[11px] font-semibold" style={{ color: "#ea580c" }}>corrected</span>}
                            {l.label.startsWith("LOP Reversal") && canEditLop && <button type="button" onClick={(ev) => { ev.stopPropagation(); openRev(); }} className="flex items-center gap-0.5 text-[12px] font-semibold px-2 py-0.5 rounded" style={{ color: "#ea580c", background: "#fff7ed" }}><span className="material-symbols-outlined text-[14px]">edit</span>Edit</button>}
                            {l.label.startsWith("Loss of Pay") && canEditLop && <button type="button" onClick={(ev) => { ev.stopPropagation(); setLopDays(String(n(run?.lwpDays))); setLopReason(lopOverride?.reason ?? ""); setLopOpen(true); }} className="flex items-center gap-0.5 text-[12px] font-semibold px-2 py-0.5 rounded" style={{ color: "#ea580c", background: "#fff7ed" }}><span className="material-symbols-outlined text-[14px]">edit</span>Edit</button>}
                          </span>
                          <span className="tabular-nums" style={l.value < 0 ? { color: "#b91c1c" } : undefined}>{g.key === "days" ? l.value : amt(l.value)}</span>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl p-3" style={{ background: "#fff7ed" }}>
            <div className="bg-surface-container-lowest rounded-xl p-space-md">
              <h3 className="font-headline-sm text-headline-sm font-semibold pb-3 border-b border-surface-container-high">Details</h3>
              <div className="flex items-center gap-2 mt-4 text-[13px] text-on-surface-variant">Employee<span className="flex-1 h-px bg-surface-container-high" /></div>
              {[
                ["Join Date", dmy(emp.joinDate)],
                ["Date Of Birth", `${dmy(emp.dob)}${age(emp.dob)}`],
                ["Location", s(emp.territory) || "—"],
                ["Designation", s(emp.designation) || "—"],
                ["State", s(emp.state) || "—"],
              ].map(([k, v]) => (
                <div key={k} className="mt-4"><div className="font-semibold">{k}</div><div className="mt-1 text-on-surface">{v}</div></div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
