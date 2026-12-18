"use client";

// Dec 2026 -- FFS (Full & Final Settlement) for one employee who left (Exit page > FFS).
// Proposed from the exit summary: pending salary, leave encashment (PL balance), bonus (pro-rata this FY),
// gratuity (5+ years: 15/26 x Basic x years), minus loan outstanding, notice-period and other recovery.
// HR edits every line, adds lines, saves a draft, then settles it in a payout month. Print = FFS statement.
import Link from "next/link";
import { use, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type ExitSummary, type FfsLine, type FfsRecord, type SalaryStructure } from "@/lib/api-client";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const d10 = (v: unknown) => String(v ?? "").slice(0, 10);
const dmy = (v: unknown) => { const d = d10(v); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "—"; };
const nowMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const mLabel = (m: string) => `${MON[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`;

function serviceOf(join: unknown, left: unknown) {
  const a = d10(join), b = d10(left);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !/^\d{4}-\d{2}-\d{2}$/.test(b)) return null;
  const days = Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000) + 1;
  const [y1, m1, dd1] = a.split("-").map(Number); const [y2, m2, dd2] = b.split("-").map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1) - (dd2 < dd1 ? 1 : 0); if (months < 0) months = 0;
  return { days, years: Math.floor(months / 12), months: months % 12 };
}

type Row = FfsLine & { key: string };
let uid = 0; const k = () => `l${uid++}`;

