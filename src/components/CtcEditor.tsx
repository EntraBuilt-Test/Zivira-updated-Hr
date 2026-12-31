"use client";

// Dec 2026 -- HR profile > Salary (CTC) > Add / Edit CTC: type one employee's salary (current and, optionally, a revision)
// instead of uploading Excel. Gross Monthly, Gross Annual and Total CTC are worked out from the parts.
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient } from "@/lib/api-client";
import { CustomDatePicker } from "@/components/CustomDatePicker";

type Row = Record<string, unknown>;
// [label shown, CTC upload column, saved field]
const MONTHLY: [string, string, string][] = [
  ["Basic", "Basic", "basic"], ["HRA", "HRA", "hra"], ["Edu", "Edu", "edu"], ["Medical", "Medical", "medical"], ["Uniform", "Uniform", "uniform"],
  ["Bonus", "Bonus", "bonus"], ["LTA", "LTA", "lta"], ["Supplementary Allowance", "Supplementary Allowance", "supplementary"]
];
const ANNUAL: [string, string, string][] = [
  ["PF (annual)", "PF", "pf"], ["Bonus (annual)", "Bonus Calculation", "bonusAnnual"], ["Gratuity (annual)", "Gratuity Calculation", "gratuityAnnual"], ["LTA (annual)", "LTA Annual", "ltaAnnual"]
];
const n = (v: unknown) => { const x = Number(String(v ?? "").replace(/,/g, "")); return Number.isFinite(x) ? x : 0; };
const isoOf = (v: unknown) => (v ? String(v).slice(0, 10) : "");
const toDmy = (iso: string) => (iso ? iso.split("-").reverse().join("/") : "");

function fromSaved(c: Row | undefined): Record<string, string> {
  const o: Record<string, string> = {};
  for (const [, col, k] of [...MONTHLY, ...ANNUAL]) o[col] = c && c[k] !== undefined && c[k] !== null && n(c[k]) ? String(Math.round(n(c[k]) * 100) / 100) : "";
  return o;
}
function totals(v: Record<string, string>) {
  const gm = MONTHLY.reduce((s, [, col]) => s + n(v[col]), 0);
  const ga = gm * 12;
  const total = ga + ANNUAL.reduce((s, [, col]) => s + n(v[col]), 0);
  return { gm: Math.round(gm), ga: Math.round(ga), total: Math.round(total) };
}

