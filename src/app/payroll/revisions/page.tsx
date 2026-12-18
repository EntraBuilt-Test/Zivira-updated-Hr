"use client";

// Dec 2026 -- Payroll Inputs > Salary Revisions (greytHR style): each employee's current monthly salary
// (CTC), the previous one and the change; Revise = a new salary from an effective month.
// Payroll uses the latest salary that has started by the payroll month (a future revision waits).
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type RevisionRow } from "@/lib/api-client";
import { PayrollFrame, Modal, Field, SearchBox, Empty, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet, dmy } from "@/components/payroll-ui";

const pct = (a: number, b: number) => (b ? ((a - b) / b) * 100 : 0);

export default function RevisionsPage() {
  const [rows, setRows] = useState<RevisionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [view, setView] = useState<"all" | "revised" | "none">("all");
  const [rev, setRev] = useState<RevisionRow | null>(null);
  const [hist, setHist] = useState<RevisionRow | null>(null);
  const [form, setForm] = useState({ ctc: "", hike: "", month: thisMonth(), basic: "50", hra: "20", allow: "30" });
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try { setRows((await apiClient.salaryRevisions()).data); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const list = useMemo(() => rows.filter((r) => (view === "all" || (view === "revised" ? r.previous || r.upcoming.length : !r.current)) && matches(q, r.name, r.employeeCode, r.territory, r.designation)), [rows, q, view]);
  const noSalary = rows.filter((r) => !r.current && !r.upcoming.length).length;

  function openRevise(r: RevisionRow) {
    const c = r.current;
    setForm({ ctc: c ? String(c.ctc) : "", hike: "", month: thisMonth(), basic: String(c?.basicPercent ?? 50), hra: String(c?.hraPercent ?? 20), allow: String(c?.allowancePercent ?? 30) });
    setRev(r);
  }
  const sumPct = Number(form.basic) + Number(form.hra) + Number(form.allow);
  async function save() {
    if (!rev) return;
    const ctc = Number(form.ctc);
    if (!(ctc > 0)) { toast.error("Enter the new monthly salary"); return; }
    if (Math.round(sumPct) !== 100) { toast.error("Basic + HRA + Allowance must be 100%"); return; }
    setBusy(true);
    try {
      await apiClient.createSalaryStructure({ employeeCode: rev.employeeCode, ctc, basicPercent: Number(form.basic), hraPercent: Number(form.hra), allowancePercent: Number(form.allow), effectiveFrom: `${form.month}-01` });
      toast.success(`Salary revised from ${monthLabel(form.month)}.`); setRev(null); await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <PayrollFrame title="Salary Revisions" crumb="Salary Revisions"
      help={<>Each employee&apos;s <strong>monthly salary (gross CTC)</strong>, the previous salary and the change. <strong>Revise</strong> adds a new salary from an effective month; payroll uses it from that month (a future month waits). For a back-dated revision, add the difference in <strong>Arrears</strong>.</>}
      actions={<button type="button" className={cls.btn} onClick={() => void exportSheet("Salary_Revisions", "Salary Revisions", ["Employee No", "Name", "Designation", "HQ", "Current Monthly CTC", "Effective From", "Previous CTC", "Change %", "Upcoming CTC", "Upcoming From"], list.map((r) => [r.employeeCode, r.name, r.designation, r.territory, r.current?.ctc ?? null, r.current ? dmy(r.current.effectiveFrom) : "", r.previous?.ctc ?? null, r.current && r.previous ? Number(pct(r.current.ctc, r.previous.ctc).toFixed(1)) : null, r.upcoming[0]?.ctc ?? null, r.upcoming[0] ? dmy(r.upcoming[0].effectiveFrom) : ""]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>}>
      {noSalary > 0 && <section className="rounded-xl px-space-md py-3 text-sm flex items-center gap-2" style={{ background: "#fff7ed", border: "1px solid #fdba74" }}><span className="material-symbols-outlined" style={{ color: "#f59e0b" }}>info</span>{noSalary} active employee(s) have no salary - payroll skips them. Filter &quot;No salary&quot; to see them.</section>}
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <SearchBox value={q} onChange={setQ} />
          <div className="flex gap-1">{([["all", "All"], ["revised", "Revised"], ["none", "No salary"]] as const).map(([k, l]) => <button key={k} type="button" onClick={() => setView(k)} className="px-3 py-1.5 rounded-lg text-sm font-semibold" style={view === k ? { background: "#ea580c", color: "#fff" } : { background: "#f1f5f9" }}>{l}</button>)}</div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text="Nothing to show." /> : (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr><th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={`${cls.th} text-right`}>Current Monthly CTC</th><th className={cls.th}>Effective From</th><th className={`${cls.th} text-right`}>Previous</th><th className={`${cls.th} text-right`}>Change</th><th className={cls.th}>Upcoming</th><th className={cls.th}></th></tr></thead>
              <tbody>
                {list.map((r) => {
                  const ch = r.current && r.previous ? pct(r.current.ctc, r.previous.ctc) : null;
                  return (
                    <tr key={r.employeeCode} className={cls.tr}>
                      <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode} · {r.designation}</div></td>
                      <td className={cls.td}>{r.territory || "—"}</td>
                      <td className={cls.num}>{r.current ? <strong>{inr(r.current.ctc)}</strong> : <span className="text-red-600 font-semibold">No salary</span>}</td>
                      <td className={cls.td}>{r.current ? dmy(r.current.effectiveFrom) : "—"}</td>
                      <td className={cls.num}>{r.previous ? inr(r.previous.ctc) : "—"}</td>
                      <td className={cls.num}>{ch === null ? "—" : <span className="font-semibold" style={{ color: ch >= 0 ? "#047857" : "#b91c1c" }}>{ch >= 0 ? "+" : ""}{ch.toFixed(1)}%</span>}</td>
                      <td className={cls.td}>{r.upcoming.length ? `${inr(r.upcoming[r.upcoming.length - 1].ctc)} from ${dmy(r.upcoming[r.upcoming.length - 1].effectiveFrom)}` : "—"}</td>
                      <td className={cls.td}><div className="flex gap-3"><button type="button" onClick={() => openRevise(r)} className="text-sm font-semibold" style={{ color: "#ea580c" }}>{r.current ? "Revise" : "Add salary"}</button>{r.history.length > 1 && <button type="button" onClick={() => setHist(r)} className="text-sm font-semibold text-on-surface-variant">History</button>}</div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {rev && (
        <Modal title={`${rev.current ? "Revise salary" : "Add salary"} · ${rev.name}`} onClose={() => setRev(null)} footer={<><button type="button" className={cls.btn} onClick={() => setRev(null)}>Cancel</button><button type="button" className={cls.primary} disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save"}</button></>}>
          {rev.current && <div className="text-sm text-on-surface-variant">Current: <strong>{inr(rev.current.ctc)}</strong> / month from {dmy(rev.current.effectiveFrom)}.</div>}
          <div className="grid grid-cols-2 gap-3">
            {rev.current && <Field label="Hike %"><input value={form.hike} onChange={(e) => { const h = e.target.value.replace(/[^0-9.-]/g, ""); setForm({ ...form, hike: h, ctc: h && rev.current ? String(Math.round(rev.current.ctc * (1 + Number(h) / 100))) : form.ctc }); }} placeholder="e.g. 10" className={cls.input} /></Field>}
            <Field label="New monthly CTC (₹)"><input value={form.ctc} onChange={(e) => setForm({ ...form, ctc: e.target.value.replace(/[^0-9.]/g, ""), hike: "" })} className={cls.input} /></Field>
          </div>
          <Field label="Effective from (month)"><input type="month" value={form.month} onChange={(e) => setForm({ ...form, month: e.target.value })} className={cls.input} /></Field>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Basic %"><input value={form.basic} onChange={(e) => setForm({ ...form, basic: e.target.value.replace(/[^0-9.]/g, "") })} className={cls.input} /></Field>
            <Field label="HRA %"><input value={form.hra} onChange={(e) => setForm({ ...form, hra: e.target.value.replace(/[^0-9.]/g, "") })} className={cls.input} /></Field>
            <Field label="Allowance %"><input value={form.allow} onChange={(e) => setForm({ ...form, allow: e.target.value.replace(/[^0-9.]/g, "") })} className={cls.input} /></Field>
          </div>
          <div className="text-sm" style={{ color: Math.round(sumPct) === 100 ? "#047857" : "#b91c1c" }}>Total {sumPct || 0}% {Math.round(sumPct) === 100 ? "✓" : "(must be 100%)"}{Number(form.ctc) > 0 ? ` · Basic ${inr(Math.round(Number(form.ctc) * Number(form.basic) / 100))}, HRA ${inr(Math.round(Number(form.ctc) * Number(form.hra) / 100))}, Allowance ${inr(Math.round(Number(form.ctc) * Number(form.allow) / 100))}` : ""}</div>
        </Modal>
      )}
      {hist && (
        <Modal title={`Salary history · ${hist.name}`} onClose={() => setHist(null)}>
          <table className="w-full text-left text-sm">
            <thead className="text-on-surface-variant"><tr><th className="py-2">Effective From</th><th className="py-2 text-right">Monthly CTC</th><th className="py-2 text-right">Change</th><th className="py-2 text-right">Basic / HRA / Allow.</th></tr></thead>
            <tbody>{hist.history.map((h, i) => { const prev = hist.history[i + 1]; const ch = prev ? pct(h.ctc, prev.ctc) : null; return (
              <tr key={h.id} className="border-t border-gray-100"><td className="py-2">{dmy(h.effectiveFrom)}</td><td className="py-2 text-right font-semibold">{inr(h.ctc)}</td><td className="py-2 text-right">{ch === null ? "—" : `${ch >= 0 ? "+" : ""}${ch.toFixed(1)}%`}</td><td className="py-2 text-right">{h.basicPercent}/{h.hraPercent}/{h.allowancePercent}%</td></tr>
            ); })}</tbody>
          </table>
        </Modal>
      )}
    </PayrollFrame>
  );
}
