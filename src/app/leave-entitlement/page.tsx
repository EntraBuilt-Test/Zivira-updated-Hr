"use client";

// Leave Entitlement (HR, Dec 2026) - rebuilt like sanpharma "Leave Entitlement - Entry" and "Leave Status View".
//  * Entry: pick a person (they + everyone under them) or all employees, and a year. Leave Balance (read-only)
//    and Leave Eligibility (editable) for CL / PL / SL / LOP. "Fill by rule" helps set new joiners pro-rata.
//  * Status View: Eligibility, Leave Taken in From..To month, Balance - Print / Excel.
// Balance = Eligibility - APPROVED leave of the year. Same numbers the Field / Manager apps show.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiClient, type Employee, type LeaveEntRow, type LeaveQ } from "@/lib/api-client";

const ORANGE = "#ea580c";
const Q: (keyof LeaveQ)[] = ["cl", "pl", "sl", "lop"];
const QL: Record<keyof LeaveQ, string> = { cl: "CL", pl: "PL", sl: "SL", lop: "LOP" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const lc = (v: unknown) => s(v).trim().toLowerCase();
const dmy = (v: unknown) => { const d = s(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : "—"; };
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
// designation colours like sanpharma's list (top mgmt, ZBM/SM, RBM, ABM, BE)
function desigColor(d: unknown) {
  const u = s(d).toUpperCase();
  if (/HEAD|DIRECTOR|GENERAL MANAGER|\bGM\b|\bDGM\b|NBM|NATIONAL/.test(u)) return "#bfdbfe";
  if (/ZONAL|ZBM|SALES MANAGER|\bSM\b/.test(u)) return "#bbf7d0";
  if (/REGIONAL|RBM/.test(u)) return "#fed7aa";
  if (/AREA BUSINESS|ABM/.test(u)) return "#fef08a";
  if (/BUSINESS EXECUTIVE|\bBE\b/.test(u)) return "#fbcfe8";
  return "#f3f4f6";
}
const shortDesig = (d: unknown) => {
  const u = s(d).toUpperCase();
  if (u.includes("AREA BUSINESS")) return "ABM"; if (u.includes("REGIONAL BUSINESS")) return "RBM"; if (u.includes("ZONAL BUSINESS")) return "ZBM";
  if (u === "BUSINESS EXECUTIVE") return "BE"; if (u.includes("SR.BUSINESS") || u.includes("SENIOR BUSINESS")) return "Sr BE"; if (u === "BUSINESS HEAD") return "BH";
  return s(d);
};

function PersonPicker({ emps, value, onChange }: { emps: Employee[]; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: PointerEvent) => { if (ref.current && !ref.current.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const list = emps.filter((e) => !q || lc(`${e.name} ${e.employeeCode} ${e.territory} ${e.designation}`).includes(lc(q))).slice(0, 300);
  const cur = emps.find((e) => s(e.employeeCode) === value);
  return (
    <div ref={ref} className="relative w-full">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full h-10 px-3 rounded-md border border-gray-300 bg-white text-sm text-left flex items-center justify-between">
        <span className="truncate">{cur ? `${cur.name} - ${shortDesig(cur.designation)} - ${cur.territory} (${cur.employeeCode})` : "All employees"}</span><span className="text-gray-400">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white border border-gray-200 rounded-md shadow-lg">
          <div className="p-2 border-b border-gray-100"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, code, HQ…" className="w-full h-9 px-3 rounded border border-gray-200 text-sm focus:outline-none focus:border-orange-500" /></div>
          <div className="overflow-y-auto" style={{ maxHeight: 320 }}>
            <button type="button" onClick={() => { onChange(""); setOpen(false); setQ(""); }} className="block w-full text-left px-3 py-2 text-[13px] font-semibold hover:bg-gray-100">All employees</button>
            {list.map((e) => (
              <button key={s(e.employeeCode)} type="button" onClick={() => { onChange(s(e.employeeCode)); setOpen(false); setQ(""); }}
                className="block w-full text-left px-3 py-1.5 text-[12px] border-b border-white hover:brightness-95" style={{ background: desigColor(e.designation) }}>
                {s(e.name).toUpperCase()} - {shortDesig(e.designation)} - {s(e.territory).toUpperCase()} <span className="text-gray-500">({e.employeeCode})</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LeaveEntitlementPage() {
  const thisYear = new Date().getFullYear();
  const [tab, setTab] = useState<"Entry" | "View">("Entry");
  const [emps, setEmps] = useState<Employee[]>([]);
  const [root, setRoot] = useState("");
  const [year, setYear] = useState(thisYear);
  const [fromM, setFromM] = useState(new Date().getMonth() + 1);
  const [toM, setToM] = useState(new Date().getMonth() + 1);
  const [rows, setRows] = useState<LeaveEntRow[] | null>(null);
  const [edits, setEdits] = useState<Record<string, Partial<Record<keyof LeaveQ, string>>>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [rule, setRule] = useState({ cl: "10", sl: "", pl: "", onlyEmpty: true });
  const [shown, setShown] = useState<{ tab: "Entry" | "View"; year: number; fromM: number; toM: number; root: string } | null>(null);

  useEffect(() => {
    apiClient.employees().then((r) => setEmps(r.data.filter((e) => e.status === "ACTIVE" && !e.codePending).sort((a, b) => s(a.name).localeCompare(s(b.name))))).catch(() => setEmps([]));
  }, []);

  async function view() {
    setLoading(true); setMsg(null); setEdits({});
    try {
      if (tab === "Entry") setRows((await apiClient.leaveEntitlement(year, root || undefined)).data.rows);
      else setRows((await apiClient.leaveStatus(year, fromM, Math.max(fromM, toM), root || undefined)).data.rows);
      setShown({ tab, year, fromM, toM: Math.max(fromM, toM), root });
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Unable to load" }); setRows(null); }
    finally { setLoading(false); }
  }
  useEffect(() => { setRows(null); setShown(null); setEdits({}); setMsg(null); }, [tab]);

  const valueOf = (r: LeaveEntRow, k: keyof LeaveQ) => edits[r.employeeCode]?.[k] ?? fmt(r.eligibility[k]);
  const changed = useMemo(() => Object.entries(edits).filter(([code, e]) => {
    const r = rows?.find((x) => x.employeeCode === code); if (!r) return false;
    return Q.some((k) => e[k] !== undefined && Number(e[k]) !== r.eligibility[k]);
  }), [edits, rows]);
  const setCell = (code: string, k: keyof LeaveQ, v: string) => setEdits((p) => ({ ...p, [code]: { ...p[code], [k]: v.replace(/[^0-9.]/g, "") } }));

  async function save() {
    if (!changed.length) return;
    setSaving(true); setMsg(null);
    try {
      const body = changed.map(([code, e]) => ({ employeeCode: code, ...Object.fromEntries(Q.filter((k) => e[k] !== undefined && e[k] !== "").map((k) => [k, Number(e[k])])) }));
      const r = await apiClient.saveLeaveEntitlement(year, body);
      setMsg({ ok: r.data.errors.length === 0, text: `${r.data.saved} employee(s) saved.${r.data.errors.length ? ` Not saved: ${r.data.errors.map((x) => `${x.employeeCode} (${x.reason})`).join(", ")}` : ""}` });
      await view();
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Unable to save" }); }
    finally { setSaving(false); }
  }

  // Pro-rata for people who joined in the selected year: months from the joining month to December.
  function fillByRule() {
    if (!rows) return;
    const per = { cl: Number(rule.cl), sl: Number(rule.sl), pl: Number(rule.pl) };
    const next = { ...edits }; let n = 0;
    for (const r of rows) {
      if (rule.onlyEmpty && r.eligibilitySet) continue;
      const jd = s(r.joinDate).slice(0, 10);
      const months = /^\d{4}/.test(jd) && Number(jd.slice(0, 4)) === year ? 13 - Number(jd.slice(5, 7)) : /^\d{4}/.test(jd) && Number(jd.slice(0, 4)) > year ? 0 : 12;
      const e: Partial<Record<keyof LeaveQ, string>> = { ...next[r.employeeCode] };
      for (const k of ["cl", "sl", "pl"] as const) if (rule[k] !== "" && Number.isFinite(per[k])) e[k] = String(Math.round((per[k] * months) / 12));
      next[r.employeeCode] = e; n++;
    }
    setEdits(next);
    setMsg({ ok: true, text: `Filled ${n} employee(s) by the rule (not saved yet). Check the numbers, then click Save.` });
  }

  async function exportExcel() {
    if (!rows || !shown) return;
    const XLSX = await import("xlsx");
    const head = shown.tab === "View" ? `Leave Status View for ${MONTHS[shown.fromM - 1]} ${shown.year} To ${MONTHS[shown.toM - 1]} ${shown.year}` : `Leave Entitlement ${shown.year}`;
    if (shown.tab === "View" && isPast(shown.year, shown.toM)) {
      const bal = `Leave Balance (end of ${MONTHS[shown.toM - 1]} ${shown.year})`;
      const a2: (string | number)[][] = [[head], ["S.No", "Employee id", "FieldForce Name", "Designation", "HQ", "Joining Date", "Leave Taken", "", "", "", bal, "", "", ""], ["", "", "", "", "", "", "CL", "PL", "SL", "LOP", "CL", "PL", "SL", "LOP"]];
      rows.forEach((r, i) => a2.push([i + 1, r.employeeCode, r.name, shortDesig(r.designation), r.territory, dmy(r.joinDate), ...Q.map((k) => r.taken[k]), ...Q.map((k) => r.balance[k])]));
      const w2 = XLSX.utils.aoa_to_sheet(a2);
      w2["!merges"] = [{ s: { r: 1, c: 6 }, e: { r: 1, c: 9 } }, { s: { r: 1, c: 10 }, e: { r: 1, c: 13 } }];
      const b2 = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(b2, w2, "Leave Status");
      XLSX.writeFile(b2, `Leave_Status_View_${MONTHS[shown.fromM - 1]}-${MONTHS[shown.toM - 1]}_${shown.year}.xlsx`);
      return;
    }
    const g2 = shown.tab === "View" ? "Leave Taken" : "Leave Balance";
    const aoa: (string | number)[][] = [[head], ["S.No", "Employee id", "FieldForce Name", "Designation", "HQ", "Joining Date", "Leave Eligibility", "", "", "", g2, "", "", "", ...(shown.tab === "View" ? ["Leave Balance", "", "", ""] : [])],
      ["", "", "", "", "", "", "CL", "PL", "SL", "LOP", "CL", "PL", "SL", "LOP", ...(shown.tab === "View" ? ["CL", "PL", "SL", "LOP"] : [])]];
    rows.forEach((r, i) => aoa.push([i + 1, r.employeeCode, r.name, shortDesig(r.designation), r.territory, dmy(r.joinDate), ...Q.map((k) => r.eligibility[k]),
      ...Q.map((k) => (shown.tab === "View" ? r.taken[k] : r.balance[k])), ...(shown.tab === "View" ? Q.map((k) => r.balance[k]) : [])]));
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!merges"] = [{ s: { r: 1, c: 6 }, e: { r: 1, c: 9 } }, { s: { r: 1, c: 10 }, e: { r: 1, c: 13 } }, ...(shown.tab === "View" ? [{ s: { r: 1, c: 14 }, e: { r: 1, c: 17 } }] : [])];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, shown.tab === "View" ? "Leave Status" : "Leave Entitlement");
    XLSX.writeFile(wb, `${shown.tab === "View" ? "Leave_Status_View" : "Leave_Entitlement"}_${shown.year}.xlsx`);
  }

  // Past period (history): no Eligibility columns - only Leave Taken and the balance as it was at the end of that period.
  const nowY = new Date().getFullYear(); const nowM = new Date().getMonth() + 1;
  const isPast = (y: number, to: number) => y < nowY || (y === nowY && to < nowM);
  const past = shown?.tab === "View" && isPast(shown.year, shown.toM);
  const btn = "h-10 px-4 rounded-md text-sm font-semibold";
  const th = "border border-teal-700/30 px-2 py-1.5 text-white text-xs font-semibold";
  const td = "border border-gray-200 px-2 py-1 text-[12px]";
  const years = [thisYear - 1, thisYear, thisYear + 1];
  const neg = (n: number) => (n < 0 ? { color: "#b91c1c", fontWeight: 700 } : undefined);

  return (
    <div className="flex flex-col gap-5 w-full">
      <style>{`@media print { aside, header, .le-noprint { display:none !important; } .le-print { box-shadow:none !important; border:0 !important; } }`}</style>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 le-noprint">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: ORANGE }}>Leave</span>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Leave Entitlement</h1>
          <p className="text-sm text-gray-500">Set each employee&apos;s yearly CL / PL / SL / LOP and see what is taken and left. Balance = eligibility minus approved leave.</p>
        </div>
        <Link href="/employees/bulk-upload" className={`${btn} border border-gray-300 text-gray-700 bg-white inline-flex items-center`}>Excel upload</Link>
      </div>

      <div className="flex gap-1 border-b border-gray-200 le-noprint">
        {(["Entry", "View"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className="px-4 py-2.5 text-sm font-semibold -mb-px"
            style={tab === k ? { color: ORANGE, borderBottom: `2px solid ${ORANGE}` } : { color: "#6b7280", borderBottom: "2px solid transparent" }}>
            {k === "Entry" ? "Entry" : "Leave Status View"}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-gray-200 bg-white p-4 flex flex-col lg:flex-row lg:items-end gap-3 le-noprint">
        <label className="flex-1 text-sm font-medium text-gray-600">Fieldforce Name <span className="text-xs text-gray-400">(person + everyone under them)</span><div className="mt-1"><PersonPicker emps={emps} value={root} onChange={setRoot} /></div></label>
        {tab === "View" && (
          <>
            <label className="text-sm font-medium text-gray-600">From Month<select value={fromM} onChange={(e) => setFromM(Number(e.target.value))} className="mt-1 block h-10 px-3 rounded-md border border-gray-300 bg-white text-sm">{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
            <label className="text-sm font-medium text-gray-600">To Month<select value={toM} onChange={(e) => setToM(Number(e.target.value))} className="mt-1 block h-10 px-3 rounded-md border border-gray-300 bg-white text-sm">{MONTHS.map((m, i) => <option key={m} value={i + 1} disabled={i + 1 < fromM}>{m}</option>)}</select></label>
          </>
        )}
        <label className="text-sm font-medium text-gray-600">Year<select value={year} onChange={(e) => setYear(Number(e.target.value))} className="mt-1 block h-10 px-3 rounded-md border border-gray-300 bg-white text-sm">{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
        <button type="button" onClick={() => void view()} disabled={loading} className={`${btn} text-white disabled:opacity-60`} style={{ background: ORANGE }}>{loading ? "Loading…" : "View"}</button>
      </div>

      {msg && <div className="px-4 py-2 rounded-lg text-sm le-noprint" style={msg.ok ? { background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" } : { background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>{msg.text}</div>}

      {rows && shown?.tab === "Entry" && (
        <>
          <div className="rounded-xl border border-orange-200 bg-orange-50 p-3 flex flex-wrap items-end gap-3 text-sm le-noprint">
            <div className="font-semibold text-orange-800 w-full md:w-auto">Fill by rule <span className="font-normal text-orange-700">(per year; people who joined in {year} get a share from their joining month)</span></div>
            {(["cl", "sl", "pl"] as const).map((k) => (
              <label key={k} className="text-xs text-gray-600">{QL[k]} / year<input value={rule[k]} onChange={(e) => setRule({ ...rule, [k]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="—" className="mt-1 block w-20 h-9 px-2 rounded border border-gray-300 bg-white" /></label>
            ))}
            <label className="flex items-center gap-2 text-xs text-gray-700"><input type="checkbox" checked={rule.onlyEmpty} onChange={(e) => setRule({ ...rule, onlyEmpty: e.target.checked })} />Only employees with nothing set yet</label>
            <button type="button" onClick={fillByRule} className="h-9 px-3 rounded-md border border-orange-300 bg-white text-orange-700 font-semibold">Fill</button>
          </div>

          <div className="flex items-center justify-between le-noprint">
            <span className="text-sm text-gray-500">{rows.length} employee(s){changed.length ? ` · ${changed.length} changed (not saved)` : ""}</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => void exportExcel()} className={`${btn} border border-gray-300 bg-white`}>Excel</button>
              {changed.length > 0 && <button type="button" onClick={() => setEdits({})} className={`${btn} border border-gray-300 bg-white`}>Undo changes</button>}
              <button type="button" onClick={() => void save()} disabled={!changed.length || saving} className={`${btn} text-white disabled:opacity-50`} style={{ background: ORANGE }}>{saving ? "Saving…" : `Save${changed.length ? ` (${changed.length})` : ""}`}</button>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white overflow-auto le-print" style={{ maxHeight: "70vh" }}>
            <table className="w-full border-collapse">
              <thead className="sticky top-0 z-10" style={{ background: "#0e9fb8" }}>
                <tr>
                  {["S.No", "Field Force Name", "HQ", "Designation", "Employee Code", "Date of Joining"].map((h) => <th key={h} rowSpan={2} className={th}>{h}</th>)}
                  <th colSpan={4} className={th}>Leave Balance</th><th colSpan={4} className={th}>Leave Eligibility</th>
                </tr>
                <tr>{[...Q, ...Q].map((k, i) => <th key={i} className={th}>{QL[k]}</th>)}</tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={14} className="p-6 text-center text-gray-500">No employees.</td></tr> : rows.map((r, i) => {
                  const dirty = changed.some(([c]) => c === r.employeeCode);
                  return (
                    <tr key={r.employeeCode} style={{ background: dirty ? "#fff7ed" : i % 2 ? "#f0fdfa" : "#fff" }}>
                      <td className={td}>{i + 1}</td>
                      <td className={`${td} font-semibold`}>{s(r.name).toUpperCase()}{!r.eligibilitySet ? <span className="ml-1 text-[10px] font-normal text-amber-700">(not set)</span> : null}</td>
                      <td className={td}>{s(r.territory).toUpperCase()}</td>
                      <td className={td}>{shortDesig(r.designation)}</td>
                      <td className={td}>{r.employeeCode}</td>
                      <td className={td}>{dmy(r.joinDate)}</td>
                      {Q.map((k) => <td key={`b${k}`} className={`${td} text-center`} style={neg(r.balance[k])}>{fmt(r.balance[k])}</td>)}
                      {Q.map((k) => (
                        <td key={`e${k}`} className={`${td} p-0.5`}>
                          <input value={valueOf(r, k)} onChange={(e) => setCell(r.employeeCode, k, e.target.value)} inputMode="decimal"
                            className="w-14 h-8 px-1.5 rounded border border-gray-300 text-[12px] text-center focus:outline-none focus:border-orange-500"
                            style={edits[r.employeeCode]?.[k] !== undefined && Number(edits[r.employeeCode]?.[k]) !== r.eligibility[k] ? { borderColor: ORANGE, background: "#fff7ed" } : undefined} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-gray-500 le-noprint">Red balance = more approved leave than eligibility. Balance updates automatically when a manager approves leave. Changes are saved only when you click Save.</p>
        </>
      )}

      {rows && shown?.tab === "View" && (
        <>
          <div className="flex items-center justify-between le-noprint">
            <span className="text-sm text-gray-500">{rows.length} employee(s)</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => window.print()} className={`${btn} border border-gray-300 bg-white`}>Print</button>
              <button type="button" onClick={() => void exportExcel()} className={`${btn} text-white`} style={{ background: "#2563eb" }}>Excel</button>
            </div>
          </div>
          <div className="rounded-xl border border-gray-200 bg-white overflow-auto le-print">
            <div className="text-center font-bold underline py-2 text-sm">Leave Status View for the Month of {MONTHS[shown.fromM - 1]} {shown.year} To {MONTHS[shown.toM - 1]} {shown.year}</div>
            {past ? <div className="px-3 pb-1 text-xs text-gray-500">Past period: showing leave taken and the balance as it was at the end of {MONTHS[shown.toM - 1]} {shown.year}.</div> : null}
            {shown.root ? <div className="px-3 pb-2 text-xs">Field Force Name : <strong>{(() => { const e = emps.find((x) => s(x.employeeCode) === shown.root); return e ? `${s(e.name).toUpperCase()} - ${shortDesig(e.designation)} - ${s(e.territory).toUpperCase()}` : shown.root; })()}</strong></div> : null}
            <table className="w-full border-collapse">
              <thead style={{ background: "#0e9fb8" }}>
                <tr>
                  {["S.No", "Employee id", "FieldForce Name", "Designation", "HQ", "Joining Date"].map((h) => <th key={h} rowSpan={2} className={th}>{h}</th>)}
                  {!past && <th colSpan={4} className={th}>Leave Eligibility</th>}
                  <th colSpan={4} className={th}>{shown.fromM === shown.toM ? `${MONTHS[shown.fromM - 1]}-${shown.year}` : `${MONTHS[shown.fromM - 1]} - ${MONTHS[shown.toM - 1]} ${shown.year}`}<br />Leave Taken</th>
                  <th colSpan={4} className={th}>Leave Balance{past ? <><br /><span className="font-normal">(end of {MONTHS[shown.toM - 1]} {shown.year})</span></> : null}</th>
                </tr>
                <tr>{(past ? [...Q, ...Q] : [...Q, ...Q, ...Q]).map((k, i) => <th key={i} className={th}>{QL[k]}</th>)}</tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={past ? 14 : 18} className="p-6 text-center text-gray-500">No employees.</td></tr> : rows.map((r, i) => (
                  <tr key={r.employeeCode} style={{ background: desigColor(r.designation) }}>
                    <td className={td}>{i + 1}</td><td className={td}>{r.employeeCode}</td><td className={td}>{s(r.name).toUpperCase()}</td>
                    <td className={td}>{shortDesig(r.designation)}</td><td className={td}>{s(r.territory).toUpperCase()}</td><td className={td}>{dmy(r.joinDate)}</td>
                    {!past && Q.map((k) => <td key={`e${k}`} className={`${td} text-center`} style={{ color: "#4338ca" }}>{fmt(r.eligibility[k])}</td>)}
                    {Q.map((k) => <td key={`t${k}`} className={`${td} text-center`} style={{ color: "#4338ca" }}>{r.taken[k] ? fmt(r.taken[k]) : ""}</td>)}
                    {Q.map((k) => <td key={`b${k}`} className={`${td} text-center`} style={neg(r.balance[k]) ?? { color: "#4338ca" }}>{fmt(r.balance[k])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {!rows && !loading && <div className="rounded-xl border border-dashed border-gray-300 p-10 text-center text-gray-500 le-noprint">Choose a person (or All employees){tab === "View" ? ", the months" : ""} and the year, then click View.</div>}
    </div>
  );
}
