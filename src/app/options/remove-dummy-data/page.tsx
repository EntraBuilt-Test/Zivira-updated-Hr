"use client";

// HR Options > Remove Dummy Data (Dec 2026). Lists the demo / test employees (codes that are not the real
// E0001 style, e.g. MR-001, ABM-001, TES_57) with how many records each has. HR ticks them, types REMOVE
// and confirms. Removes the employee, their login and every record under their code. Cannot be undone.
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { OptionsNav } from "@/components/OptionsNav";
import { apiClient, type DummyEmployee } from "@/lib/api-client";

export default function RemoveDummyDataPage() {
  const [rows, setRows] = useState<DummyEmployee[] | null>(null);
  const [under, setUnder] = useState<{ employeeCode: string; name: string; reportingManager: string }[]>([]);
  const [pick, setPick] = useState<Set<string>>(new Set());
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ total: number; removed: { collection: string; records: number }[]; codes: string[]; realEmployeesUnlinked: number } | null>(null);
  const [error, setError] = useState("");
  const [partial, setPartial] = useState(false);

  const load = () => {
    setRows(null); setError("");
    apiClient.dummyData().then((r) => { setRows(r.data.employees); setPartial(!!r.data.countsPartial); setUnder(r.data.realEmployeesUnderThem); setPick(new Set(r.data.employees.map((e) => e.employeeCode))); })
      .catch((e) => setError(e instanceof Error ? e.message : "Unable to load"));
  };
  useEffect(() => { load(); }, []);

  async function remove() {
    if (!pick.size) return toast.error("Tick at least one employee.");
    if (word !== "REMOVE") return toast.error('Type REMOVE (capital letters) to confirm.');
    if (!window.confirm(`Permanently delete ${pick.size} dummy employee(s) and all their records? This cannot be undone.`)) return;
    setBusy(true);
    try {
      const r = await apiClient.removeDummyData(Array.from(pick));
      setResult(r.data); setWord(""); toast.success(`Removed ${r.data.codes.length} dummy employee(s).`); load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to remove"); }
    finally { setBusy(false); }
  }

  const all = rows ?? [];
  const toggle = (c: string) => setPick((p) => { const n = new Set(p); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Options · Delete</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">Remove Dummy Data</h1>
        <p className="text-on-surface-variant mt-0.5">Demo / test employees added before the real data - every code that is not the real E0001 style. Their login and all records under their code are deleted. Audit log is kept.</p>
      </section>
      <OptionsNav />
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <div className="rounded-xl p-space-md text-sm" style={{ background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" }}>
          <b>Done.</b> Removed {result.codes.length} dummy employee(s) - {result.total} record(s): {result.removed.map((r) => `${r.collection} ${r.records}`).join(", ")}.
          {result.realEmployeesUnlinked ? ` ${result.realEmployeesUnlinked} real employee(s) had a dummy manager and now have no manager - set it in the Organogram.` : ""}
        </div>
      )}
      <div className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        {rows === null ? <p className="p-6 text-center text-gray-400 flex items-center justify-center gap-2"><span className="w-4 h-4 rounded-full border-2 border-gray-300 border-t-orange-600 animate-spin" />Checking all records... (up to 15 seconds)</p> : all.length === 0 ? <p className="p-6 text-center text-gray-500">No dummy employees found - every employee has an E-style code.</p> : (
          <table className="w-full text-sm">
            <thead className="bg-surface-container-low text-left text-[12px] uppercase text-on-surface-variant">
              <tr>
                <th className="px-4 py-3"><input type="checkbox" checked={pick.size === all.length} onChange={() => setPick(pick.size === all.length ? new Set() : new Set(all.map((e) => e.employeeCode)))} /></th>
                <th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Designation</th><th className="px-4 py-3">HQ</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Records</th>
              </tr>
            </thead>
            <tbody>
              {all.map((e) => (
                <tr key={e.employeeCode} className="border-t border-surface-container-high hover:bg-surface-container-low/50">
                  <td className="px-4 py-2.5"><input type="checkbox" checked={pick.has(e.employeeCode)} onChange={() => toggle(e.employeeCode)} /></td>
                  <td className="px-4 py-2.5 font-mono">{e.employeeCode}</td>
                  <td className="px-4 py-2.5 font-medium">{e.name}</td>
                  <td className="px-4 py-2.5">{e.designation || "-"}</td>
                  <td className="px-4 py-2.5">{e.territory || "-"}</td>
                  <td className="px-4 py-2.5">{e.status}{e.codePending ? " · code pending" : ""}</td>
                  <td className="px-4 py-2.5 text-right">{e.records}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {partial && <p className="text-[12px] text-gray-500">Some record counts could not be finished in time - they may be higher. Removing still deletes everything under the code.</p>}
      {under.length > 0 && (
        <p className="text-sm rounded-lg px-4 py-2" style={{ background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412" }}>
          {under.length} real employee(s) report to a dummy manager ({under.slice(0, 5).map((u) => `${u.name} → ${u.reportingManager}`).join(", ")}{under.length > 5 ? "..." : ""}). They will have no manager after removal.
        </p>
      )}
      {all.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <input value={word} onChange={(e) => setWord(e.target.value)} placeholder="Type REMOVE to confirm" className="h-10 w-60 px-3 rounded-md border border-gray-300 text-sm" />
          <button type="button" disabled={busy || !pick.size || word !== "REMOVE"} onClick={() => void remove()} className="h-10 px-5 rounded-md text-sm font-semibold text-white disabled:opacity-50" style={{ background: "#dc2626" }}>
            {busy ? "Removing..." : `Remove ${pick.size} dummy employee(s)`}
          </button>
          <span className="text-[12px] text-gray-500">This cannot be undone.</span>
        </div>
      )}
    </div>
  );
}