export function CtcEditor({ employeeCode, saved, onClose, onSaved }: { employeeCode: string; saved: Row[]; onClose: () => void; onSaved: () => void }) {
  const cur = saved.find((c) => c.version === "CURRENT");
  const rev = saved.find((c) => c.version === "REVISION");
  const [current, setCurrent] = useState(fromSaved(cur));
  const [revised, setRevised] = useState(fromSaved(rev));
  const [withRevision, setWithRevision] = useState(Boolean(rev));
  const [salaryFrom, setSalaryFrom] = useState(isoOf(cur?.effectiveFrom));
  const [revisionFrom, setRevisionFrom] = useState(isoOf(rev?.effectiveFrom));
  const [busy, setBusy] = useState(false);
  const tc = useMemo(() => totals(current), [current]);
  const tr = useMemo(() => totals(revised), [revised]);

  const pack = (v: Record<string, string>, t: { gm: number; ga: number; total: number }) => {
    const o: Record<string, number> = {};
    for (const [, col] of [...MONTHLY, ...ANNUAL]) o[col] = n(v[col]);
    o["Gross Monthly"] = t.gm; o["Gross Annual"] = t.ga; o["Total CTC"] = t.total;
    return o;
  };
  async function save() {
    if (!tc.gm) { toast.error("Enter the current salary (at least Basic)."); return; }
    if (withRevision && !tr.gm) { toast.error("Enter the revised salary, or untick 'Add a revision'."); return; }
    if (withRevision && !revisionFrom) { toast.error("Choose the date the revised salary starts."); return; }
    setBusy(true);
    try {
      await apiClient.saveEmployeeCtc(employeeCode, {
        current: pack(current, tc), salaryFrom: toDmy(salaryFrom),
        revision: withRevision ? pack(revised, tr) : null, revisionFrom: withRevision ? toDmy(revisionFrom) : undefined,
        region: String(cur?.region ?? rev?.region ?? ""),
        removeRevision: !withRevision && Boolean(rev)
      });
      toast.success("CTC saved. Run Process Payroll again to use it in this month's payroll.");
      onSaved(); onClose();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Could not save the CTC"); }
    finally { setBusy(false); }
  }

  const inp = "w-full h-9 px-2 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-950 text-right text-sm";
  const cell = (v: Record<string, string>, set: (x: Record<string, string>) => void, col: string) => (
    <input className={inp} inputMode="decimal" value={v[col] ?? ""} onChange={(e) => set({ ...v, [col]: e.target.value.replace(/[^0-9.]/g, "") })} />
  );
  const money = (x: number) => `₹ ${x.toLocaleString("en-IN")}`;
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-2xl max-h-[92vh] overflow-auto p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">{cur ? "Edit CTC" : "Add CTC"} - {employeeCode}</h3>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl leading-none" aria-label="Close">×</button>
        </div>
        <label className="flex items-center gap-2 text-sm mb-4">
          <input type="checkbox" checked={withRevision} onChange={(e) => setWithRevision(e.target.checked)} /> Add a revision (new salary from a date)
          {rev && !withRevision ? <span className="text-xs text-red-600">- the saved revision will be removed</span> : null}
        </label>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-gray-500 border-b border-gray-100 dark:border-gray-800">
              <th className="text-left py-2">Component (monthly)</th><th className="text-right py-2 w-40">Current</th>{withRevision && <th className="text-right py-2 w-40">Revised</th>}
            </tr>
          </thead>
          <tbody>
            {MONTHLY.map(([label, col]) => (
              <tr key={col}><td className="py-1 text-gray-700 dark:text-gray-300">{label}</td><td className="py-1">{cell(current, setCurrent, col)}</td>{withRevision && <td className="py-1 pl-2">{cell(revised, setRevised, col)}</td>}</tr>
            ))}
            <tr className="font-semibold border-t border-gray-100 dark:border-gray-800"><td className="py-2">Gross Monthly</td><td className="py-2 text-right">{money(tc.gm)}</td>{withRevision && <td className="py-2 text-right">{money(tr.gm)}</td>}</tr>
            <tr className="font-semibold"><td className="py-1">Gross Annual (x 12)</td><td className="py-1 text-right">{money(tc.ga)}</td>{withRevision && <td className="py-1 text-right">{money(tr.ga)}</td>}</tr>
            {ANNUAL.map(([label, col]) => (
              <tr key={col}><td className="py-1 text-gray-700 dark:text-gray-300">{label}</td><td className="py-1">{cell(current, setCurrent, col)}</td>{withRevision && <td className="py-1 pl-2">{cell(revised, setRevised, col)}</td>}</tr>
            ))}
            <tr className="font-bold border-t border-gray-200 dark:border-gray-700"><td className="py-2">Total CTC (annual)</td><td className="py-2 text-right">{money(tc.total)}</td>{withRevision && <td className="py-2 text-right">{money(tr.total)}</td>}</tr>
          </tbody>
        </table>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
          <label className="flex flex-col gap-1 text-sm text-gray-600">Current salary from (empty = joining date)
            <CustomDatePicker value={salaryFrom} onChange={setSalaryFrom} />
          </label>
          {withRevision && (
            <label className="flex flex-col gap-1 text-sm text-gray-600">Revised salary from *
              <CustomDatePicker value={revisionFrom} onChange={setRevisionFrom} />
            </label>
          )}
        </div>
        <p className="text-[11px] text-gray-400 mt-3">Total CTC = Gross Annual + PF + Bonus + Gratuity + LTA (annual). Payroll uses the revised salary from its date, the current one before it.</p>
        <div className="flex justify-end gap-2 mt-5">
          <button type="button" onClick={onClose} className="px-4 h-10 rounded-md border border-gray-300 text-sm font-semibold text-gray-700">Cancel</button>
          <button type="button" disabled={busy} onClick={() => void save()} className="px-5 h-10 rounded-md text-white text-sm font-semibold disabled:opacity-60" style={{ background: "#ea580c" }}>{busy ? "Saving..." : "Save CTC"}</button>
        </div>
      </div>
    </div>
  );
}