export default function FfsPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const [sum, setSum] = useState<ExitSummary | null>(null);
  const [rec, setRec] = useState<FfsRecord | null>(null);
  const [structs, setStructs] = useState<SalaryStructure[]>([]);
  const [loading, setLoading] = useState(true);
  const [earn, setEarn] = useState<Row[]>([]);
  const [ded, setDed] = useState<Row[]>([]);
  const [month, setMonth] = useState(nowMonth());
  const [notes, setNotes] = useState("");
  const [closeLoans, setCloseLoans] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [s, f, st] = await Promise.all([apiClient.exitSummary(code), apiClient.ffs(code), apiClient.salaryStructures(code).catch(() => ({ data: [] as SalaryStructure[] }))]);
        setSum(s.data); setRec(f.data); setStructs(st.data);
      } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to load"); }
      finally { setLoading(false); }
    })();
  }, [code]);

  const svc = useMemo(() => (sum ? serviceOf(sum.joinDate, sum.leftDate) : null), [sum]);
  const basicMonthly = useMemo(() => {
    const st = structs.filter((x) => x.status === "ACTIVE").sort((a, b) => d10(b.effectiveFrom).localeCompare(d10(a.effectiveFrom)))[0];
    if (st) return Math.round((st.ctc * st.basicPercent) / 100);
    const g = sum?.payroll.grossMonthly; return g ? Math.round(g * 0.5) : 0;
  }, [structs, sum]);

  // proposal (used when no FFS was saved yet)
  const proposal = useMemo(() => {
    if (!sum) return null;
    const gross = sum.payroll.grossMonthly ?? 0;
    const pl = sum.leave?.rows.find((r) => r.type === "PL");
    const plBal = Math.max(0, pl?.balance ?? 0);
    const left = d10(sum.leftDate);
    let fyMonths = 0;
    if (/^\d{4}-\d{2}/.test(left)) { const m = Number(left.slice(5, 7)); fyMonths = m >= 4 ? m - 3 : m + 9; }
    const bonus = sum.payroll.bonusAnnual ? Math.round((sum.payroll.bonusAnnual * fyMonths) / 12) : 0;
    const eligibleGratuity = svc ? svc.days >= 4 * 365 + 240 : false;
    const gYears = svc ? svc.years + (svc.months >= 6 ? 1 : 0) : 0;
    const gratuity = eligibleGratuity && basicMonthly ? Math.round((basicMonthly * 15 * gYears) / 26) : 0;
    const e: FfsLine[] = [
      { label: "Pending salary", amount: Math.round(sum.payroll.pending.total || 0), note: sum.payroll.pending.items.map((i) => `${mLabel(i.month)}${i.estimated ? " (est.)" : ""}`).join(", ") },
      { label: "Leave encashment (PL)", amount: gross && plBal ? Math.round((plBal * gross) / 30) : 0, note: plBal ? `${plBal} PL day(s) × gross/30` : "No PL balance" },
      { label: "Bonus (pro-rata this FY)", amount: bonus, note: sum.payroll.bonusAnnual ? `${fyMonths}/12 of ${inr(sum.payroll.bonusAnnual)}` : "No bonus in CTC" },
      { label: "Gratuity", amount: gratuity, note: eligibleGratuity ? `15/26 × Basic ${inr(basicMonthly)} × ${gYears} yr(s)` : "Not eligible (less than 5 years)" },
    ];
    const d: FfsLine[] = [
      { label: "Loan / advance recovery", amount: Math.round(sum.deductions.outstanding || 0), note: sum.deductions.outstanding ? "Outstanding loan balance" : "" },
      { label: "Notice period recovery", amount: 0, note: "" },
      { label: "Other recovery", amount: 0, note: "" },
    ];
    return { e, d };
  }, [sum, svc, basicMonthly]);

  useEffect(() => {
    if (!sum) return;
    if (rec) {
      setEarn(rec.earnings.map((l) => ({ ...l, key: k() }))); setDed(rec.deductions.map((l) => ({ ...l, key: k() })));
      setMonth(rec.settlementMonth); setNotes(rec.notes ?? ""); setCloseLoans(rec.closeLoans ?? true);
    } else if (proposal) {
      setEarn(proposal.e.map((l) => ({ ...l, key: k() }))); setDed(proposal.d.map((l) => ({ ...l, key: k() })));
    }
    setDirty(false);
  }, [rec, sum, proposal]);

  const te = earn.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const td = ded.reduce((s, l) => s + (Number(l.amount) || 0), 0);
  const settled = rec?.status === "SETTLED";

  function setLine(which: "e" | "d", key: string, patch: Partial<Row>) {
    (which === "e" ? setEarn : setDed)((rows) => rows.map((r) => (r.key === key ? { ...r, ...patch } : r))); setDirty(true);
  }
  function addLine(which: "e" | "d") { (which === "e" ? setEarn : setDed)((rows) => [...rows, { key: k(), label: "", amount: 0, note: "" }]); setDirty(true); }
  function delLine(which: "e" | "d", key: string) { (which === "e" ? setEarn : setDed)((rows) => rows.filter((r) => r.key !== key)); setDirty(true); }

  async function save(): Promise<boolean> {
    const clean = (rows: Row[]) => rows.filter((r) => r.label.trim()).map((r) => ({ label: r.label.trim(), amount: Number(r.amount) || 0, note: r.note ?? "" }));
    setBusy(true);
    try { const r = await apiClient.saveFfs(code, { settlementMonth: month, earnings: clean(earn), deductions: clean(ded), notes, closeLoans }); setRec(r.data); toast.success("FFS saved (draft)."); return true; }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to save"); return false; }
    finally { setBusy(false); }
  }
  async function settle(v: boolean) {
    if (v) {
      if (!confirm(`Settle FFS for ${sum?.name}?\n\nNet payable ${inr(te - td)} in ${mLabel(month)}.${closeLoans && ded.some((l) => /loan/i.test(l.label) && Number(l.amount) > 0) ? "\nTheir active loan(s) will be closed." : ""}`)) return;
      if ((dirty || !rec) && !(await save())) return;
    }
    setBusy(true);
    try { const r = await apiClient.settleFfs(code, v); setRec(r.data); toast.success(v ? "FFS settled." : "FFS re-opened."); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to update"); }
    finally { setBusy(false); }
  }

  const inp = "h-9 px-2 rounded-md bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container disabled:bg-transparent";
  // called as a function (not <Lines/>) so inputs keep focus while typing
  const lines = ({ which, rows, title, total, color }: { which: "e" | "d"; rows: Row[]; title: string; total: number; color: string }) => (
    <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden ffs-card">
      <div className="flex items-center justify-between px-space-md py-3 border-b border-surface-container-high"><h3 className="font-semibold">{title}</h3><span className="font-bold tabular-nums" style={{ color }}>{inr(total)}</span></div>
      <table className="w-full text-left text-sm">
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-surface-container-high last:border-b-0 align-top">
              <td className="px-space-md py-2 w-[38%]"><input disabled={settled} value={r.label} onChange={(e) => setLine(which, r.key, { label: e.target.value })} placeholder="Item" className={`${inp} w-full font-medium`} /></td>
              <td className="px-2 py-2"><input disabled={settled} value={r.note ?? ""} onChange={(e) => setLine(which, r.key, { note: e.target.value })} placeholder="Note" className={`${inp} w-full text-on-surface-variant`} /></td>
              <td className="px-2 py-2 w-36"><input disabled={settled} value={String(r.amount)} onChange={(e) => setLine(which, r.key, { amount: e.target.value.replace(/[^0-9.-]/g, "") as unknown as number })} className={`${inp} w-full text-right tabular-nums`} /></td>
              <td className="pr-space-md py-2 w-8 ffs-noprint">{!settled && <button type="button" onClick={() => delLine(which, r.key)} title="Remove" className="text-on-surface-variant hover:text-red-600 mt-1.5"><span className="material-symbols-outlined text-[18px]">close</span></button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!settled && <button type="button" onClick={() => addLine(which)} className="m-space-md text-sm font-semibold ffs-noprint" style={{ color: "#ea580c" }}>+ Add line</button>}
    </section>
  );

  if (loading) return <div className="p-10 text-center text-on-surface-variant">Loading…</div>;
  if (!sum) return <div className="p-10 text-center text-on-surface-variant">Employee not found. <Link href="/exit" className="underline">Back to Exit</Link></div>;

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <style>{`@media print { aside, header, .ffs-noprint { display:none !important; } .ffs-card { box-shadow:none !important; border:1px solid #e5e7eb; } input { border:none !important; background:transparent !important; } }`}</style>
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-space-sm">
        <div>
          <div className="text-[14px] ffs-noprint"><Link href="/exit" className="text-on-surface-variant hover:underline">Exit</Link><span className="text-on-surface-variant"> › FFS</span></div>
          <h1 className="font-headline-lg text-headline-lg tracking-tight">Full &amp; Final Settlement</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 ffs-noprint">
          <span className="text-sm font-semibold px-3 py-1 rounded-full" style={settled ? { background: "#dcfce7", color: "#166534" } : rec ? { background: "#ffedd5", color: "#9a3412" } : { background: "#f1f5f9", color: "#475569" }}>{settled ? `Settled ${dmy(rec?.settledAt)}` : rec ? "Draft" : "Not started"}</span>
          <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 h-10 px-4 rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg"><span className="material-symbols-outlined text-[18px]">print</span>Print</button>
          {settled ? (
            <button type="button" disabled={busy} onClick={() => { if (confirm("Re-open this settled FFS to change it?")) void settle(false); }} className="h-10 px-4 rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg">Re-open</button>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => void save()} className="flex items-center gap-1.5 h-10 px-4 rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg"><span className="material-symbols-outlined text-[18px]">save</span>Save Draft</button>
              <button type="button" disabled={busy} onClick={() => void settle(true)} className="flex items-center gap-1.5 h-10 px-4 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg shadow-sm"><span className="material-symbols-outlined text-[18px]">task_alt</span>Settle</button>
            </>
          )}
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md grid grid-cols-2 md:grid-cols-6 gap-4 ffs-card">
        {[["Employee", `${sum.name}`], ["Code", `#${sum.employeeCode}`], ["HQ", sum.territory || "—"], ["Joined", dmy(sum.joinDate)], ["Last working day", dmy(sum.leftDate)], ["Service", svc ? `${svc.years} yr ${svc.months} mo` : "—"]].map(([l, v]) => (
          <div key={l}><div className="text-[12px] text-on-surface-variant uppercase font-semibold">{l}</div><div className="font-semibold mt-0.5">{v}</div></div>
        ))}
      </section>

      {!rec && <section className="rounded-xl px-space-md py-3 text-sm ffs-noprint" style={{ background: "#f0f9ff", border: "1px solid #bae6fd" }}>These amounts are <strong>proposed</strong> from the exit details (pending salary, PL balance, bonus in CTC, service for gratuity, loans). Check and change any line, then <strong>Save Draft</strong> or <strong>Settle</strong>.</section>}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-space-md">
        {lines({ which: "e", rows: earn, title: "Earnings (payable)", total: te, color: "#047857" })}
        {lines({ which: "d", rows: ded, title: "Deductions (recovery)", total: td, color: "#b91c1c" })}
      </div>

      <section className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col md:flex-row md:items-end gap-space-md ffs-card">
        <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">Payout month</span>
          <input type="month" disabled={settled} value={month} onChange={(e) => { setMonth(e.target.value); setDirty(true); }} className={`${inp} h-10`} /></label>
        <label className="flex-1 flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">Notes</span>
          <input disabled={settled} value={notes} onChange={(e) => { setNotes(e.target.value); setDirty(true); }} placeholder="e.g. assets returned, no dues" className={`${inp} h-10`} /></label>
        <label className="flex items-center gap-2 text-sm ffs-noprint"><input type="checkbox" disabled={settled} checked={closeLoans} onChange={(e) => { setCloseLoans(e.target.checked); setDirty(true); }} />Close loans when settled</label>
        <div className="text-right md:ml-auto">
          <div className="text-[12px] font-semibold text-on-surface-variant uppercase">Net payable</div>
          <div className="text-3xl font-bold tabular-nums" style={{ color: te - td < 0 ? "#b91c1c" : "#047857" }}>{inr(te - td)}</div>
          {te - td < 0 && <div className="text-[12px]" style={{ color: "#b91c1c" }}>Employee owes the company</div>}
        </div>
      </section>
      {rec && <div className="text-[12px] text-on-surface-variant">Last saved by {rec.updatedBy || "—"}{rec.settledBy ? ` · settled by ${rec.settledBy}` : ""}</div>}
    </div>
  );
}
