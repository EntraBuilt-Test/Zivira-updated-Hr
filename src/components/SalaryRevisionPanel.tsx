"use client";

// Dec 2026 -- greytHR-style Salary Revision (HR > employee > Update Salary).
// Left: the employee's revisions (month saved + effective date). Right: Salary Item | Previous | Revised | Revision %
// (type the amount or the %), Annual / Monthly CTC, Employer PF, Monthly Gross; Effective From, Payout Month (the
// month the arrears for earlier months are paid), Employee Remarks, Notes; Save / Delete Revision / Add New Revision.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type SalaryRevisionEntry } from "@/lib/api-client";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHLY: [string, string][] = [["basic", "FULL BASIC"], ["hra", "FULL HRA"], ["edu", "FULL EDUCATION"], ["medical", "FULL MEDICAL ALLOWANCE"], ["uniform", "FULL UNIFORM"], ["bonus", "FULL MONTHLY BONUS"], ["lta", "FULL MONTHLY LTA"], ["supplementary", "FULL SUPPLEMENTARY ALLOWANCE"]];
const ANNUAL: [string, string][] = [["bonusAnnual", "FULL BONUS (annual)"], ["ltaAnnual", "FULL LTA (annual)"], ["gratuityAnnual", "FULL GRATUITY (annual)"]];
const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/,/g, "")); return Number.isFinite(x) ? x : 0; };
const r2 = (x: number) => Math.round(x * 100) / 100;
const inr = (x: number) => `₹${x.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pctOf = (rev: number, prev: number) => (prev ? r2(((rev - prev) / prev) * 100) : 0);
const isoDay = (v: unknown) => (v ? String(v).slice(0, 10) : "");
const dLabel = (v: unknown) => { const d = isoDay(v); return d ? `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "-"; };
const mLabel = (m: string) => (m ? `${MON[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}` : "-");
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const months = () => { const out: string[] = []; const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 12); for (let i = 0; i < 18; i++) { out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`); d.setMonth(d.getMonth() + 1); } return out; };

// totals from the parts: Monthly Gross, Gross Annual, Employer PF (12% of Basic, annual), Annual / Monthly CTC
function totals(v: Record<string, number>) {
  const grossMonthly = MONTHLY.reduce((t, [k]) => t + n(v[k]), 0);
  const grossAnnual = grossMonthly * 12;
  const pf = n(v.pf);
  const totalCtc = grossAnnual + pf + ANNUAL.reduce((t, [k]) => t + n(v[k]), 0);
  return { grossMonthly: r2(grossMonthly), grossAnnual: r2(grossAnnual), pf: r2(pf), totalCtc: r2(totalCtc), monthlyCtc: r2(totalCtc / 12) };
}

export function SalaryRevisionPanel({ employeeCode }: { employeeCode: string }) {
  const [data, setData] = useState<Awaited<ReturnType<typeof apiClient.salaryRevisionsOf>>["data"] | null>(null);
  const [sel, setSel] = useState<string | "new" | null>(null);
  const [prev, setPrev] = useState<Record<string, number>>({});
  const [revd, setRevd] = useState<Record<string, string>>({});
  const [pct, setPct] = useState<Record<string, string>>({});
  const [eff, setEff] = useState("");
  const [payout, setPayout] = useState(thisMonth());
  const [remarks, setRemarks] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const load = async (keep?: string) => {
    try {
      const r = (await apiClient.salaryRevisionsOf(employeeCode)).data;
      setData(r);
      const first = keep && r.revisions.find((x) => x.id === keep) ? keep : r.revisions[0]?.id ?? "new";
      pick(first, r);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not load the salary"); }
  };
  useEffect(() => { void load(); }, [employeeCode]); // eslint-disable-line react-hooks/exhaustive-deps

  function fill(p: Record<string, number>, rv: Record<string, number>) {
    const pv: Record<string, number> = {}; const a: Record<string, string> = {}; const pc: Record<string, string> = {};
    for (const [k] of [...MONTHLY, ...ANNUAL, ["pf", ""]] as [string, string][]) { pv[k] = n(p[k]); a[k] = rv[k] !== undefined ? String(r2(n(rv[k]))) : String(r2(n(p[k]))); pc[k] = String(pctOf(n(a[k]), pv[k])); }
    setPrev(pv); setRevd(a); setPct(pc);
  }
  function pick(id: string, d = data) {
    if (!d) return;
    setSel(id);
    if (id === "new") {
      const base = (d.current ?? {}) as Record<string, number>;
      fill(base, base); setEff(new Date().toISOString().slice(0, 10)); setPayout(thisMonth()); setRemarks(""); setNotes("");
      return;
    }
    const r = d.revisions.find((x) => x.id === id) as SalaryRevisionEntry;
    fill(r.previous, r.revised); setEff(isoDay(r.effectiveFrom)); setPayout(r.payoutMonth || thisMonth()); setRemarks(r.remarks || ""); setNotes(r.notes || "");
  }

  const revisedNums = useMemo(() => Object.fromEntries(Object.entries(revd).map(([k, v]) => [k, n(v)])), [revd]);
  const tp = useMemo(() => totals(prev), [prev]);
  const tr = useMemo(() => totals(revisedNums), [revisedNums]);
  const cur = sel && sel !== "new" ? data?.revisions.find((x) => x.id === sel) : null;
  const editable = sel === "new" || Boolean(cur?.latest);

  const setAmt = (k: string, v: string) => { const x = v.replace(/[^0-9.]/g, ""); setRevd((p) => ({ ...p, [k]: x })); setPct((p) => ({ ...p, [k]: String(pctOf(n(x), prev[k])) })); };
  const setP = (k: string, v: string) => { const x = v.replace(/[^0-9.\-]/g, ""); setPct((p) => ({ ...p, [k]: x })); setRevd((p) => ({ ...p, [k]: String(r2(prev[k] * (1 + n(x) / 100))) })); };
  // Employer PF follows Basic (12%) unless typed
  const pfAuto = (basic: number) => String(r2(basic * 12 * 0.12));

  async function save() {
    if (!eff) { toast.error("Choose the Effective From date"); return; }
    const body = { ...revisedNums, grossMonthly: tr.grossMonthly, grossAnnual: tr.grossAnnual, pf: tr.pf, totalCtc: tr.totalCtc };
    setBusy(true);
    try {
      const r = await apiClient.saveSalaryRevision(employeeCode, { id: sel === "new" ? undefined : String(sel), effectiveFrom: eff, payoutMonth: payout, revised: body, remarks, notes });
      toast.success(r.data.arrearAmount ? `Saved. Arrears ${inr(r.data.arrearAmount)} for ${r.data.arrearMonths.length} month(s) are ready for ${mLabel(payout)} - Process Payroll > With arrears to pay them.` : "Salary revision saved.");
      await load(r.data.id);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save"); } finally { setBusy(false); }
  }
  async function del() {
    if (!cur || cur.id === "upload") return;
    if (!window.confirm(`Delete the revision effective ${dLabel(cur.effectiveFrom)}? The salary goes back to the previous one and its arrears are removed.`)) return;
    setBusy(true);
    try { await apiClient.deleteSalaryRevision(employeeCode, cur.id); toast.success("Revision deleted."); await load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Could not delete"); } finally { setBusy(false); }
  }

  if (!data) return <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-8 text-center text-gray-500">Loading salary...</div>;
  const inp = "w-28 h-8 px-2 rounded border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 text-right text-sm disabled:bg-gray-50";
  // plain render helpers (not components), so the inputs keep focus while typing
  const row = (k: string, label: string, annual?: boolean) => (
    <tr key={k} className="border-b border-gray-100 dark:border-gray-800">
      <td className="py-2.5 px-3 text-gray-800 dark:text-gray-200">{label}</td>
      <td className="py-2.5 px-3 text-right tabular-nums">{inr(prev[k] ?? 0)}</td>
      <td className="py-2.5 px-3 text-right"><input className={inp} disabled={!editable} value={revd[k] ?? ""} onChange={(e) => { setAmt(k, e.target.value); if (k === "basic" && !annual) setAmt("pf", pfAuto(n(e.target.value.replace(/[^0-9.]/g, "")))); }} /></td>
      <td className="py-2.5 px-3 text-right whitespace-nowrap"><input className={`${inp} w-20`} disabled={!editable} value={pct[k] ?? ""} onChange={(e) => setP(k, e.target.value)} /> %</td>
    </tr>
  );
  const sum = (label: string, p: number, r: number, strong?: boolean) => (
    <tr key={label} className={`border-b border-gray-100 dark:border-gray-800 ${strong ? "font-semibold" : ""}`} style={{ background: "#f8fafc" }}>
      <td className="py-2.5 px-3">{label}</td><td className="py-2.5 px-3 text-right tabular-nums">{inr(p)}</td><td className="py-2.5 px-3 text-right tabular-nums">{inr(r)}</td><td className="py-2.5 px-3 text-right tabular-nums">{pctOf(r, p).toFixed(2)} %</td>
    </tr>
  );
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-gray-800 dark:text-gray-200">Salary Revision</h2>
        <button type="button" onClick={() => pick("new")} className="px-4 h-10 rounded-md text-white text-sm font-semibold" style={{ background: "#ea580c" }}>Add New Revision</button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-4 items-start">
        <div className="flex flex-col gap-2">
          {sel === "new" && <div className="rounded-lg border-2 px-3 py-2" style={{ borderColor: "#ea580c", background: "#fff7ed" }}><div className="font-semibold">New revision</div><div className="text-xs text-gray-500">not saved yet</div></div>}
          {data.revisions.map((r) => (
            <button type="button" key={r.id} onClick={() => pick(r.id)} className="text-left rounded-lg border px-3 py-2" style={sel === r.id ? { borderColor: "#ea580c", background: "#fff7ed" } : { borderColor: "#e5e7eb", background: "white" }}>
              <div className="font-semibold">{mLabel(isoDay(r.createdAt).slice(0, 7))}</div>
              <div className="text-xs text-gray-500">Effective: {dLabel(r.effectiveFrom)}</div>
            </button>
          ))}
          {!data.revisions.length && sel !== "new" && <p className="text-sm text-gray-500">No revisions yet.</p>}
        </div>
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
          {cur && <div className="px-4 py-2 text-sm text-gray-500 border-b border-gray-100">{cur.latest ? "" : "Older revision (view only). "}Last updated on {dLabel(cur.updatedAt)}{cur.updatedBy ? ` by ${cur.updatedBy}` : ""}</div>}
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-gray-500 border-b border-gray-200 dark:border-gray-800" style={{ background: "#f1f5f9" }}>
                <th className="py-2.5 px-3 text-left">Salary Item</th><th className="py-2.5 px-3 text-right">Previous Salary</th><th className="py-2.5 px-3 text-right">Revised Salary</th><th className="py-2.5 px-3 text-right">Revision %</th>
              </tr></thead>
              <tbody>
                {MONTHLY.map(([k, l]) => row(k, l))}
                {sum("MONTHLY GROSS", tp.grossMonthly, tr.grossMonthly, true)}
                {row("pf", "FULL EMPLOYER PF (annual)", true)}
                {ANNUAL.map(([k, l]) => row(k, l, true))}
                {sum("ANNUAL CTC", tp.totalCtc, tr.totalCtc, true)}
                {sum("MONTHLY CTC", tp.monthlyCtc, tr.monthlyCtc)}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border-t border-gray-100 dark:border-gray-800">
            <label className="flex flex-col gap-1 text-sm text-gray-600">Effective From
              {editable ? <input type="date" value={eff} onChange={(e) => setEff(e.target.value)} className="h-10 px-3 rounded-md border border-gray-300 bg-white text-sm" /> : <span className="font-medium text-gray-900">{dLabel(eff)}</span>}</label>
            <label className="flex flex-col gap-1 text-sm text-gray-600">Payout Month <span className="text-[11px] text-gray-400">arrears for months before it (already paid with the old salary) are added here</span>
              <select disabled={!editable} value={payout} onChange={(e) => setPayout(e.target.value)} className="h-10 px-3 rounded-md border border-gray-300 bg-white text-sm">
                {months().map((m) => <option key={m} value={m}>{mLabel(m)}</option>)}
              </select></label>
            <label className="flex flex-col gap-1 text-sm text-gray-600">Employee Remarks
              <textarea disabled={!editable} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="This will be visible to employee." className="min-h-[80px] p-2 rounded-md border border-gray-300 text-sm" /></label>
            <label className="flex flex-col gap-1 text-sm text-gray-600">Notes
              <textarea disabled={!editable} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="This will not be visible to employee." className="min-h-[80px] p-2 rounded-md border border-gray-300 text-sm" /></label>
          </div>
          {cur && cur.arrearAmount ? (
            <div className="mx-4 mb-3 rounded-lg px-3 py-2 text-sm" style={{ background: "#eff6ff", color: "#1e40af" }}>
              {cur.arrearStatus === "APPLIED" ? "Arrears had been processed for this revision!" : "Arrears are pending - they are paid when the payout month is processed 'With arrears'."} {inr(cur.arrearAmount)} for {cur.arrearMonths.map((m) => mLabel(m.month)).join(", ")}, paid in {mLabel(cur.payoutMonth)}.
            </div>
          ) : null}
          {editable && (
            <div className="flex justify-center gap-3 p-4 border-t border-gray-100 dark:border-gray-800">
              <button type="button" disabled={busy} onClick={() => void save()} className="px-6 h-10 rounded-md text-white text-sm font-semibold disabled:opacity-60" style={{ background: "#ea580c" }}>{busy ? "Saving..." : "Save"}</button>
              {cur && cur.id !== "upload" && <button type="button" disabled={busy} onClick={() => void del()} className="px-5 h-10 rounded-md border text-sm font-semibold" style={{ borderColor: "#ea580c", color: "#ea580c" }}>Delete Revision</button>}
              {sel === "new" && data.revisions.length > 0 && <button type="button" onClick={() => pick(data.revisions[0].id)} className="px-5 h-10 rounded-md border border-gray-300 text-sm font-semibold">Cancel</button>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
