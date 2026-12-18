"use client";

// Dec 2026 -- Payroll Inputs > Income Tax (greytHR style): TDS deducted from each employee this month,
// with the financial-year-to-date gross and TDS. HR types the month's TDS for draft rows.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type IncomeTaxRow } from "@/lib/api-client";
import { PayrollFrame, SearchBox, StatusPill, Empty, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet } from "@/components/payroll-ui";

export default function IncomeTaxPage() {
  const [month, setMonth] = useState(thisMonth());
  const [rows, setRows] = useState<IncomeTaxRow[]>([]);
  const [fy, setFy] = useState("");
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (m: string) => {
    setLoading(true); setEdits({});
    try { const r = await apiClient.payrollIncomeTax(m); setRows(r.data.rows); setFy(r.data.fyStart); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);
  const list = useMemo(() => rows.filter((r) => matches(q, r.name, r.employeeCode, r.territory)), [rows, q]);
  const changed = Object.entries(edits).filter(([id, v]) => { const r = rows.find((x) => x.id === id); return r && v !== "" && Number(v) !== r.monthTax; });

  async function save() {
    setSaving(true);
    let ok = 0; const bad: string[] = [];
    for (const [id, v] of changed) {
      try { await apiClient.updatePayrollRun(id, { estimatedTax: Number(v) }); ok++; } catch (e) { bad.push(`${rows.find((r) => r.id === id)?.name}: ${errMsg(e)}`); }
    }
    if (ok) toast.success(`${ok} TDS amount(s) saved - net pay updated.`);
    if (bad.length) toast.error(bad.join("\n"));
    setSaving(false); await load(month);
  }

  const fyLabel = fy ? `FY ${fy.slice(0, 4)}-${String(Number(fy.slice(0, 4)) + 1).slice(2)}` : "FY";
  return (
    <PayrollFrame title="Income Tax" crumb="Income Tax" month={month} onMonth={setMonth}
      help={<>TDS (income tax) taken from salary in <strong>{monthLabel(month)}</strong>, with <strong>{fyLabel}</strong> totals so far. Type the month&apos;s TDS for each employee and click <strong>Save</strong> (only draft payroll rows can change). Process payroll first so the employees are listed.</>}
      actions={<>
        <button type="button" className={cls.btn} onClick={() => void exportSheet(`Income_Tax_${month}`, `Income Tax (TDS) - ${monthLabel(month)}`, ["Employee No", "Name", "HQ", "Gross this month", "TDS this month", `${fyLabel} Gross`, `${fyLabel} TDS`, "Months"], list.map((r) => [r.employeeCode, r.name, r.territory, r.monthGross, r.monthTax, r.ytdGross, r.ytdTax, r.months]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>
        {changed.length > 0 && <button type="button" className={cls.btn} onClick={() => setEdits({})}>Undo</button>}
        <button type="button" className={cls.primary} disabled={!changed.length || saving} onClick={() => void save()}><span className="material-symbols-outlined text-[18px]">save</span>{saving ? "Saving…" : `Save${changed.length ? ` (${changed.length})` : ""}`}</button>
      </>}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
        {[["TDS this month", inr(rows.reduce((s, r) => s + r.monthTax, 0))], [`${fyLabel} TDS so far`, inr(rows.reduce((s, r) => s + r.ytdTax, 0))], ["Employees with TDS", String(rows.filter((r) => r.monthTax > 0).length)]].map(([l, v]) => (
          <div key={l} className={`${cls.card} p-space-md`}><div className="text-sm text-on-surface-variant">{l}</div><div className="text-2xl font-bold mt-1">{v}</div></div>
        ))}
      </div>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="p-space-md border-b border-surface-container-high"><SearchBox value={q} onChange={setQ} /></div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text={`Payroll is not processed for ${monthLabel(month)} yet.`} /> : (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr><th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={`${cls.th} text-right`}>Gross (month)</th><th className={`${cls.th} text-right`}>TDS (month)</th><th className={`${cls.th} text-right`}>{fyLabel} Gross</th><th className={`${cls.th} text-right`}>{fyLabel} TDS</th><th className={cls.th}>Payroll</th></tr></thead>
              <tbody>
                {list.map((r) => {
                  const v = edits[r.id] ?? String(r.monthTax); const dirty = edits[r.id] !== undefined && Number(edits[r.id]) !== r.monthTax;
                  return (
                    <tr key={r.id} className={cls.tr} style={dirty ? { background: "rgba(249,115,22,0.06)" } : undefined}>
                      <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode}</div></td>
                      <td className={cls.td}>{r.territory || "—"}</td>
                      <td className={cls.num}>{inr(r.monthGross)}</td>
                      <td className="py-1.5 px-3 text-right">{r.status === "DRAFT" ? <input value={v} onChange={(e) => setEdits({ ...edits, [r.id]: e.target.value.replace(/[^0-9.]/g, "") })} className="w-28 h-9 px-2 rounded-md bg-surface-container-low text-sm text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-container" style={dirty ? { background: "#ffedd5", fontWeight: 700 } : undefined} /> : <span className="text-sm tabular-nums">{inr(r.monthTax)}</span>}</td>
                      <td className={cls.num}>{inr(r.ytdGross)}</td><td className={cls.num}><strong>{inr(r.ytdTax)}</strong></td>
                      <td className={cls.td}><StatusPill status={r.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PayrollFrame>
  );
}
