"use client";

// Leave Entitlement (HR, Dec 2026) - same idea as sanpharma "Leave Entitlement - Entry" / "Leave Status View",
// in our HR dashboard design.
//  * Pick a person from the TEAM list (Organogram order: top boss first, each team under its manager).
//    The table shows that person + everyone under them (or all employees).
//  * Entry: Leave Balance (read-only) + Leave Eligibility (editable) for CL / PL / SL / LOP; "Fill by rule".
//  * Leave Status View: Eligibility, Leave Taken in From..To month, Balance - Print / Excel.
//    For a past period only Leave Taken + the balance at the end of that period.
// Balance = Eligibility - APPROVED leave of the year. Same numbers the Field / Manager apps show.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiClient, type Employee, type LeaveEntRow, type LeaveQ } from "@/lib/api-client";

const Q: (keyof LeaveQ)[] = ["cl", "pl", "sl", "lop"];
const QL: Record<keyof LeaveQ, string> = { cl: "CL", pl: "PL", sl: "SL", lop: "LOP" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const lc = (v: unknown) => s(v).trim().toLowerCase();
const dmy = (v: unknown) => { const d = s(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : "—"; };
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
const tc = (v: string) => v.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());

// designation level -> chip colours (same family as the Organogram)
function level(d: unknown): { short: string; bg: string; fg: string } {
  const u = s(d).toUpperCase();
  if (/BUSINESS HEAD/.test(u)) return { short: "BH", bg: "#e2e8f0", fg: "#0f172a" };
  if (/DIRECTOR|GENERAL MANAGER|\bGM\b|\bDGM\b|NATIONAL|HEAD/.test(u)) return { short: u.includes("DEPUTY GENERAL") ? "DGM" : tc(s(d)), bg: "#e2e8f0", fg: "#0f172a" };
  if (/ZONAL|ZBM/.test(u)) return { short: "ZBM", bg: "#ede9fe", fg: "#6d28d9" };
  if (/SALES MANAGER|\bSM\b/.test(u)) return { short: "SM", bg: "#ede9fe", fg: "#6d28d9" };
  if (/REGIONAL|RBM/.test(u)) return { short: "RBM", bg: "#dbeafe", fg: "#1d4ed8" };
  if (/AREA BUSINESS|ABM/.test(u)) return { short: "ABM", bg: "#d1fae5", fg: "#047857" };
  if (/SR\.?\s*BUSINESS|SENIOR BUSINESS/.test(u)) return { short: "Sr BE", bg: "#ffedd5", fg: "#c2410c" };
  if (/BUSINESS EXECUTIVE|\bBE\b/.test(u)) return { short: "BE", bg: "#ffedd5", fg: "#c2410c" };
  return { short: tc(s(d)) || "—", bg: "#f1f5f9", fg: "#475569" };
}
const Chip = ({ d }: { d: unknown }) => { const l = level(d); return <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap" style={{ background: l.bg, color: l.fg }}>{l.short}</span>; };

type TreeItem = { e: Employee; depth: number; team: number };
// Organogram order: top people (no active manager) by team size, then each manager's team under them.
function buildTree(emps: Employee[]): TreeItem[] {
  const byCode = new Map(emps.map((e) => [s(e.employeeCode).toUpperCase(), e]));
  const kids = new Map<string, Employee[]>();
  for (const e of emps) {
    const m = s(e.reportingManager).toUpperCase();
    if (m && byCode.has(m) && m !== s(e.employeeCode).toUpperCase()) kids.set(m, [...(kids.get(m) || []), e]);
  }
  const size = new Map<string, number>();
  const count = (c: string, seen: Set<string>): number => {
    if (size.has(c)) return size.get(c)!;
    let n = 0; for (const k of kids.get(c) || []) { const kc = s(k.employeeCode).toUpperCase(); if (seen.has(kc)) continue; seen.add(kc); n += 1 + count(kc, seen); }
    size.set(c, n); return n;
  };
  emps.forEach((e) => count(s(e.employeeCode).toUpperCase(), new Set([s(e.employeeCode).toUpperCase()])));
  const out: TreeItem[] = []; const done = new Set<string>();
  const walk = (e: Employee, depth: number) => {
    const c = s(e.employeeCode).toUpperCase(); if (done.has(c)) return; done.add(c);
    out.push({ e, depth, team: size.get(c) || 0 });
    (kids.get(c) || []).slice().sort((a, b) => (size.get(s(b.employeeCode).toUpperCase()) || 0) - (size.get(s(a.employeeCode).toUpperCase()) || 0) || s(a.name).localeCompare(s(b.name))).forEach((k) => walk(k, depth + 1));
  };
  const roots = emps.filter((e) => { const m = s(e.reportingManager).toUpperCase(); return !m || !byCode.has(m); });
  roots.sort((a, b) => (size.get(s(b.employeeCode).toUpperCase()) || 0) - (size.get(s(a.employeeCode).toUpperCase()) || 0) || s(a.name).localeCompare(s(b.name))).forEach((r) => walk(r, 0));
  emps.forEach((e) => walk(e, 0)); // anyone left (loops) at the end
  return out;
}

function TeamPicker({ tree, value, onChange }: { tree: TreeItem[]; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [onlyManagers, setOnlyManagers] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: PointerEvent) => { if (ref.current && !ref.current.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const list = tree.filter((t) => (!onlyManagers || t.team > 0) && (!q || lc(`${t.e.name} ${t.e.employeeCode} ${t.e.territory} ${t.e.designation}`).includes(lc(q))));
  const cur = tree.find((t) => s(t.e.employeeCode) === value);
  return (
    <div ref={ref} className="relative w-full">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full h-11 px-3 rounded-lg bg-surface-container-low text-on-surface text-sm text-left flex items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-primary-container">
        {cur ? (
          <span className="flex items-center gap-2 min-w-0">
            <Chip d={cur.e.designation} /><span className="truncate font-semibold">{cur.e.name}</span>
            <span className="text-on-surface-variant truncate">{cur.e.territory} · {cur.e.employeeCode}</span>
            {cur.team ? <span className="shrink-0 text-[11px] px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed-variant font-semibold">+{cur.team} in team</span> : null}
          </span>
        ) : <span className="font-semibold">All employees</span>}
        <span className="material-symbols-outlined text-[20px] text-on-surface-variant">expand_more</span>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg" style={{ boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
          <div className="p-2 border-b border-gray-100 flex items-center gap-2">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, code, HQ…" className="w-full h-9 pl-9 pr-3 rounded-md bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container" />
            </div>
            <label className="flex items-center gap-1.5 text-xs text-on-surface-variant whitespace-nowrap"><input type="checkbox" checked={onlyManagers} onChange={(e) => setOnlyManagers(e.target.checked)} />Only managers</label>
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: 360, padding: "4px 0" }}>
            <button type="button" onClick={() => { onChange(""); setOpen(false); setQ(""); }} className="block w-full text-left px-4 py-2 text-[13px] font-semibold hover:bg-gray-100" style={!value ? { borderLeft: "3px solid #f97316", background: "rgba(249,115,22,0.1)", color: "#ea580c" } : { borderLeft: "3px solid transparent" }}>All employees</button>
            {list.map((t) => {
              const sel = s(t.e.employeeCode) === value;
              return (
                <button key={s(t.e.employeeCode)} type="button" onClick={() => { onChange(s(t.e.employeeCode)); setOpen(false); setQ(""); }}
                  className={`flex w-full items-center gap-2 text-left py-1.5 pr-3 text-[13px] ${sel ? "" : "hover:bg-gray-100"}`}
                  style={{ paddingLeft: 16 + (q ? 0 : Math.min(t.depth, 8) * 18), borderLeft: sel ? "3px solid #f97316" : "3px solid transparent", background: sel ? "rgba(249,115,22,0.1)" : undefined }}>
                  {!q && t.depth > 0 ? <span className="text-gray-300">└</span> : null}
                  <Chip d={t.e.designation} />
                  <span className={`truncate ${t.team ? "font-semibold" : ""}`} style={sel ? { color: "#ea580c" } : undefined}>{t.e.name}</span>
                  <span className="text-on-surface-variant text-[12px] truncate">{t.e.territory} · {t.e.employeeCode}</span>
                  {t.team ? <span className="ml-auto shrink-0 text-[11px] text-on-surface-variant">{t.team} in team</span> : null}
                </button>
              );
            })}
            {list.length === 0 && <div className="px-4 py-3 text-sm text-gray-400">Nothing found</div>}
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
  const [showRule, setShowRule] = useState(false);
  const [shown, setShown] = useState<{ tab: "Entry" | "View"; year: number; fromM: number; toM: number; root: string } | null>(null);

  useEffect(() => {
    apiClient.employees().then((r) => setEmps(r.data.filter((e) => e.status === "ACTIVE" && !e.codePending))).catch(() => setEmps([]));
  }, []);
  const tree = useMemo(() => buildTree(emps), [emps]);
  const depthOf = useMemo(() => new Map(tree.map((t) => [s(t.e.employeeCode), t.depth])), [tree]);
  const orderOf = useMemo(() => new Map(tree.map((t, i) => [s(t.e.employeeCode), i])), [tree]);

  async function view() {
    setLoading(true); setMsg(null); setEdits({});
    try {
      const r = tab === "Entry" ? (await apiClient.leaveEntitlement(year, root || undefined)).data.rows : (await apiClient.leaveStatus(year, fromM, Math.max(fromM, toM), root || undefined)).data.rows;
      // team order (manager first, then their team) like the picker
      setRows(r.slice().sort((a, b) => (orderOf.get(a.employeeCode) ?? 1e9) - (orderOf.get(b.employeeCode) ?? 1e9) || s(a.name).localeCompare(s(b.name))));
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

  const nowY = new Date().getFullYear(); const nowM = new Date().getMonth() + 1;
  const isPast = (y: number, to: number) => y < nowY || (y === nowY && to < nowM);
  const past = shown?.tab === "View" && isPast(shown.year, shown.toM);
  const periodLabel = shown ? (shown.fromM === shown.toM ? `${MONTHS[shown.fromM - 1]} ${shown.year}` : `${MONTHS[shown.fromM - 1]} – ${MONTHS[shown.toM - 1]} ${shown.year}`) : "";

  async function exportExcel() {
    if (!rows || !shown) return;
    const XLSX = await import("xlsx");
    const base = (r: LeaveEntRow, i: number) => [i + 1, r.employeeCode, r.name, level(r.designation).short, r.territory, dmy(r.joinDate)];
    const hdr = ["S.No", "Employee id", "FieldForce Name", "Designation", "HQ", "Joining Date"];
    let aoa: (string | number)[][]; let groups: string[]; let file: string;
    if (shown.tab === "Entry") {
      groups = ["Leave Balance", "Leave Eligibility"]; file = `Leave_Entitlement_${shown.year}`;
      aoa = rows.map((r, i) => [...base(r, i), ...Q.map((k) => r.balance[k]), ...Q.map((k) => r.eligibility[k])]);
    } else if (past) {
      groups = [`Leave Taken (${periodLabel})`, `Leave Balance (end of ${MONTHS[shown.toM - 1]} ${shown.year})`]; file = `Leave_Status_${periodLabel.replace(/[ –]+/g, "_")}`;
      aoa = rows.map((r, i) => [...base(r, i), ...Q.map((k) => r.taken[k]), ...Q.map((k) => r.balance[k])]);
    } else {
      groups = ["Leave Eligibility", `Leave Taken (${periodLabel})`, "Leave Balance"]; file = `Leave_Status_${periodLabel.replace(/[ –]+/g, "_")}`;
      aoa = rows.map((r, i) => [...base(r, i), ...Q.map((k) => r.eligibility[k]), ...Q.map((k) => r.taken[k]), ...Q.map((k) => r.balance[k])]);
    }
    const title = shown.tab === "Entry" ? `Leave Entitlement ${shown.year}` : `Leave Status View for ${periodLabel}`;
    const sheet = [[title], [...hdr, ...groups.flatMap((g) => [g, "", "", ""])], [...hdr.map(() => ""), ...groups.flatMap(() => ["CL", "PL", "SL", "LOP"])], ...aoa];
    const ws = XLSX.utils.aoa_to_sheet(sheet);
    ws["!merges"] = groups.map((_, gi) => ({ s: { r: 1, c: 6 + gi * 4 }, e: { r: 1, c: 9 + gi * 4 } }));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, shown.tab === "Entry" ? "Leave Entitlement" : "Leave Status");
    XLSX.writeFile(wb, `${file}.xlsx`);
  }

  const years = [thisYear - 1, thisYear, thisYear + 1];
  const sel = "h-11 px-3 rounded-lg bg-surface-container-low text-on-surface text-sm focus:outline-none focus:ring-2 focus:ring-primary-container";
  const thBase = "py-3 px-3 whitespace-nowrap";
  const grpCls = "py-2 px-3 text-center border-l border-surface-container-high";
  const numTd = "py-2.5 px-2 text-center text-sm tabular-nums";
  const balStyle = (n: number) => (n < 0 ? { color: "#b91c1c", fontWeight: 700 } : n > 0 ? { color: "#047857", fontWeight: 600 } : { color: "#94a3b8" });
  const rootEmp = shown?.root ? emps.find((x) => s(x.employeeCode) === shown.root) : null;

  const EmpCells = ({ r, i }: { r: LeaveEntRow; i: number }) => {
    const d = shown?.root ? Math.max(0, (depthOf.get(r.employeeCode) ?? 0) - (depthOf.get(shown.root) ?? 0)) : 0;
    return (
      <>
        <td className="py-2.5 pl-space-lg pr-2 text-sm text-on-surface-variant">{i + 1}</td>
        <td className="py-2.5 px-3 whitespace-nowrap"><span className="px-2 py-1 rounded font-label-md text-label-md bg-surface-container text-on-surface-variant font-mono">#{r.employeeCode}</span></td>
        <td className="py-2.5 px-3">
          <div className="flex items-center gap-2" style={{ paddingLeft: Math.min(d, 6) * 14 }}>
            {d > 0 ? <span className="text-gray-300">└</span> : null}
            <div className="flex flex-col min-w-0">
              <span className="font-label-lg text-label-lg text-on-surface truncate">{r.name}{shown?.tab === "Entry" && !r.eligibilitySet ? <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ background: "#fef3c7", color: "#92400e" }}>not set</span> : null}</span>
            </div>
          </div>
        </td>
        <td className="py-2.5 px-3"><Chip d={r.designation} /></td>
        <td className="py-2.5 px-3 text-sm whitespace-nowrap">{r.territory || "—"}</td>
        <td className="py-2.5 px-3 text-sm whitespace-nowrap">{dmy(r.joinDate)}</td>
      </>
    );
  };
  const EmpHeads = () => (
    <>
      <th rowSpan={2} className={`${thBase} pl-space-lg`}>S.No</th>
      <th rowSpan={2} className={thBase}>Employee Code</th>
      <th rowSpan={2} className={thBase}>Name</th>
      <th rowSpan={2} className={thBase}>Designation</th>
      <th rowSpan={2} className={thBase}>HQ</th>
      <th rowSpan={2} className={thBase}>Joining Date</th>
    </>
  );

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <style>{`@media print { aside, header, .le-noprint { display:none !important; } .le-print { box-shadow:none !important; } }`}</style>

      {/* Header */}
      <section className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md le-noprint">
        <div className="flex flex-col">
          <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider mb-1">Leave</span>
          <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">Leave Entitlement</h1>
          <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">Yearly CL / PL / SL / LOP for each employee, leave taken and balance. Pick a manager to see their whole team.</p>
        </div>
        <Link href="/employees/bulk-upload" className="flex items-center gap-2 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-lg text-label-lg transition-colors self-start lg:self-auto">
          <span className="material-symbols-outlined text-[18px]">upload_file</span><span>Excel upload</span>
        </Link>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 le-noprint">
        {(["Entry", "View"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg transition-colors ${tab === k ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant"}`}>
            <span className="material-symbols-outlined text-[18px]">{k === "Entry" ? "edit_note" : "monitoring"}</span>{k === "Entry" ? "Entry" : "Leave Status View"}
          </button>
        ))}
      </div>

      {/* Filters */}
      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col xl:flex-row xl:items-end gap-space-md le-noprint">
        <label className="flex-1 min-w-[280px] flex flex-col gap-1">
          <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Fieldforce / Team</span>
          <TeamPicker tree={tree} value={root} onChange={setRoot} />
        </label>
        {tab === "View" && (
          <>
            <label className="flex flex-col gap-1"><span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">From Month</span>
              <select value={fromM} onChange={(e) => { const v = Number(e.target.value); setFromM(v); if (toM < v) setToM(v); }} className={sel}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></label>
            <label className="flex flex-col gap-1"><span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">To Month</span>
              <select value={toM} onChange={(e) => setToM(Number(e.target.value))} className={sel}>{MONTHS.map((m, i) => <option key={m} value={i + 1} disabled={i + 1 < fromM}>{m}</option>)}</select></label>
          </>
        )}
        <label className="flex flex-col gap-1"><span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Year</span>
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className={sel}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
        <button type="button" onClick={() => void view()} disabled={loading} className="flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg hover:brightness-105 transition-all shadow-sm disabled:opacity-60">
          <span className="material-symbols-outlined text-[20px]">visibility</span>{loading ? "Loading…" : "View"}
        </button>
      </section>

      {msg && <div className="flex justify-between gap-3 px-4 py-2 rounded-lg text-sm le-noprint" style={msg.ok ? { background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" } : { background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}><span>{msg.text}</span><button type="button" className="underline" onClick={() => setMsg(null)}>Close</button></div>}

      {!rows && !loading && (
        <section className="bg-surface-container-lowest rounded-xl shadow-sm p-10 text-center text-on-surface-variant le-noprint">
          <span className="material-symbols-outlined text-[40px] text-primary">event_available</span>
          <p className="mt-2">Choose a team (or All employees){tab === "View" ? ", the months" : ""} and the year, then click <strong>View</strong>.</p>
        </section>
      )}

      {rows && shown && (
        <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col le-print">
          {/* table toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-space-sm p-space-md border-b border-surface-container-high">
            <div>
              <div className="font-headline-sm text-headline-sm text-on-surface font-semibold">{shown.tab === "Entry" ? `Leave Entitlement ${shown.year}` : `Leave Status View · ${periodLabel}`}</div>
              <div className="font-body-sm text-body-sm text-on-surface-variant">
                {rootEmp ? <>{rootEmp.name} ({rootEmp.employeeCode}) and team · </> : "All employees · "}{rows.length} employee(s)
                {shown.tab === "Entry" && changed.length ? <span className="ml-2 font-semibold" style={{ color: "#ea580c" }}>{changed.length} changed - not saved</span> : null}
                {past ? <span className="ml-2">· past period: leave taken and the balance at the end of {MONTHS[shown.toM - 1]} {shown.year}</span> : null}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-space-sm le-noprint">
              {shown.tab === "Entry" && <button type="button" onClick={() => setShowRule((v) => !v)} className="flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg"><span className="material-symbols-outlined text-[18px]">auto_fix_high</span>Fill by rule</button>}
              {shown.tab === "View" && <button type="button" onClick={() => window.print()} className="flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg"><span className="material-symbols-outlined text-[18px]">print</span>Print</button>}
              <button type="button" onClick={() => void exportExcel()} className="flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg"><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>
              {shown.tab === "Entry" && changed.length > 0 && <button type="button" onClick={() => setEdits({})} className="h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg">Undo</button>}
              {shown.tab === "Entry" && <button type="button" onClick={() => void save()} disabled={!changed.length || saving} className="flex items-center gap-1.5 h-10 px-space-md rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg shadow-sm disabled:opacity-50"><span className="material-symbols-outlined text-[18px]">save</span>{saving ? "Saving…" : `Save${changed.length ? ` (${changed.length})` : ""}`}</button>}
            </div>
          </div>

          {shown.tab === "Entry" && showRule && (
            <div className="flex flex-wrap items-end gap-space-md px-space-md py-3 bg-surface-container-low/60 border-b border-surface-container-high text-sm le-noprint">
              <div className="w-full md:w-auto text-on-surface-variant">Days per year - people who joined in {shown.year} get a share from their joining month.</div>
              {(["cl", "sl", "pl"] as const).map((k) => (
                <label key={k} className="flex flex-col gap-1 text-xs text-on-surface-variant">{QL[k]} / year
                  <input value={rule[k]} onChange={(e) => setRule({ ...rule, [k]: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="—" className="w-20 h-9 px-2 rounded-md bg-white border border-gray-200 text-on-surface" /></label>
              ))}
              <label className="flex items-center gap-2 text-xs text-on-surface-variant"><input type="checkbox" checked={rule.onlyEmpty} onChange={(e) => setRule({ ...rule, onlyEmpty: e.target.checked })} />Only employees not set yet</label>
              <button type="button" onClick={fillByRule} className="h-9 px-4 rounded-md bg-primary-container text-on-primary font-semibold">Fill</button>
            </div>
          )}

          <div className="overflow-auto w-full" style={{ maxHeight: "70vh" }}>
            <table className="w-full text-left text-on-surface">
              <thead className="bg-surface-container-low text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider sticky top-0 z-10">
                <tr>
                  <EmpHeads />
                  {shown.tab === "Entry" ? (
                    <><th colSpan={4} className={grpCls}>Leave Balance</th><th colSpan={4} className={grpCls} style={{ color: "#ea580c" }}>Leave Eligibility</th></>
                  ) : (
                    <>
                      {!past && <th colSpan={4} className={grpCls}>Leave Eligibility</th>}
                      <th colSpan={4} className={grpCls}>Leave Taken · {periodLabel}</th>
                      <th colSpan={4} className={grpCls}>{past ? `Balance · end of ${MONTHS[shown.toM - 1]} ${shown.year}` : "Leave Balance"}</th>
                    </>
                  )}
                </tr>
                <tr>
                  {(shown.tab === "Entry" ? [0, 1] : past ? [0, 1] : [0, 1, 2]).flatMap((g) => Q.map((k, j) => <th key={`${g}${k}`} className={`py-2 px-2 text-center ${j === 0 ? "border-l border-surface-container-high" : ""}`}>{QL[k]}</th>))}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <tr><td colSpan={18} className="px-6 py-8 text-center text-on-surface-variant">No employees.</td></tr> : rows.map((r, i) => {
                  const dirty = changed.some(([c]) => c === r.employeeCode);
                  return (
                    <tr key={r.employeeCode} className="hover:bg-surface-container-low/50 transition-colors border-b border-surface-container-high last:border-b-0" style={dirty ? { background: "rgba(249,115,22,0.06)" } : undefined}>
                      <EmpCells r={r} i={i} />
                      {shown.tab === "Entry" ? (
                        <>
                          {Q.map((k, j) => <td key={`b${k}`} className={`${numTd} ${j === 0 ? "border-l border-surface-container-high" : ""}`} style={balStyle(r.balance[k])}>{fmt(r.balance[k])}</td>)}
                          {Q.map((k, j) => {
                            const ed = edits[r.employeeCode]?.[k]; const isCh = ed !== undefined && Number(ed) !== r.eligibility[k];
                            return (
                              <td key={`e${k}`} className={`py-1.5 px-1 text-center ${j === 0 ? "border-l border-surface-container-high" : ""}`}>
                                <input value={valueOf(r, k)} onChange={(e) => setCell(r.employeeCode, k, e.target.value)} inputMode="decimal"
                                  className="w-14 h-9 px-1.5 rounded-md bg-surface-container-low text-sm text-center tabular-nums focus:outline-none focus:ring-2 focus:ring-primary-container"
                                  style={isCh ? { background: "#ffedd5", boxShadow: "0 0 0 1.5px #f97316 inset", fontWeight: 700 } : undefined} />
                              </td>
                            );
                          })}
                        </>
                      ) : (
                        <>
                          {!past && Q.map((k, j) => <td key={`e${k}`} className={`${numTd} ${j === 0 ? "border-l border-surface-container-high" : ""}`}>{fmt(r.eligibility[k])}</td>)}
                          {Q.map((k, j) => <td key={`t${k}`} className={`${numTd} ${j === 0 ? "border-l border-surface-container-high" : ""}`} style={r.taken[k] ? { color: "#c2410c", fontWeight: 600 } : { color: "#cbd5e1" }}>{r.taken[k] ? fmt(r.taken[k]) : "–"}</td>)}
                          {Q.map((k, j) => <td key={`b${k}`} className={`${numTd} ${j === 0 ? "border-l border-surface-container-high" : ""}`} style={balStyle(r.balance[k])}>{fmt(r.balance[k])}</td>)}
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="px-space-md py-2 text-[12px] text-on-surface-variant border-t border-surface-container-high le-noprint">
            {shown.tab === "Entry" ? "Balance = eligibility minus approved leave this year (green = left, red = over). Changes are saved only when you click Save." : "Leave Taken = approved leave in the chosen months. Balance updates automatically when a manager approves leave."}
          </div>
        </section>
      )}
    </div>
  );
}
