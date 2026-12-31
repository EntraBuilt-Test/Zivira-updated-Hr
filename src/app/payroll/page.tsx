"use client";

// Dec 2026 -- Payroll Overview, built like greytHR's Payroll > Overview:
// month strip (financial year Apr-Mar, locked months show a lock), month header with Process Payroll,
// Payout Details / Employee Details / month switches (Payroll Inputs lock, Employee View release, Payroll lock)
// and the cards Negative Salary, Stop Salary Processing, Settled Employees, Hold Salary Payout,
// Payout Pending and Locations Without PT State.
import { ProcessPayrollChoice } from "@/components/ProcessPayrollChoice";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Employee, type PayrollOverview, type PayrollPerson, type SalaryStatementSummary } from "@/lib/api-client";
import { PayrollNav } from "@/components/PayrollNav";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const shift = (m: string, by: number) => { const [y, mm] = m.split("-").map(Number); const d = new Date(y, mm - 1 + by, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const inr = (n: number) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const two = (n: number) => String(n).padStart(2, "0");

function Donut({ net, ded }: { net: number; ded: number }) {
  const total = Math.max(1, net + Math.max(0, ded));
  const r = 70, c = 2 * Math.PI * r;
  const netLen = (Math.max(0, net) / total) * c;
  return (
    <svg viewBox="0 0 200 200" className="w-44 h-44">
      <circle cx="100" cy="100" r={r} fill="none" stroke="#e5e7eb" strokeWidth="34" />
      {net + ded > 0 && <>
        <circle cx="100" cy="100" r={r} fill="none" stroke="#fdba74" strokeWidth="34" strokeDasharray={`${netLen} ${c}`} transform="rotate(-90 100 100)" />
        <circle cx="100" cy="100" r={r} fill="none" stroke="#a5b4fc" strokeWidth="34" strokeDasharray={`${c - netLen} ${c}`} strokeDashoffset={-netLen} transform="rotate(-90 100 100)" />
      </>}
    </svg>
  );
}

function Toggle({ left, right, on, onChange, busy }: { left: string; right: string; on: boolean; onChange: (v: boolean) => void; busy?: boolean }) {
  // "on" = the right-hand choice is active (Lock / Hold)
  const base = "px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-60";
  return (
    <div className="inline-flex rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
      <button type="button" disabled={busy} onClick={() => on && onChange(false)} className={base} style={!on ? { background: "#ea580c", color: "#fff" } : { background: "#fff", color: "#6b7280" }}>{left}</button>
      <button type="button" disabled={busy} onClick={() => !on && onChange(true)} className={base} style={on ? { background: "#ea580c", color: "#fff" } : { background: "#fff", color: "#6b7280" }}>{right}</button>
    </div>
  );
}

function PeopleCard({ title, people, empty = "No Records", extra, id, onRemove }: { title: string; people: PayrollPerson[]; empty?: string; extra?: React.ReactNode; id?: string; onRemove?: (p: PayrollPerson) => void }) {
  const [all, setAll] = useState(false);
  const list = all ? people : people.slice(0, 2);
  return (
    <section id={id} className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col min-h-[230px]">
      <div className="flex items-center justify-between">
        <h3 className="font-headline-sm text-headline-sm font-semibold text-on-surface">{title}{people.length ? ` (${people.length})` : ""}</h3>
        {extra}
      </div>
      {people.length === 0 ? <div className="flex-1 flex items-center justify-center text-on-surface-variant">{empty}</div> : (
        <div className="mt-3 flex flex-col gap-2">
          {list.map((p) => (
            <div key={p.employeeCode} className="flex items-center gap-3 py-1.5">
              <span className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center shrink-0"><span className="material-symbols-outlined text-[20px] text-on-surface-variant">person</span></span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-on-surface truncate">{p.name} ({p.employeeCode})</div>
                <div className="text-[12px] text-on-surface-variant truncate">{[p.designation, p.territory, p.reason].filter(Boolean).join(" · ")}{typeof p.netPay === "number" ? ` · Net ${inr(p.netPay)}` : ""}</div>
              </div>
              {onRemove && <button type="button" title="Remove" onClick={() => onRemove(p)} className="text-on-surface-variant hover:text-red-600"><span className="material-symbols-outlined text-[18px]">close</span></button>}
            </div>
          ))}
          {people.length > 2 && <button type="button" onClick={() => setAll((v) => !v)} className="text-sm font-semibold self-center mt-1" style={{ color: "#ea580c" }}>{all ? "Show less" : `+${people.length - 2} more`}</button>}
        </div>
      )}
    </section>
  );
}

// TEMPORARY (Dec 2026) -- payroll testing: one month of test attendance for 10 office staff, removable in one click.
function TestDataBox({ month, onChanged }: { month: string; onChanged: () => void }) {
  const [people, setPeople] = useState<{ employeeCode: string; name: string; territory: string; days: number; absent: number; leave: number }[]>([]);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setPeople((await apiClient.testAttendance(month)).data.people); } catch { setPeople([]); } }, [month]);
  useEffect(() => { void load(); }, [load]);
  const label = `${FULL[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
  async function create() {
    if (!confirm(`Create TEST attendance for ${label} for 10 office staff?\n\nMon-Sat present (Sunday and state holidays off), approved leave as Leave, a few Absent days. Days with real attendance are not touched. You can remove it all later.`)) return;
    setBusy(true);
    try { const r = await apiClient.createTestAttendance(month); toast.success(`Test attendance made: ${r.data.rows} day(s) for ${r.data.people.length} people.${r.data.refreshedDraftRows ? ` LOP updated in ${r.data.refreshedDraftRows} draft row(s).` : ""}`); await load(); onChanged(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  }
  async function remove() {
    if (!confirm(`Remove all TEST attendance for ${label}? Real attendance is not touched, and LOP in draft payroll rows goes back.`)) return;
    setBusy(true);
    try { const r = await apiClient.removeTestAttendance(month); toast.success(`Removed ${r.data.removed} test day(s).`); await load(); onChanged(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); } finally { setBusy(false); }
  }
  return (
    <section className="rounded-xl p-space-md flex flex-col gap-3" style={{ border: "2px dashed #fdba74", background: "#fffbeb" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="font-semibold flex items-center gap-2"><span className="material-symbols-outlined" style={{ color: "#d97706" }}>science</span>Payroll test data · {label}</div>
          <div className="text-sm text-on-surface-variant">{people.length ? `${people.length} people have TEST attendance this month.` : "One month of test attendance for 10 office staff, to test payroll. Remove it after testing."}</div>
        </div>
        {people.length ? (
          <button type="button" disabled={busy} onClick={() => void remove()} className="h-10 px-4 rounded-lg font-semibold text-white disabled:opacity-60" style={{ background: "#dc2626" }}>{busy ? "Removing…" : "Remove test data"}</button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void create()} className="h-10 px-4 rounded-lg font-semibold text-white disabled:opacity-60" style={{ background: "#d97706" }}>{busy ? "Creating…" : "Create test attendance (10 office staff)"}</button>
        )}
      </div>
      {people.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-2">
          {people.map((p) => (
            <div key={p.employeeCode} className="rounded-lg bg-white px-3 py-2 text-sm">
              <div className="font-semibold truncate">{p.name} <span className="text-on-surface-variant font-normal">#{p.employeeCode}</span></div>
              <div className="text-[12px] text-on-surface-variant">{p.days - p.absent - p.leave} present · <span style={{ color: p.absent ? "#b91c1c" : undefined }}>{p.absent} absent</span> · {p.leave} leave</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function PayrollOverviewPage() {
  const [month, setMonth] = useState(thisMonth());
  const [data, setData] = useState<PayrollOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  // Process Payroll progress: running (with seconds) -> done / failed message that stays until closed
  const [proc, setProc] = useState<{ state: "running" | "done" | "failed"; text: string; started: number } | null>(null);
  const [tick, setTick] = useState(0);
  const [doneSummary, setDoneSummary] = useState<SalaryStatementSummary | null>(null);
  useEffect(() => { if (proc?.state !== "running") return; const id = setInterval(() => setTick((n) => n + 1), 1000); return () => clearInterval(id); }, [proc?.state]);
  const [stopOpen, setStopOpen] = useState(false);
  const [emps, setEmps] = useState<Employee[]>([]);
  const [stopQ, setStopQ] = useState("");
  const [stopCode, setStopCode] = useState("");
  const [stopReason, setStopReason] = useState("");
  const [cutOpen, setCutOpen] = useState(false);
  const [cutFrom, setCutFrom] = useState("");
  const [cutTo, setCutTo] = useState("");

  const load = useCallback(async (m: string) => {
    setLoading(true);
    try { setData((await apiClient.payrollOverview(m)).data); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed to load payroll overview"); setData(null); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);
  useEffect(() => { if (stopOpen && !emps.length) apiClient.employees().then((r) => setEmps(r.data.filter((e) => e.status === "ACTIVE" && !e.codePending))).catch(() => {}); }, [stopOpen, emps.length]);

  const [y, mm] = month.split("-").map(Number);
  const lastDay = new Date(y, mm, 0).getDate();

  const [askProcess, setAskProcess] = useState(false);
  async function processPayroll(includeArrears = true) {
    setAskProcess(false);
    setBusy("process");
    const started = Date.now();
    setProc({ state: "running", text: `Processing payroll for ${FULL[mm - 1]} ${y}... please wait, do not close this page.`, started });
    try {
      const r = await apiClient.generatePayrollRun(month, undefined, includeArrears);
      const refreshed = Array.isArray((r as { refreshed?: unknown }).refreshed) ? ((r as { refreshed?: unknown[] }).refreshed ?? []).length : 0;
      await load(month);
      const secs = Math.round((Date.now() - started) / 1000);
      const msg = `Payroll processed ${includeArrears ? "with" : "without"} arrears for ${FULL[mm - 1]} ${y} in ${secs}s - ${r.data.length} new row(s)${refreshed ? `, ${refreshed} row(s) updated` : ""}.`;
      setProc({ state: "done", text: msg, started });
      try { const st = await apiClient.payrollStatement(month); setDoneSummary(st.data.summary); } catch { /* summary is optional */ }
      toast.success("Payroll processing completed.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to process payroll";
      setProc({ state: "failed", text: `Payroll processing failed: ${msg}`, started });
      toast.error(msg);
    }
    finally { setBusy(null); }
  }

  async function setSwitch(key: "inputsLocked" | "employeeViewHeld" | "payrollLocked", v: boolean) {
    if (key === "payrollLocked" && v && !confirm(`Lock payroll for ${FULL[mm - 1]} ${y}?\n\nAll ${data?.rows ?? 0} row(s) will be approved and locked (final). You can unlock later.`)) return;
    if (key === "payrollLocked" && !v && !confirm(`Unlock payroll for ${FULL[mm - 1]} ${y}? Rows go back to HR Approved.`)) return;
    setBusy(key);
    try { await apiClient.setPayrollMonth(month, { [key]: v }); await load(month); toast.success("Updated."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }

  async function saveCutoff(reset = false) {
    if (!reset && (!cutFrom || !cutTo)) { toast.error("Choose both dates"); return; }
    setBusy("cutoff");
    try {
      await apiClient.setPayrollMonth(month, reset ? { cutoffFrom: null, cutoffTo: null } : { cutoffFrom: cutFrom, cutoffTo: cutTo });
      toast.success(`Cutoff dates ${reset ? "reset to the calendar month" : "saved"}. Click Process Payroll to update working days and LOP.`);
      setCutOpen(false); await load(month);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }
  const fmtD = (d: string) => `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

  async function addStop() {
    if (!stopCode) return;
    setBusy("stop");
    try { await apiClient.stopSalary(month, stopCode, stopReason || undefined); toast.success("Salary processing stopped for this month."); setStopOpen(false); setStopCode(""); setStopReason(""); setStopQ(""); await load(month); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
    finally { setBusy(null); }
  }
  async function removeStop(p: PayrollPerson) {
    if (!confirm(`Remove ${p.name} from Stop Salary Processing for ${FULL[mm - 1]} ${y}? Process Payroll again to make their row.`)) return;
    try { await apiClient.removeStopSalary(month, p.employeeCode); await load(month); toast.success("Removed."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Failed"); }
  }

  const stopList = useMemo(() => emps.filter((e) => !stopQ || `${e.name} ${e.employeeCode} ${e.territory}`.toLowerCase().includes(stopQ.toLowerCase())).slice(0, 40), [emps, stopQ]);
  const diff = data ? data.employees.total - data.employees.previous : 0;
  const s = data?.settings;
  const locked = Boolean(s?.payrollLocked || data?.status === "LOCKED");

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <PayrollNav />

      {/* breadcrumb + month */}
      <section className="flex flex-col md:flex-row md:items-center md:justify-end gap-space-sm">
        <label className="flex items-center gap-2 h-11 px-3 rounded-lg bg-surface-container-lowest shadow-sm">
          <span className="material-symbols-outlined text-[20px] text-on-surface-variant">calendar_month</span>
          <span className="text-sm text-on-surface-variant">Payroll Month:</span>
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className="bg-transparent text-sm font-semibold focus:outline-none" />
        </label>
      </section>


      {/* month strip */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm p-3 flex items-center gap-2">
        <button type="button" onClick={() => setMonth(shift(month, -12))} className="w-10 h-12 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center shrink-0" title="Previous year"><span className="material-symbols-outlined">chevron_left</span></button>
        <div className="grid grid-cols-6 lg:grid-cols-12 gap-1 flex-1">
          {(data?.strip ?? []).map((t) => {
            const [ty, tm] = t.month.split("-").map(Number);
            const sel = t.month === month;
            const future = t.month > thisMonth();
            return (
              <button key={t.month} type="button" onClick={() => setMonth(t.month)}
                className={`rounded-lg py-2 text-center transition-colors ${sel ? "" : "hover:bg-surface-container-low"}`}
                style={sel ? { background: "#ea580c", color: "#fff" } : { color: future ? "#9ca3af" : undefined }}>
                <div className="flex items-center justify-center gap-1 font-semibold">{t.locked && <span className="material-symbols-outlined text-[15px]" style={{ color: sel ? "#fff" : "#94a3b8" }}>lock</span>}{MON[tm - 1]}</div>
                <div className="text-[12px]" style={{ opacity: 0.8 }}>{ty}</div>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => setMonth(shift(month, 12))} className="w-10 h-12 rounded-lg bg-surface-container-low hover:bg-surface-container flex items-center justify-center shrink-0" title="Next year"><span className="material-symbols-outlined">chevron_right</span></button>
      </section>


      {proc && (
        <section className="rounded-xl px-space-md py-3 flex items-center gap-3 text-sm font-semibold"
          style={proc.state === "running" ? { background: "#eff6ff", border: "1px solid #93c5fd", color: "#1e40af" } : proc.state === "done" ? { background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" } : { background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>
          {proc.state === "running"
            ? <span className="w-5 h-5 rounded-full border-2 border-blue-300 border-t-blue-700 animate-spin shrink-0" />
            : <span className="material-symbols-outlined">{proc.state === "done" ? "check_circle" : "error"}</span>}
          <span className="flex-1">{proc.text}{proc.state === "running" ? ` (${Math.max(0, Math.round((Date.now() - proc.started) / 1000))}s)` : ""}</span>
          {proc.state === "done" && <Link href={`/payroll/statement?month=${month}`} className="px-3 py-1 rounded-md text-white text-[13px]" style={{ background: "#ea580c" }}>View Salary Statement</Link>}
          {proc.state !== "running" && <button type="button" onClick={() => setProc(null)} className="underline font-normal">Close</button>}
          <span className="hidden">{tick}</span>
        </section>
      )}

      {doneSummary && (() => {
        const ml = (m: string) => { const [yy, mo] = m.split("-").map(Number); return `${MON[mo - 1]} ${yy}`; };
        const inr = (v: number) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        const rowsS: [string, number, number, boolean][] = [
          ["Employees", doneSummary.current.employees, doneSummary.previous.employees, false],
          ["Gross Pay", doneSummary.current.gross, doneSummary.previous.gross, true],
          ["Deductions", -doneSummary.current.deductions, -doneSummary.previous.deductions, true],
          ["Net Pay", doneSummary.current.net, doneSummary.previous.net, true]
        ];
        return (
          <div className="fixed inset-0 z-[120] bg-black/40 flex items-center justify-center p-4" onClick={() => setDoneSummary(null)}>
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
              <div className="px-6 py-4 flex items-center gap-2 border-b border-gray-200">
                <span className="material-symbols-outlined" style={{ color: "#16a34a" }}>check_circle</span>
                <h2 className="text-lg font-bold text-gray-900">Payroll processed successfully!</h2>
              </div>
              <div className="p-6">
                <table className="w-full text-sm border border-gray-200">
                  <thead><tr className="bg-gray-50"><th className="border border-gray-200 px-3 py-2"></th><th className="border border-gray-200 px-3 py-2 text-right">{ml(doneSummary.month)}</th><th className="border border-gray-200 px-3 py-2 text-right">{ml(doneSummary.previousMonth)}</th><th className="border border-gray-200 px-3 py-2 text-right">Difference</th></tr></thead>
                  <tbody>
                    {rowsS.map(([label, cur, prev, isMoney]) => (
                      <tr key={label}>
                        <td className="border border-gray-200 px-3 py-2 font-medium">{label}</td>
                        <td className="border border-gray-200 px-3 py-2 text-right">{isMoney ? inr(cur) : cur}</td>
                        <td className="border border-gray-200 px-3 py-2 text-right">{isMoney ? inr(prev) : prev}</td>
                        <td className="border border-gray-200 px-3 py-2 text-right" style={{ color: cur - prev < 0 ? "#b91c1c" : cur - prev > 0 ? "#047857" : undefined }}>{isMoney ? inr(cur - prev) : cur - prev}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-6 py-4 flex gap-2" style={{ background: "#fff7ed" }}>
                <Link href={`/payroll/statement?month=${doneSummary.month}`} className="h-10 px-5 rounded-md text-sm font-semibold text-white inline-flex items-center" style={{ background: "#ea580c" }}>View Salary Statement</Link>
                <button type="button" onClick={() => setDoneSummary(null)} className="h-10 px-5 rounded-md text-sm font-semibold border border-gray-300 bg-white">Close</button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* month header */}
      <section className="rounded-xl p-space-md flex flex-col md:flex-row md:items-center md:justify-between gap-3" style={{ background: "#fff7ed" }}>
        <div>
          <div className="font-headline-sm text-headline-sm font-bold text-on-surface">{FULL[mm - 1]} {y}</div>
          <div className="text-sm italic text-on-surface-variant flex items-center gap-2">
            {s?.cutoff ? <>Cutoff from {fmtD(s.cutoff.from)} to {fmtD(s.cutoff.to)}</> : <>Cutoff from 01 {MON[mm - 1]} {y} to {lastDay} {MON[mm - 1]} {y}</>}
            {s?.cutoff?.custom && <span className="not-italic text-[11px] font-semibold px-1.5 py-0.5 rounded" style={{ background: "#ffedd5", color: "#9a3412" }}>edited</span>}
            {!locked && !s?.inputsLocked && (
              <button type="button" title="Edit cutoff dates" onClick={() => { setCutFrom(s?.cutoff?.from ?? `${month}-01`); setCutTo(s?.cutoff?.to ?? `${month}-${String(lastDay).padStart(2, "0")}`); setCutOpen(true); }} className="not-italic" style={{ color: "#ea580c" }}>
                <span className="material-symbols-outlined text-[18px]">edit</span>
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold px-3 py-1 rounded-full" style={locked ? { background: "#dcfce7", color: "#166534" } : data?.rows ? { background: "#ffedd5", color: "#9a3412" } : { background: "#f1f5f9", color: "#475569" }}>
            {locked ? "Locked" : data?.status === "APPROVED" ? "Approved" : data?.rows ? `In Progress · ${data.approved}/${data.rows} approved` : "Not processed"}
          </span>
          {!!data?.rows && (
            <Link href={`/payroll/statement?month=${month}`} className="flex items-center gap-2 h-11 px-4 rounded-lg border text-sm font-semibold bg-white" style={{ borderColor: "#ea580c", color: "#ea580c" }}>
              <span className="material-symbols-outlined text-[20px]">table_view</span>View Salary Statement
            </Link>
          )}
          {askProcess && <ProcessPayrollChoice title={`Process payroll for ${FULL[mm - 1]} ${y}`} onPick={(w) => void processPayroll(w)} onClose={() => setAskProcess(false)} />}
          <button type="button" onClick={() => setAskProcess(true)} disabled={busy === "process" || locked || s?.inputsLocked} title={locked ? "Payroll is locked" : s?.inputsLocked ? "Payroll inputs are locked" : ""}
            className="flex items-center gap-2 h-11 px-5 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg shadow-sm disabled:opacity-50">
            <span className="material-symbols-outlined text-[20px]">play_arrow</span>{busy === "process" ? "Processing…" : "Process Payroll"}
          </button>
        </div>
      </section>

      {loading && !data ? <div className="p-10 text-center text-on-surface-variant">Loading…</div> : data && (
        <>
          {/* details row */}
          <section className="bg-surface-container-lowest rounded-xl shadow-sm grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-surface-container-high">
            <div className="p-space-md">
              <h3 className="font-headline-sm text-headline-sm font-bold">Payout Details</h3>
              <div className="mt-3 flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full" style={{ background: "#fdba74" }} /><span className="text-xl font-bold">{inr(data.payout.netPay)}</span></div>
              <div className="text-sm text-on-surface-variant ml-4">Net Pay</div>
              <div className="flex justify-center my-2"><Donut net={data.payout.netPay} ded={data.payout.deductions} /></div>
              <div className="grid grid-cols-2 gap-4">
                <div className="border-l-4 pl-3" style={{ borderColor: "#a5b4fc" }}><div className="font-semibold">{inr(data.payout.grossPay)}</div><div className="text-sm text-on-surface-variant">Gross Pay</div></div>
                <div className="border-l-4 pl-3" style={{ borderColor: "#a5b4fc" }}><div className="font-semibold">{inr(data.payout.deductions)}</div><div className="text-sm text-on-surface-variant">Deductions</div></div>
                <div className="border-l-4 pl-3" style={{ borderColor: "#5eead4" }}><div className="font-semibold">{data.payout.workDays}</div><div className="text-sm text-on-surface-variant">Work Days</div></div>
              </div>
            </div>

            <div className="p-space-md">
              <h3 className="font-headline-sm text-headline-sm font-bold">Employee Details</h3>
              <div className="mt-3 rounded-xl p-4" style={{ background: "#f0fdf4" }}>
                <div className="text-2xl font-bold">{data.employees.total}</div>
                <div className="text-sm text-on-surface-variant">{data.rows ? "Employees in payroll" : "Active employees"}</div>
                {data.employees.previous > 0 && <div className="text-sm mt-1"><span style={{ color: diff >= 0 ? "#16a34a" : "#dc2626" }}>{diff >= 0 ? "+" : ""}{diff}</span> <span className="text-on-surface-variant">vs previous month</span></div>}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-5 mt-5">
                {[
                  ["Addition", data.employees.additions.length, "#a5b4fc"],
                  ["Settlements", data.employees.settlements.length, "#fdba74"],
                  ["Exclusion", data.employees.exclusions.length, "#5eead4"],
                  ["Separation", data.employees.separations.length, "#f0abfc"],
                ].map(([l, v, c]) => (
                  <div key={String(l)} className="border-l-4 pl-3" style={{ borderColor: String(c) }}><div className="font-semibold">{two(Number(v))}</div><div className="text-sm text-on-surface-variant">{l}</div></div>
                ))}
              </div>
            </div>

            <div className="p-space-md flex flex-col justify-center gap-5">
              <div className="flex items-center justify-between gap-3"><span>Payroll Inputs</span><Toggle left="Unlock" right="Lock" on={Boolean(s?.inputsLocked)} busy={busy === "inputsLocked"} onChange={(v) => void setSwitch("inputsLocked", v)} /></div>
              <div className="flex items-center justify-between gap-3"><span>Employee View (Payslips)</span><Toggle left="Release" right="Hold" on={Boolean(s?.employeeViewHeld)} busy={busy === "employeeViewHeld"} onChange={(v) => void setSwitch("employeeViewHeld", v)} /></div>
              <div className="flex items-center justify-between gap-3"><span>Payroll</span><Toggle left="Unlock" right="Lock" on={locked} busy={busy === "payrollLocked"} onChange={(v) => void setSwitch("payrollLocked", v)} /></div>
              <p className="text-[12px] text-on-surface-variant">Lock Payroll Inputs to stop changes while you check. Hold Employee View to keep payslips hidden from employees. Lock Payroll when final.</p>
            </div>
          </section>

          {/* cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-md">
            <PeopleCard title="Negative Salary" people={data.negativeSalary} />
            <PeopleCard id="stop-salary" title="Stop Salary Processing" people={data.employees.exclusions} onRemove={locked ? undefined : (p) => void removeStop(p)}
              extra={!locked && <button type="button" onClick={() => setStopOpen(true)} className="flex items-center gap-1 text-sm font-semibold" style={{ color: "#ea580c" }}><span className="material-symbols-outlined text-[18px]">add</span>Add</button>} />
            <PeopleCard title="Settled Employees" people={data.employees.settlements} />
            <PeopleCard title="Hold Salary Payout" people={data.holdPayout} extra={<Link href="/payroll/hold-queue" className="text-sm font-semibold" style={{ color: "#ea580c" }}>Open</Link>} />
            <section className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md min-h-[230px]">
              <h3 className="font-headline-sm text-headline-sm font-semibold">Payout Pending</h3>
              {data.payoutPending.bank + data.payoutPending.cash === 0 ? <div className="h-[160px] flex items-center justify-center text-on-surface-variant">No Records</div> : (
                <div className="mt-4 flex flex-col gap-4">
                  <div><div className="text-xl font-bold" style={{ color: "#ea580c" }}>{data.payoutPending.bank}</div><div className="text-sm text-on-surface-variant">Bank Transfer (Net Pay)</div></div>
                  <div><div className="text-xl font-bold" style={{ color: "#ea580c" }}>{data.payoutPending.cash}</div><div className="text-sm text-on-surface-variant">Cash (no bank account saved)</div></div>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <TestDataBox month={month} onChanged={() => void load(month)} />

      {cutOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setCutOpen(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">Cutoff dates · {FULL[mm - 1]} {y}</h3>
            <p className="text-sm text-on-surface-variant">Attendance and LOP (absent days, Loss of Pay leave) are counted between these dates, and working days = days in this period minus Sundays and holidays. Example: 30 Oct to 29 Nov for November.</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">From</span>
                <input type="date" value={cutFrom} onChange={(e) => setCutFrom(e.target.value)} className="h-10 px-3 rounded-lg bg-surface-container-low text-sm" /></label>
              <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">To</span>
                <input type="date" value={cutTo} min={cutFrom} onChange={(e) => setCutTo(e.target.value)} className="h-10 px-3 rounded-lg bg-surface-container-low text-sm" /></label>
            </div>
            {cutFrom && cutTo && cutTo >= cutFrom && <div className="text-sm text-on-surface-variant">{Math.round((new Date(cutTo).getTime() - new Date(cutFrom).getTime()) / 86400000) + 1} day(s)</div>}
            <div className="flex justify-end gap-2">
              {s?.cutoff?.custom && <button type="button" disabled={busy === "cutoff"} onClick={() => void saveCutoff(true)} className="h-10 px-4 rounded-lg bg-surface-container-low">Reset to calendar month</button>}
              <button type="button" onClick={() => setCutOpen(false)} className="h-10 px-4 rounded-lg bg-surface-container-low">Cancel</button>
              <button type="button" disabled={busy === "cutoff"} onClick={() => void saveCutoff()} className="h-10 px-4 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-semibold disabled:opacity-50">{busy === "cutoff" ? "Saving…" : "Save"}</button>
            </div>
          </div>
        </div>
      )}

      {stopOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={() => setStopOpen(false)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-lg p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-bold">Stop Salary Processing · {FULL[mm - 1]} {y}</h3>
            <p className="text-sm text-on-surface-variant">The employee is left out of this month&apos;s payroll. A draft row already made for them is removed.</p>
            <input value={stopQ} onChange={(e) => setStopQ(e.target.value)} placeholder="Search name, code, HQ…" className="h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" />
            <div className="max-h-60 overflow-y-auto border border-gray-100 rounded-lg">
              {stopList.map((e) => (
                <button key={e.employeeCode} type="button" onClick={() => setStopCode(e.employeeCode)} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-50" style={stopCode === e.employeeCode ? { background: "rgba(249,115,22,0.1)", color: "#ea580c" } : undefined}>
                  <strong>{e.name}</strong> <span className="text-on-surface-variant">{e.territory} · {e.employeeCode}</span>
                </button>
              ))}
              {stopList.length === 0 && <div className="px-3 py-4 text-sm text-gray-400">{emps.length ? "Nothing found" : "Loading…"}</div>}
            </div>
            <input value={stopReason} onChange={(e) => setStopReason(e.target.value)} placeholder="Reason (optional)" className="h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setStopOpen(false)} className="h-10 px-4 rounded-lg bg-surface-container-low">Cancel</button>
              <button type="button" onClick={() => void addStop()} disabled={!stopCode || busy === "stop"} className="h-10 px-4 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-semibold disabled:opacity-50">{busy === "stop" ? "Saving…" : "Stop Salary"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
