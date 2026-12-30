"use client";

// Employee Directory. Field-force employee work moved here from the Admin
// app: HR adds, edits, resigns and resets logins; the Admin app now only
// views employees. The backend accepts these changes only from the HR app
// (see the "X-Zivira-App: hr" header in lib/api-client.ts).

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiClient, type Employee } from "@/lib/api-client";

const DESIGNATION_TO_ROLE: Record<string, string> = {
  "Medical Representative": "MR",
  "Area Sales Manager": "ABM",
  "Regional Sales Manager": "RBM",
  "Zonal Sales Manager": "ZBM",
  "Product Manager": "OTHER",
  "Finance Executive": "OTHER",
  "HR Executive": "OTHER"
};
const ROLE_TO_DESIGNATION: Record<string, string> = { MR: "Medical Representative", SR_MR: "Medical Representative", ABM: "Area Sales Manager", RBM: "Regional Sales Manager", ZBM: "Zonal Sales Manager" };
const MANAGER_ROLES = new Set(["ABM", "RBM", "ZBM", "NBH", "BH"]);
// Same rule as the backend Employee Master upload (roleFromDesignation).
function roleFromDesignation(d: string): string {
  const u = d.toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
  if (/^(NBH|NBM)$/.test(u) || u.includes("NATIONAL")) return "NBH";
  if (/\bZBM\b/.test(u) || u.includes("ZONAL")) return "ZBM";
  if (/\bRBM\b/.test(u) || u.includes("REGIONAL")) return "RBM";
  if (/\bABM\b/.test(u) || u.includes("AREA")) return "ABM";
  if (/^BH$/.test(u) || u.includes("BUSINESS HEAD")) return "BH";
  if (/\b(SR|SENIOR)\b.*\b(BE|MR)\b|\bSR BE\b/.test(u)) return "SR_MR";
  if (/^(BE|MR)$/.test(u) || u.includes("BUSINESS EXECUTIVE") || u.includes("MEDICAL REP")) return "MR";
  return DESIGNATION_TO_ROLE[d] ?? "OTHER";
}
const DEFAULT_DIVISIONS = ["Astra", "Aura", "Zivira"];
const DEPARTMENTS = ["Sales", "Marketing", "Medical Affairs", "Production", "Quality Assurance (QA)", "Quality Control (QC)", "Research & Development (R&D)"];
type Opt = { value: string; label: string };
const EMPLOYMENT_STATUS: Opt[] = [
  { value: "PROBATION", label: "Probation" },
  { value: "TRAINEE", label: "Trainee" },
  { value: "CONFIRMED", label: "Confirmed" }
];
const labelOf = (list: Opt[], v: string) => list.find((o) => o.value === v)?.label ?? v;
const lc = (v: unknown) => String(v ?? "").trim().toLowerCase();
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const dateOnly = (v: unknown) => (v ? String(v).slice(0, 10) : "");
function showDate(v: unknown) {
  const d = dateOnly(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return "—";
  const [y, m, dd] = d.split("-");
  return `${dd}-${m}-${y}`;
}

// Next employee code = most common code pattern + (highest number + 1), same zero padding.
function nextEmployeeCode(list: Employee[]): string {
  const groups = new Map<string, { count: number; max: number; width: number }>();
  const taken = new Set<string>();
  for (const e of list) {
    const code = s(e.employeeCode).trim().toUpperCase();
    if (!code) continue;
    taken.add(code);
    if (e.codePending || code.startsWith("MGR-PENDING")) continue;
    const m = /^(.*?)(\d+)$/.exec(code);
    if (!m) continue;
    const g = groups.get(m[1]) ?? { count: 0, max: 0, width: 0 };
    g.count += 1;
    g.max = Math.max(g.max, Number(m[2]));
    g.width = Math.max(g.width, m[2].length);
    groups.set(m[1], g);
  }
  let prefix = "E";
  let best = { count: 0, max: 0, width: 3 };
  for (const [p, g] of groups) if (g.count > best.count) { prefix = p; best = g; }
  let n = best.max + 1;
  let code = prefix + String(n).padStart(best.width, "0");
  while (taken.has(code)) { n += 1; code = prefix + String(n).padStart(best.width, "0"); }
  return code;
}

// Dropdown with the same look as the Admin column-filter menu: white rounded
// list, selected row light orange with orange text and an orange left bar.
function Select({ value, options, onChange, placeholder, disabled }: { value: string; options: Opt[]; onChange: (v: string) => void; placeholder?: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const current = options.find((o) => o.value === value);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className="w-full h-10 px-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-left flex items-center justify-between focus:outline-none focus:border-orange-500 disabled:opacity-60"
        style={open ? { borderColor: "#f97316", boxShadow: "0 0 0 2px rgba(249,115,22,0.15)" } : undefined}
      >
        <span className={`truncate ${current ? "text-gray-900 dark:text-gray-100" : "text-gray-400"}`}>{current?.label || placeholder || "Select"}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className="absolute left-0 z-50 mt-1 min-w-full w-max max-w-[420px] overflow-y-auto bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700" style={{ maxHeight: 320, borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)", padding: "6px 0" }}>
          {options.length === 0 ? <div className="px-4 py-2 text-sm text-gray-400">No options</div> : null}
          {options.map((o) => {
            const sel = o.value === value;
            return (
              <button
                key={o.value + o.label}
                type="button"
                onClick={() => { onChange(o.value); setOpen(false); }}
                className={`block w-full text-left ${sel ? "" : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-900 dark:text-gray-100"}`}
                style={{ padding: "8px 16px", fontSize: 13, borderLeft: sel ? "3px solid #f97316" : "3px solid transparent", background: sel ? "rgba(249,115,22,0.1)" : undefined, color: sel ? "#f97316" : undefined, fontWeight: sel ? 600 : 400 }}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const asOpts = (list: string[]): Opt[] => list.map((v) => ({ value: v, label: v }));

type Form = {
  employeeCode: string; name: string; gender: string; dob: string; joinDate: string; phone: string; secondaryPhone: string; email: string;
  designation: string; division: string; reportingManager: string; hq: string; department: string; employmentStatus: string;
  officeStaff: boolean;
};
const BLANK: Form = {
  employeeCode: "", name: "", gender: "Male", dob: "", joinDate: "", phone: "", secondaryPhone: "", email: "",
  designation: "", division: "Zivira", reportingManager: "", hq: "", department: "Sales", employmentStatus: "PROBATION",
  officeStaff: false
};

function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-600 dark:text-gray-300">{label}</label>
      {children}
      {hint}
    </div>
  );
}
const inputCls = "w-full h-10 px-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-orange-500";

function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
      <div className={`bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full ${wide ? "max-w-3xl" : "max-w-md"} max-h-[90vh] flex flex-col`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">{title}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl leading-none" aria-label="Close">×</button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

// Directory columns: every header has a dropdown (sort + tick the values to show), like Excel.
const COLS = ["Employee Code", "Name", "Designation", "Division", "HQ", "Reporting Manager", "Mobile", "Employee Status", "Status"] as const;
type Col = (typeof COLS)[number];
const tc = (v: string) => v.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
const codeNum = (c: unknown) => { const m = s(c).match(/(\d+)/); return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER; };
const showCode = (c: unknown) => s(c).trim().toUpperCase();

function ColMenu({ col, values, selected, sort, x, y, onApply, onSort, onClose }: {
  col: Col; values: string[]; selected: Set<string> | undefined; sort: { col: Col; dir: 1 | -1 }; x: number; y: number;
  onApply: (v: Set<string> | undefined) => void; onSort: (dir: 1 | -1) => void; onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<Set<string>>(() => new Set(selected ?? values));
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest("[data-col-btn]")) onClose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [onClose]);
  const shown = values.filter((v) => !q || lc(v).includes(lc(q)));
  const allShown = shown.every((v) => pick.has(v));
  const item = "block w-full text-left px-4 py-2 text-[13px] hover:bg-gray-100 dark:hover:bg-gray-800";
  // keep the whole menu (with Apply / Clear) inside the screen: open upwards when there is no room below
  const H = Math.min(470, window.innerHeight - 16);
  const top = y + H > window.innerHeight - 8 ? Math.max(8, window.innerHeight - H - 8) : y;
  return (
    <div ref={ref} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 normal-case tracking-normal font-normal text-gray-900 dark:text-gray-100 flex flex-col"
      style={{ position: "fixed", left: Math.max(8, Math.min(x, window.innerWidth - 290)), top, width: 280, maxHeight: H, zIndex: 95, borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.12)", padding: "6px 0" }}>
      {selected && (
        <button type="button" className="mx-3 mb-1 h-8 rounded text-[13px] font-semibold" style={{ background: "#fff7ed", color: "#c2410c", border: "1px solid #fed7aa" }} onClick={() => { onApply(undefined); onClose(); }}>
          ✕ Clear this filter (show all)
        </button>
      )}
      <button type="button" className={item} style={sort.col === col && sort.dir === 1 ? { color: "#f97316", fontWeight: 600 } : undefined} onClick={() => onSort(1)}>↑ Sort {col === "Employee Code" ? "E0001 → last" : "A → Z"}</button>
      <button type="button" className={item} style={sort.col === col && sort.dir === -1 ? { color: "#f97316", fontWeight: 600 } : undefined} onClick={() => onSort(-1)}>↓ Sort {col === "Employee Code" ? "last → E0001" : "Z → A"}</button>
      <div className="border-t border-gray-100 dark:border-gray-800 my-1" />
      <div className="px-3 pb-2"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${col}...`} className="w-full h-9 px-3 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none focus:border-orange-500" /></div>
      <label className="flex items-center gap-2 px-4 py-1.5 text-[13px] font-semibold cursor-pointer">
        <input type="checkbox" checked={allShown} onChange={() => setPick((p) => { const n = new Set(p); for (const v of shown) { if (allShown) n.delete(v); else n.add(v); } return n; })} />
        (Select all{q ? " shown" : ""})
      </label>
      <div className="overflow-y-auto flex-1 min-h-[80px]">
        {shown.map((v) => (
          <label key={v} className="flex items-center gap-2 px-4 py-1.5 text-[13px] cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800">
            <input type="checkbox" checked={pick.has(v)} onChange={() => setPick((p) => { const n = new Set(p); if (n.has(v)) n.delete(v); else n.add(v); return n; })} />
            <span className="truncate">{v || "(blank)"}</span>
          </label>
        ))}
        {shown.length === 0 && <div className="px-4 py-2 text-sm text-gray-400">Nothing found</div>}
      </div>
      <div className="flex justify-between gap-2 px-3 pt-2 border-t border-gray-100 dark:border-gray-800 shrink-0">
        <button type="button" className="text-[13px] text-gray-600 hover:underline" onClick={() => { onApply(undefined); onClose(); }}>Clear filter</button>
        <button type="button" className="text-[13px] font-semibold px-3 py-1 rounded text-white" style={{ background: "#f97316" }}
          onClick={() => { onApply(pick.size === values.length ? undefined : new Set(pick)); onClose(); }}>Apply</button>
      </div>
    </div>
  );
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hqMaster, setHqMaster] = useState<Record<string, unknown>[]>([]);
  const [divisionNames, setDivisionNames] = useState<string[]>(DEFAULT_DIVISIONS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [divisionFilter, setDivisionFilter] = useState("ALL");
  const [colFilter, setColFilter] = useState<Partial<Record<Col, Set<string>>>>({});
  const [sort, setSort] = useState<{ col: Col; dir: 1 | -1 }>({ col: "Employee Code", dir: 1 });
  const [colMenu, setColMenu] = useState<{ col: Col; x: number; y: number } | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState<{ code: string; top: number; right: number } | null>(null);

  const [formMode, setFormMode] = useState<"add" | "edit" | null>(null);
  // Dec 2026 -- "Replace with new joiner": the inactive employee whose position the new person takes.
  const [replacing, setReplacing] = useState<Employee | null>(null);
  const [form, setForm] = useState<Form>({ ...BLANK });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [completeFor, setCompleteFor] = useState<Employee | null>(null);
  const [cf, setCf] = useState({ employeeCode: "", name: "", designation: "", territory: "", phone: "", email: "" });
  const [resignFor, setResignFor] = useState<Employee | null>(null);
  const [resignDate, setResignDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [pwFor, setPwFor] = useState<Employee | null>(null);
  const [pw, setPw] = useState({ old: "password", next: "", confirm: "" });
  const [pwError, setPwError] = useState("");
  const [loginInfo, setLoginInfo] = useState<{ name: string; username: string; password: string; created: boolean; app?: string; appUrl?: string; mailOk?: boolean; mailTo?: string; mailError?: string; onboardingId?: string } | null>(null);

  // codes that have a salary (CTC) loaded - for the "No CTC" chip
  const [ctcCodes, setCtcCodes] = useState<Set<string> | null>(null);
  async function load() {
    setLoading(true); setError("");
    apiClient.employeesWithCtc().then((r) => setCtcCodes(new Set(r.data.codes))).catch(() => setCtcCodes(null));
    try { const res = await apiClient.employees(); setEmployees(res.data); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load employees"); }
    finally { setLoading(false); }
  }
  async function loadMasters() {
    try {
      const res = await apiClient.masterRecords("territoryHqMaster");
      setHqMaster((res.data ?? []).filter((r) => lc(r.status || "ACTIVE") !== "inactive"));
    } catch { setHqMaster([]); }
    try {
      const res = await apiClient.masterRecords("divisionMaster");
      const names = Array.from(new Set((res.data ?? []).filter((r) => lc(r.status || "ACTIVE") !== "inactive").map((r) => s(r.divisionName).trim()).filter(Boolean)));
      if (names.length) setDivisionNames(names);
    } catch { /* keep defaults */ }
  }
  useEffect(() => { void load(); void loadMasters(); }, []);
  // Exit page "Replace" -> /employees?replace=<code>: open the new-joiner form for that inactive employee once the list is loaded.
  const [replaceAsked, setReplaceAsked] = useState(false);
  useEffect(() => {
    if (replaceAsked || !employees.length) return;
    let code = "";
    try { code = new URLSearchParams(window.location.search).get("replace") || ""; } catch { /* non-browser */ }
    setReplaceAsked(true);
    if (!code) return;
    const emp = employees.find((e) => s(e.employeeCode).toUpperCase() === code.toUpperCase());
    try { const u = new URL(window.location.href); u.searchParams.delete("replace"); window.history.replaceState(null, "", u.toString()); } catch { /* ignore */ }
    if (!emp) { setError(`Employee ${code} not found.`); return; }
    if (emp.status === "ACTIVE") { setError(`${emp.name} (${emp.employeeCode}) is still active. Mark them resigned first.`); return; }
    if (emp.replacedByCode) { setError(`${emp.name} (${emp.employeeCode}) was already replaced.`); return; }
    openReplace(emp);
  }, [employees, replaceAsked]); // eslint-disable-line react-hooks/exhaustive-deps

  const byCode = useMemo(() => new Map(employees.map((e) => [s(e.employeeCode), e])), [employees]);
  const hqState = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of hqMaster) if (r.headquartersName && r.state) m.set(lc(r.headquartersName), s(r.state));
    return m;
  }, [hqMaster]);
  const regionOf = (e: Employee) => s(e.state) || hqState.get(lc(e.territory)) || "";
  // Reporting Manager list = active managers (by role) + anyone who already has a team.
  const allManagers = useMemo(() => {
    const leads = new Set(employees.filter((e) => e.status === "ACTIVE").map((e) => s(e.reportingManager).toUpperCase()).filter(Boolean));
    return employees
      .filter((e) => e.status !== "INACTIVE" && !e.codePending && e.employeeCode !== form.employeeCode && (MANAGER_ROLES.has(s(e.role).toUpperCase()) || leads.has(s(e.employeeCode).toUpperCase())))
      .sort((a, b) => s(a.name).localeCompare(s(b.name)));
  }, [employees, form.employeeCode]);
  const managerList = allManagers;
  // Designation and HQ dropdowns = the values in the Employee Master (active employees) + Territory / HQ Master.
  const designationOptions = useMemo(() => {
    const m = new Map<string, string>();
    for (const e of employees) { const d = s(e.designation).trim(); if (d && e.status === "ACTIVE" && !e.codePending && !m.has(lc(d))) m.set(lc(d), d); }
    if (form.designation && !m.has(lc(form.designation))) m.set(lc(form.designation), form.designation);
    return Array.from(m.values()).sort((a, b) => a.localeCompare(b));
  }, [employees, form.designation]);
  const hqOptions = useMemo(() => {
    const m = new Map<string, string>();
    const add = (v: unknown) => { const h = s(v).trim(); if (h && lc(h) !== "pending" && !m.has(lc(h))) m.set(lc(h), h); };
    for (const e of employees) if (e.status === "ACTIVE") add(e.territory);
    for (const r of hqMaster) add(r.headquartersName);
    if (form.hq) add(form.hq);
    return Array.from(m.values()).sort((a, b) => a.localeCompare(b));
  }, [hqMaster, employees, form.hq]);
  // State is no longer asked: it is taken from the HQ (most common state of employees at that HQ, else the HQ Master).
  const stateOfHq = (hq: string) => {
    const count = new Map<string, number>();
    for (const e of employees) if (lc(e.territory) === lc(hq) && s(e.state).trim()) count.set(s(e.state).trim(), (count.get(s(e.state).trim()) || 0) + 1);
    const best = [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    return best || hqState.get(lc(hq)) || "";
  };

  const colValue = (e: Employee, c: Col): string => {
    switch (c) {
      case "Employee Code": return showCode(e.employeeCode);
      case "Name": return s(e.name);
      case "Designation": return s(e.designation) || "N/A";
      case "Division": return tc(s(e.division).trim()) || "N/A";
      case "HQ": return s(e.territory) || "—";
      case "Reporting Manager": { const m = byCode.get(s(e.reportingManager)); return m ? `${m.name} (${showCode(m.employeeCode)})` : s(e.reportingManager) || "—"; }
      case "Mobile": return s(e.phone) || "—";
      case "Employee Status": return e.employmentStatus ? labelOf(EMPLOYMENT_STATUS, s(e.employmentStatus)) : "—";
      case "Status": return e.status === "ACTIVE" ? "Active" : "Inactive";
    }
  };
  // rows after the chips / search, before the column filters (the dropdown lists come from these)
  const baseRows = useMemo(() => {
    const q = lc(search);
    return employees
      .filter((e) => {
        if (statusFilter === "ACTIVE" && e.status !== "ACTIVE") return false;
        if (statusFilter === "INACTIVE" && e.status === "ACTIVE") return false;
        if (["PROBATION", "TRAINEE", "CONFIRMED"].includes(statusFilter) && (e.status !== "ACTIVE" || s(e.employmentStatus) !== statusFilter)) return false;
        if (statusFilter === "OFFICE" && !(e.status === "ACTIVE" && e.officeStaff)) return false;
        if (statusFilter === "NOCTC" && !(e.status === "ACTIVE" && ctcCodes && !ctcCodes.has(s(e.employeeCode).toUpperCase()))) return false;
        if (divisionFilter !== "ALL" && lc(e.division) !== lc(divisionFilter)) return false;
        if (!q) return true;
        return [e.employeeCode, e.name, e.designation, e.territory, e.division, e.phone, e.email, e.department].some((v) => lc(v).includes(q));
      });
  }, [employees, search, statusFilter, divisionFilter, ctcCodes]);
  const rows = useMemo(() => {
    const active = (Object.entries(colFilter) as [Col, Set<string>][]).filter(([, v]) => v);
    const list = baseRows.filter((e) => active.every(([c, set]) => set.has(colValue(e, c))));
    const cmp = (a: Employee, b: Employee) => {
      if (sort.col === "Employee Code") return (codeNum(a.employeeCode) - codeNum(b.employeeCode) || showCode(a.employeeCode).localeCompare(showCode(b.employeeCode))) * sort.dir;
      return colValue(a, sort.col).localeCompare(colValue(b, sort.col), undefined, { numeric: true }) * sort.dir;
    };
    return list.slice().sort(cmp);
  }, [baseRows, colFilter, sort, byCode]); // eslint-disable-line react-hooks/exhaustive-deps
  const colValues = (c: Col) => {
    // values of this column among rows that pass the OTHER column filters
    const others = (Object.entries(colFilter) as [Col, Set<string>][]).filter(([k, v]) => v && k !== c);
    const vals = new Set(baseRows.filter((e) => others.every(([k, set]) => set.has(colValue(e, k)))).map((e) => colValue(e, c)));
    return Array.from(vals).sort((a, b) => (c === "Employee Code" ? codeNum(a) - codeNum(b) : a.localeCompare(b, undefined, { numeric: true })));
  };
  const filteredCols = (Object.entries(colFilter) as [Col, Set<string> | undefined][]).filter(([, v]) => v).length;
  const countBy = (st: string) => employees.filter((e) => e.status === "ACTIVE" && s(e.employmentStatus) === st).length;
  const activeCount = employees.filter((e) => e.status === "ACTIVE").length;
  const thisMonth = new Date().toISOString().slice(0, 7);
  const joinedThisMonth = employees.filter((e) => typeof e.joinDate === "string" && e.joinDate.slice(0, 7) === thisMonth).length;
  // Divisions / states of ACTIVE employees, one entry per name whatever the letter case (ZIVIRA = zivira = Zivira).
  const activeEmps = employees.filter((e) => e.status === "ACTIVE");
  const divisionList = Array.from(new Set(activeEmps.map((e) => tc(s(e.division).trim())).filter(Boolean))).sort();
  const stateList = Array.from(new Set(activeEmps.map((e) => tc(regionOf(e).trim())).filter(Boolean)));
  useEffect(() => {
    if (!rowMenu && !addMenuOpen) return;
    const close = (ev: PointerEvent) => { if (!(ev.target as HTMLElement).closest("[data-hr-menu]")) { setRowMenu(null); setAddMenuOpen(false); } };
    const closeNow = () => setRowMenu(null);
    document.addEventListener("pointerdown", close);
    window.addEventListener("scroll", closeNow, true);
    return () => { document.removeEventListener("pointerdown", close); window.removeEventListener("scroll", closeNow, true); };
  }, [rowMenu, addMenuOpen]);

  function openAdd() {
    setFormError("");
    setReplacing(null);
    setForm({ ...BLANK, division: divisionNames.includes("Zivira") ? "Zivira" : divisionNames[0] ?? "Zivira", employeeCode: nextEmployeeCode(employees) });
    setFormMode("add");
  }
  // Office staff on / off (HR portal "Employee Login" for onboarding details + payslips).
  async function toggleOfficeStaff(emp: Employee) {
    const on = !emp.officeStaff;
    const msg = on
      ? `Give ${emp.name} (${emp.employeeCode}) the HR portal Employee Login?\n\nTheir login moves from the Field / Manager app to the HR portal (onboarding details and payslips). A mail with the link, username and password "password" is sent to their Email ID.`
      : `Remove the HR portal login of ${emp.name} (${emp.employeeCode})?\n\nTheir login goes back to the Field / Manager app.`;
    if (!window.confirm(msg)) return;
    setBusy(true); setError("");
    try {
      const r = await apiClient.setOfficeStaff(s(emp.employeeCode), on, on);
      setLoginInfo({ name: s(emp.name), username: r.data.username, password: r.data.password, created: false, app: r.data.app, appUrl: r.data.appUrl ?? undefined,
        ...(r.data.mail ? { mailOk: r.data.mail.ok, mailTo: r.data.mail.to, mailError: r.data.mail.error } : {}) });
      setNotice(on ? `${emp.name} now uses the HR portal Employee Login.` : `${emp.name} uses the Field / Manager app login again.`);
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to change the login"); }
    finally { setBusy(false); }
  }
  // Office staff: (re)send the HR portal login mail. Password goes back to "password"; they set their own at login.
  async function sendOfficeMail(emp: Employee) {
    if (!window.confirm(`Send the HR portal login mail to ${emp.name} (${s(emp.email) || "no Email ID"})?\n\nTheir password is reset to "password" and they set their own at first login.`)) return;
    setBusy(true); setError("");
    try {
      const r = await apiClient.setOfficeStaff(s(emp.employeeCode), true, true);
      setLoginInfo({ name: s(emp.name), username: r.data.username, password: r.data.password, created: false, app: r.data.app, appUrl: r.data.appUrl ?? undefined,
        ...(r.data.mail ? { mailOk: r.data.mail.ok, mailTo: r.data.mail.to, mailError: r.data.mail.error } : {}) });
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to send"); }
    finally { setBusy(false); }
  }
  // New joiner in an inactive employee's place: position details filled in from the old person.
  function openReplace(e: Employee) {
    setFormError("");
    setReplacing(e);
    setForm({
      ...BLANK, employeeCode: nextEmployeeCode(employees), designation: s(e.designation), division: s(e.division) || "Zivira",
      hq: s(e.territory), reportingManager: s(e.reportingManager), department: s(e.department) || "Sales", employmentStatus: "PROBATION"
    });
    setFormMode("add");
  }
  function openEdit(e: Employee) {
    setReplacing(null);
    setFormError("");
    const designation = s(e.designation) || ROLE_TO_DESIGNATION[s(e.role)] || "";
    setForm({
      employeeCode: s(e.employeeCode), name: s(e.name), gender: s(e.gender) || "Male", dob: dateOnly(e.dob), joinDate: dateOnly(e.joinDate),
      phone: s(e.phone), secondaryPhone: s(e.secondaryPhone), email: s(e.email), designation, division: s(e.division) || "Zivira",
      reportingManager: s(e.reportingManager), hq: s(e.territory), department: s(e.department) || "Sales",
      employmentStatus: s(e.employmentStatus) || "PROBATION", officeStaff: Boolean(e.officeStaff)
    });
    setFormMode("edit");
  }

  async function saveForm(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError("");
    if (formMode === "add") {
      const code = form.employeeCode.trim().toUpperCase();
      if (!code) return setFormError("Enter the Employee Code.");
      if (!/^[A-Z0-9_-]+$/.test(code)) return setFormError("Employee Code can have only letters, numbers, - and _ (no spaces).");
      if (employees.some((e) => s(e.employeeCode).trim().toUpperCase() === code)) return setFormError(`Employee Code ${code} is already used. Please change it.`);
    }
    if (!form.name.trim()) return setFormError("Enter the employee name.");
    if (!form.designation.trim()) return setFormError("Please select the Designation.");
    if (!form.hq.trim()) return setFormError("Please select the HQ.");
    if (form.phone && !/^\d{10}$/.test(form.phone)) return setFormError("Mobile Number must be 10 digits.");
    if (form.secondaryPhone && !/^\d{10}$/.test(form.secondaryPhone)) return setFormError("Secondary Mobile Number must be 10 digits.");
    const body: Record<string, unknown> = {
      name: form.name.trim(), gender: form.gender, dob: form.dob || null, joinDate: form.joinDate || null,
      phone: form.phone.trim() || null, secondaryPhone: form.secondaryPhone.trim() || null, email: form.email.trim() || null,
      designation: form.designation, division: form.division, territory: form.hq, department: form.department,
      role: roleFromDesignation(form.designation), employmentStatus: form.employmentStatus
    };
    const st = stateOfHq(form.hq);
    if (st) body.state = st;
    if (form.reportingManager) body.reportingManager = form.reportingManager;
    setSaving(true);
    try {
      if (formMode === "add") {
        const created = await apiClient.createEmployee({ ...body, employeeCode: form.employeeCode.trim().toUpperCase(), status: "ACTIVE", ...(form.officeStaff ? { officeStaff: true } : {}), ...(replacing ? { replacesEmployeeCode: replacing.employeeCode } : {}) } as never);
        const rp = created.replacement;
        // Login + onboarding + welcome mail are done by the backend for Field / Manager staff.
        const ob = created.onboarding;
        let loginMsg = "";
        if (ob && !ob.skipped && ob.username) {
          setLoginInfo({ name: form.name.trim(), username: ob.username, password: ob.tempPassword ?? "password", created: true, app: ob.appName, appUrl: ob.appUrl, mailOk: ob.mail?.ok, mailTo: ob.mail?.to, mailError: ob.mail?.error, onboardingId: ob.onboardingId });
        } else {
          // Office staff etc.: only the login (onboarding in the app is not set up for them yet).
          try {
            const lr = await apiClient.resetEmployeeLogin(form.employeeCode.trim().toUpperCase());
            setLoginInfo({ name: form.name.trim(), ...lr.data });
          } catch (e) { loginMsg = ` Login was not created: ${e instanceof Error ? e.message : "error"}. Use "Reset Login".`; }
        }
        const rpMsg = rp ? ` Replaces ${rp.replacedName} (${rp.replacedCode}): ${rp.teamMoved} team member(s), ${rp.chemistsMoved} chemist(s), ${rp.vacanciesMoved} vacant post(s) moved, ${rp.sfcCopied} SFC route(s) copied. Doctors come with the HQ.` : "";
        setNotice(`${form.name.trim()} added with Employee Code ${form.employeeCode.trim().toUpperCase()}.${rpMsg}${loginMsg}`);
        setReplacing(null);
      } else {
        if (!form.reportingManager) body.reportingManager = "";
        await apiClient.updateEmployee(form.employeeCode, body);
        const before = employees.find((x) => s(x.employeeCode) === form.employeeCode);
        if (Boolean(before?.officeStaff) !== form.officeStaff) {
          const r = await apiClient.setOfficeStaff(form.employeeCode, form.officeStaff, false);
          setLoginInfo({ name: form.name.trim(), username: r.data.username, password: r.data.password, created: false, app: r.data.app, appUrl: r.data.appUrl ?? undefined });
        }
        setNotice(`${form.name.trim()} (${form.employeeCode}) updated.`);
      }
      setFormMode(null);
      await load();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Unable to save");
    } finally { setSaving(false); }
  }

  async function confirmComplete() {
    if (!completeFor) return;
    const code = cf.employeeCode.trim();
    if (!code) { setError("Enter the real Employee Code."); return; }
    setBusy(true); setError("");
    try {
      const body: Record<string, unknown> = { employeeCode: code, name: cf.name.trim() || completeFor.name };
      if (cf.designation.trim()) body.designation = cf.designation.trim();
      if (cf.territory.trim()) body.territory = cf.territory.trim();
      if (cf.phone.trim()) body.phone = cf.phone.trim();
      if (cf.email.trim()) body.email = cf.email.trim();
      const res = await apiClient.updateEmployee(s(completeFor.employeeCode), body);
      setNotice(`${completeFor.name} is now ${code.toUpperCase()}; ${Number(res.relinked ?? 0)} report(s) re-linked to the new code.`);
      setCompleteFor(null); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to complete the details"); }
    finally { setBusy(false); }
  }
  async function confirmResign() {
    if (!resignFor || !/^\d{4}-\d{2}-\d{2}$/.test(resignDate)) { setError("Enter the left date."); return; }
    setBusy(true); setError("");
    try { await apiClient.resignEmployee(s(resignFor.employeeCode), resignDate); setNotice(`${resignFor.name} marked resigned. Login is switched off.`); setResignFor(null); setResignDate(""); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to mark resigned"); }
    finally { setBusy(false); }
  }
  async function confirmPassword() {
    if (!pwFor) return;
    setPwError("");
    if (!pw.old) return setPwError("Enter the old password.");
    if (pw.next.length < 6) return setPwError("New password must be at least 6 characters.");
    if (pw.next !== pw.confirm) return setPwError("New password and Confirm password do not match.");
    setBusy(true);
    try {
      await apiClient.changeEmployeePassword(s(pwFor.employeeCode), pw.old, pw.next);
      setNotice(`Password changed for ${pwFor.name}. Username: ${s(pwFor.employeeCode).toLowerCase()}`);
      setPwFor(null);
    } catch (e) { setPwError(e instanceof Error ? e.message : "Unable to change the password"); }
    finally { setBusy(false); }
  }
  async function resetLogin(e: Employee) {
    setBusy(true); setError("");
    try { const r = await apiClient.resetEmployeeLogin(s(e.employeeCode)); setLoginInfo({ name: s(e.name), ...r.data }); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to reset login"); }
    finally { setBusy(false); }
  }

  const managerName = (code: unknown) => { const m = byCode.get(s(code)); return m ? `${m.name} (${m.employeeCode})` : s(code) || "—"; };
  const th = "px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/60 text-left";
  const td = "px-4 py-3 text-sm text-gray-800 dark:text-gray-200 whitespace-nowrap";
  const btn = "px-4 h-10 rounded-md text-sm font-semibold";

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface">
      {/* Page Header & Global Controls Block */}
      <section className="flex flex-col gap-space-lg w-full mb-space-lg">
        {/* Top Bar: Title & High Priority Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md">
          <div className="flex flex-col">
            <div className="flex items-center gap-space-xs mb-1">
              <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">
                Workforce Intelligence
              </span>
              <span className="text-on-surface-variant font-label-md">•</span>
              <span className="inline-flex items-center gap-1 font-label-md text-label-md text-secondary">
                <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                Realtime Directory Sync
              </span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
              Employee Directory
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
              Manage team members, organization hierarchy, access roles, and workforce operational status across all business hubs.
            </p>
          </div>
          {/* Action Group */}
          <div className="flex flex-wrap items-center gap-space-sm">
            <div className="relative inline-flex" data-hr-menu>
              <button
                type="button"
                onClick={() => setAddMenuOpen((o) => !o)}
                className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg hover:brightness-105 transition-all shadow-sm"
              >
                <span className="material-symbols-outlined text-[20px]">person_add</span>
                <span>Add Employee</span>
                <span className="material-symbols-outlined text-[18px] ml-0.5">arrow_drop_down</span>
              </button>
              {addMenuOpen && (
                <div className="absolute right-0 top-full mt-1 z-50 w-72 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700" style={{ borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)", padding: "6px 0" }}>
                  <button type="button" className="block w-full text-left hover:bg-gray-100 dark:hover:bg-gray-800" style={{ padding: "8px 16px", fontSize: 13 }} onClick={() => { setAddMenuOpen(false); openAdd(); }}>
                    <div className="font-semibold text-gray-900 dark:text-gray-100">Add Employee</div>
                    <div className="text-[11px] text-gray-500">One employee - auto code, manager, HQ, login</div>
                  </button>
                  <Link href="/employees/bulk-upload" className="block hover:bg-gray-100 dark:hover:bg-gray-800" style={{ padding: "8px 16px", fontSize: 13 }} onClick={() => setAddMenuOpen(false)}>
                    <div className="font-semibold text-gray-900 dark:text-gray-100">Bulk Upload (Excel)</div>
                    <div className="text-[11px] text-gray-500">Many employees at once - Employees, Leave, Holiday</div>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Quick Stat & Telemetry Ribbon */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
          <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-container"></div>
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">
                  Total Employee
                </span>
                <span className="font-metric-xl text-metric-xl text-on-surface mt-1">
                  {employees.length}
                </span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary-fixed/40 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[22px]">badge</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-space-md pt-space-xs">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Active: <strong className="text-on-surface">{activeCount}</strong> • Inactive: <strong className="text-on-surface">{employees.filter((e) => e.status !== "ACTIVE").length}</strong>
              </span>
              <span className="inline-flex items-center gap-0.5 font-label-md text-label-md text-secondary bg-secondary-container/30 px-2 py-0.5 rounded-full">
                <span className="material-symbols-outlined text-[14px]">arrow_upward</span>
                {employees.filter((e) => typeof e.joinDate === "string" && e.joinDate.slice(0, 7) === new Date().toISOString().slice(0, 7)).length} joined this month
              </span>
            </div>
          </div>
          <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
            <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary-container"></div>
            <div className="flex items-start justify-between">
              <div className="flex flex-col">
                <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">
                  Onboarding Queue
                </span>
                <span className="font-metric-xl text-metric-xl text-on-surface mt-1">{employees.filter((e) => typeof e.joinDate === "string" && e.joinDate.slice(0, 7) === new Date().toISOString().slice(0, 7)).length} Joinees</span>
              </div>
              <div className="w-10 h-10 rounded-lg bg-surface-container-high flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[22px]">rocket_launch</span>
              </div>
            </div>
            <div className="flex items-center justify-between mt-space-md pt-space-xs">
              <span className="font-body-sm text-body-sm text-on-surface-variant">
                Joined this month
              </span>
              <span className="font-label-md text-label-md text-primary bg-primary-fixed px-2 py-0.5 rounded-full">
                Onboarding
              </span>
            </div>
          </div>
        </div>
      </section>

      {notice && (
        <div className="flex justify-between gap-3 px-4 py-2 mb-space-md rounded-lg text-sm" style={{ background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" }}>
          <span>{notice}</span>
          <button type="button" className="underline" onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}
      {error && (
        <div className="flex justify-between gap-3 px-4 py-2 mb-space-md rounded-lg text-sm" style={{ background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>
          <span>{error}</span>
          <button type="button" className="underline" onClick={() => setError("")}>Close</button>
        </div>
      )}

      {/* Filter & Control Surface Toolbar */}
      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm mb-space-md flex flex-col gap-space-md">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-space-md">
          <div className="relative flex-1 min-w-[280px]">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
              search
            </span>
            <input
              className="w-full h-11 pl-11 pr-4 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md placeholder-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary-container"
              placeholder="Search by name, employee code, designation, HQ, mobile..."
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap items-center gap-space-sm">
            <div className="w-56">
              <Select value={divisionFilter} onChange={setDivisionFilter} options={[{ value: "ALL", label: "All Divisions" }, ...asOpts(divisionList)]} />
            </div>
            <button type="button" onClick={() => void load()} className="flex items-center gap-2 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-lg text-label-lg transition-colors">
              <span className="material-symbols-outlined text-[18px]">refresh</span>
              <span>{loading ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-space-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" onClick={() => setStatusFilter("ALL")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "ALL" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Overall ({employees.length})
            </button>
            <button type="button" onClick={() => setStatusFilter("ACTIVE")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "ACTIVE" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Active ({activeCount})
            </button>
            <button type="button" onClick={() => setStatusFilter("PROBATION")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "PROBATION" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Probation ({countBy("PROBATION")})
            </button>
            <button type="button" onClick={() => setStatusFilter("TRAINEE")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "TRAINEE" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Trainee ({countBy("TRAINEE")})
            </button>
            <button type="button" onClick={() => setStatusFilter("CONFIRMED")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "CONFIRMED" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Confirmed ({countBy("CONFIRMED")})
            </button>
            <button type="button" onClick={() => setStatusFilter("OFFICE")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "OFFICE" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Office staff ({employees.filter((e) => e.status === "ACTIVE" && e.officeStaff).length})
            </button>
            {ctcCodes && (
              <button type="button" onClick={() => setStatusFilter("NOCTC")} title="Active employees with no salary (CTC) loaded - payroll skips them"
                className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "NOCTC" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}
                style={statusFilter === "NOCTC" ? undefined : { color: "#b91c1c" }}>
                No CTC ({employees.filter((e) => e.status === "ACTIVE" && !ctcCodes.has(s(e.employeeCode).toUpperCase())).length})
              </button>
            )}
            <button type="button" onClick={() => setStatusFilter("INACTIVE")} className={`px-3.5 py-1.5 rounded-full font-label-md text-label-md whitespace-nowrap transition-colors ${statusFilter === "INACTIVE" ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`}>
              Resigned / Inactive ({employees.length - activeCount})
            </button>
          </div>
          <div className="hidden md:flex items-center gap-space-sm text-on-surface-variant font-label-md text-label-md whitespace-nowrap">
          </div>
        </div>
        {filteredCols > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-surface-container">
            <span className="text-[12px] font-semibold text-on-surface-variant">Column filters:</span>
            {(Object.entries(colFilter) as [Col, Set<string> | undefined][]).filter(([, v]) => v).map(([c, v]) => (
              <span key={c} className="inline-flex items-center gap-1 pl-3 pr-1 py-1 rounded-full text-[12px] font-semibold" style={{ background: "#fff7ed", color: "#c2410c", border: "1px solid #fed7aa" }}>
                {c}: {v!.size === 1 ? Array.from(v!)[0] || "(blank)" : `${v!.size} selected`}
                <button type="button" title="Remove this filter" onClick={() => setColFilter((f) => ({ ...f, [c]: undefined }))} className="w-5 h-5 rounded-full hover:bg-orange-200 leading-none">×</button>
              </span>
            ))}
            <button type="button" onClick={() => { setColFilter({}); setSort({ col: "Employee Code", dir: 1 }); }} className="text-[12px] font-semibold px-3 py-1 rounded-full text-white" style={{ background: "#f97316" }}>Show all (clear filters)</button>
          </div>
        )}
      </section>
      {/* Directory table */}
      <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-on-surface">
            <thead className="bg-surface-container-low/70 text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider sticky top-0 z-10 backdrop-blur-md">
              <tr>
                {COLS.map((h, i) => {
                  const on = !!colFilter[h] || sort.col === h;
                  return (
                    <th key={h} className={`py-3.5 whitespace-nowrap ${i === 0 ? "pl-space-lg pr-space-md" : "px-space-md"}`} scope="col">
                      <button type="button" data-col-btn className="inline-flex items-center gap-1 uppercase hover:text-orange-600" style={on ? { color: "#f97316" } : undefined}
                        onClick={(ev) => { const r = (ev.currentTarget as HTMLElement).getBoundingClientRect(); setColMenu((m) => (m?.col === h ? null : { col: h, x: r.left, y: r.bottom + 6 })); }}>
                        {h}
                        {colFilter[h] ? <span className="material-symbols-outlined text-[15px]">filter_alt</span> : null}
                        {sort.col === h ? <span className="text-[11px]">{sort.dir === 1 ? "↑" : "↓"}</span> : null}
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
                      </button>
                    </th>
                  );
                })}
                <th className="py-3.5 pr-space-lg pl-space-md text-right whitespace-nowrap" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y-0 text-body-md font-body-md">
              {loading && employees.length === 0 ? (
                <tr><td colSpan={10} className="px-6 py-8 text-center text-on-surface-variant">Loading employees...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={10} className="px-6 py-8 text-center text-on-surface-variant">No employees found.{filteredCols > 0 && <button type="button" onClick={() => setColFilter({})} className="ml-2 underline" style={{ color: "#f97316" }}>Clear column filters</button>}</td></tr>
              ) : (
                rows.map((emp) => (
                  <tr key={emp.id || s(emp.employeeCode)} className="hover:bg-surface-container-low/50 transition-colors group border-b border-surface-container-high last:border-b-0">
                    <td className="py-3.5 pl-space-lg pr-space-md whitespace-nowrap">
                      <span className="px-2 py-1 rounded font-label-md text-label-md bg-surface-container text-on-surface-variant font-mono">{showCode(emp.employeeCode)}</span>
                      {emp.codePending ? <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full" style={{ background: "#fef3c7", color: "#92400e" }}>Code pending</span> : null}
                      {ctcCodes && emp.status === "ACTIVE" && !ctcCodes.has(s(emp.employeeCode).toUpperCase()) ? <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full" style={{ background: "#fee2e2", color: "#b91c1c" }} title="No salary (CTC) loaded - upload it in Bulk Upload > CTC / Salary">No CTC</span> : null}
                    </td>
                    <td className="py-3.5 px-space-md">
                      <div className="flex items-center gap-space-md">
                        <div className="relative flex-shrink-0">
                          <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary flex items-center justify-center font-headline-md">
                            {s(emp.name).charAt(0).toUpperCase()}
                          </div>
                          <span className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-surface-container-lowest ${emp.status === "ACTIVE" ? "bg-secondary" : "bg-error"}`}></span>
                        </div>
                        <div className="flex flex-col min-w-0">
                          <Link href={`/employees/${emp.employeeCode}`} className="font-label-lg text-label-lg text-on-surface hover:text-primary transition-colors text-left truncate">{emp.name}</Link>
                          <span className="font-body-sm text-body-sm text-on-surface-variant truncate">{s(emp.email) || "—"}</span>
                          {emp.officeStaff ? <span className="mt-0.5 self-start text-[10px] font-semibold px-1.5 py-0.5 rounded" style={{ background: "#ede9fe", color: "#5b21b6" }} title="Logs in to the HR portal Employee Login">Office staff · HR login</span> : null}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-space-md whitespace-nowrap"><span className="font-label-lg text-label-lg text-on-surface">{emp.designation || "N/A"}</span></td>
                    <td className="py-3.5 px-space-md whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md bg-primary-fixed text-on-primary-fixed-variant">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary"></span>
                        {emp.division || "N/A"}
                      </span>
                    </td>
                    <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{s(emp.territory) || "—"}</td>
                    <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{colValue(emp, "Reporting Manager")}</td>
                    <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{s(emp.phone) || "—"}</td>
                    <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{emp.employmentStatus ? labelOf(EMPLOYMENT_STATUS, s(emp.employmentStatus)) : "—"}</td>
                    <td className="py-3.5 px-space-md whitespace-nowrap">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md ${emp.status === "ACTIVE" ? "bg-secondary-fixed/50 text-secondary" : "bg-error-container/50 text-error"}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${emp.status === "ACTIVE" ? "bg-secondary" : "bg-error"}`}></span>
                        {emp.status === "ACTIVE" ? "Active" : `Inactive${emp.leftDate ? ` · left ${showDate(emp.leftDate)}` : ""}`}
                      </span>
                    </td>
                    <td className="py-3.5 pr-space-lg pl-space-md text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <Link href={`/employees/${emp.employeeCode}`} className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors" title="Quick View">
                          <span className="material-symbols-outlined text-[18px]">visibility</span>
                        </Link>
                        <button
                          type="button"
                          data-hr-menu
                          className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
                          title="More Actions"
                          onClick={(ev) => {
                            const r = (ev.currentTarget as HTMLElement).getBoundingClientRect();
                            const code = s(emp.employeeCode);
                            setRowMenu((cur) => (cur?.code === code ? null : { code, top: Math.min(r.bottom + 4, window.innerHeight - 190), right: window.innerWidth - r.right }));
                          }}
                        >
                          <span className="material-symbols-outlined text-[18px]">more_vert</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {colMenu && (
        <ColMenu key={colMenu.col} col={colMenu.col} values={colValues(colMenu.col)} selected={colFilter[colMenu.col]} sort={sort} x={colMenu.x} y={colMenu.y}
          onApply={(v) => setColFilter((f) => ({ ...f, [colMenu.col]: v }))} onSort={(dir) => { setSort({ col: colMenu.col, dir }); setColMenu(null); }} onClose={() => setColMenu(null)} />
      )}

      {rowMenu && (() => {
        const emp = byCode.get(rowMenu.code);
        if (!emp) return null;
        const item = "block w-full text-left hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-900 dark:text-gray-100";
        const st = { padding: "8px 16px", fontSize: 13 } as const;
        return (
          <div data-hr-menu className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700" style={{ position: "fixed", top: rowMenu.top, right: rowMenu.right, zIndex: 90, minWidth: 190, borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)", padding: "6px 0" }}>
            <Link href={`/employees/${emp.employeeCode}`} className={item} style={st} onClick={() => setRowMenu(null)}>View profile</Link>
            {emp.codePending ? (
              <button type="button" className={item} style={st} onClick={() => { setRowMenu(null); setCompleteFor(emp); setCf({ employeeCode: "", name: s(emp.name), designation: s(emp.designation), territory: emp.territory === "Pending" ? "" : s(emp.territory), phone: s(emp.phone), email: s(emp.email) }); }}>Complete details</button>
            ) : emp.status === "ACTIVE" ? (
              <>
                <button type="button" className={item} style={st} onClick={() => { setRowMenu(null); openEdit(emp); }}>Edit details</button>
                <Link href={`/change-password?code=${encodeURIComponent(s(emp.employeeCode))}`} className={item} style={st} onClick={() => setRowMenu(null)}>Change Password</Link>
                <button type="button" className={item} style={st} disabled={busy} onClick={() => { setRowMenu(null); void resetLogin(emp); }}>Reset Login</button>
                {emp.officeStaff ? <button type="button" className={item} style={st} disabled={busy} onClick={() => { setRowMenu(null); void sendOfficeMail(emp); }}>Send HR portal login mail</button> : null}
                <button type="button" className={item} style={st} disabled={busy} onClick={() => { setRowMenu(null); void toggleOfficeStaff(emp); }}>{emp.officeStaff ? "Remove HR portal login (office staff)" : "Give HR portal login (office staff)"}</button>
                <button type="button" className="block w-full text-left hover:bg-red-50" style={{ ...st, color: "#b91c1c" }} onClick={() => { setRowMenu(null); setResignFor(emp); setResignDate(""); }}>Mark Resigned</button>
              </>
            ) : (
              emp.replacedByCode ? (
                <div style={{ ...st, color: "#6b7280" }}>Replaced by {managerName(emp.replacedByCode)}</div>
              ) : (
                <button type="button" className={item} style={{ ...st, color: "#ea580c", fontWeight: 600 }} onClick={() => { setRowMenu(null); openReplace(emp); }}>Replace with new joiner</button>
              )
            )}
          </div>
        );
      })()}

      {formMode && (
        <Modal title={formMode === "add" ? (replacing ? `New Joiner - replacing ${replacing.name}` : "Add Employee") : `Edit Employee - ${form.employeeCode}`} onClose={() => { setFormMode(null); setReplacing(null); }} wide>
          <form onSubmit={saveForm} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {formMode === "add" && replacing ? (
              <div className="md:col-span-2 rounded-lg px-3 py-2 text-sm" style={{ background: "#fff7ed", border: "1px solid #fdba74", color: "#9a3412" }}>
                Taking the position of <strong>{replacing.name} ({replacing.employeeCode})</strong>, inactive. Designation, Division, HQ and Reporting Manager are filled in from {replacing.name} - change them if needed.
                On save, {replacing.name}&apos;s team, chemists and vacant posts move to the new person and SFC routes are copied. Doctors come with the HQ.
                {" "}{replacing.name}&apos;s own data (DCR, attendance, salary, documents) stays under {replacing.employeeCode}.
              </div>
            ) : null}
            <Field label="Employee Code" hint={formMode === "add" ? <span className="text-[11px] text-gray-400">Next number filled in automatically - you can change it</span> : <span className="text-[11px] text-gray-400">Code cannot be changed after the employee is added</span>}>
              {formMode === "add"
                ? <input required value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value.toUpperCase().replace(/\s/g, "") })} className={inputCls} style={{ fontWeight: 600 }} placeholder="e.g. E0450" />
                : <input readOnly value={form.employeeCode} className={inputCls} style={{ background: "#f3f4f6", fontWeight: 600 }} />}
            </Field>
            <Field label="Employee Name"><input required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rahul Sharma" /></Field>
            <Field label="Gender"><Select value={form.gender} options={asOpts(["Male", "Female", "Other"])} onChange={(v) => setForm({ ...form, gender: v })} /></Field>
            <Field label="Date of Birth"><input type="date" required={formMode === "add"} className={inputCls} value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></Field>
            <Field label="Date of Joining (DOJ)"><input type="date" required={formMode === "add"} className={inputCls} value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} /></Field>
            <Field label="Mobile Number"><input required={formMode === "add"} inputMode="numeric" maxLength={10} className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} placeholder="9876543210" /></Field>
            <Field label="Secondary Mobile Number"><input inputMode="numeric" maxLength={10} className={inputCls} value={form.secondaryPhone} onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value.replace(/\D/g, "") })} placeholder="Optional" /></Field>
            <Field label="Email ID"><input type="email" required={formMode === "add"} className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="rahul@example.com" /></Field>
            <Field label="Designation"><Select value={form.designation} options={asOpts(designationOptions)} placeholder="Select designation" onChange={(v) => setForm({ ...form, designation: v })} /></Field>
            <Field label="Division"><Select value={form.division} options={asOpts(divisionNames.includes(form.division) || !form.division ? divisionNames : [...divisionNames, form.division])} onChange={(v) => setForm({ ...form, division: v })} /></Field>
            <Field
              label="Reporting Manager"
            >
              <Select
                value={form.reportingManager}
                placeholder={managerList.length ? "Select manager" : "No managers found"}
                options={[{ value: "", label: "No reporting manager" }, ...managerList.map((m) => ({ value: s(m.employeeCode), label: `${m.name} (${m.employeeCode})` })), ...(form.reportingManager && !managerList.some((m) => m.employeeCode === form.reportingManager) ? [{ value: form.reportingManager, label: managerName(form.reportingManager) }] : [])]}
                onChange={(v) => setForm({ ...form, reportingManager: v })}
              />
            </Field>
            <Field label="HQ"><Select value={form.hq} options={asOpts(hqOptions)} placeholder={hqOptions.length ? "Select HQ" : "No HQ found"} onChange={(v) => setForm({ ...form, hq: v })} /></Field>
            <Field label="Department"><Select value={form.department} options={asOpts(DEPARTMENTS.includes(form.department) ? DEPARTMENTS : [...DEPARTMENTS, form.department])} onChange={(v) => setForm({ ...form, department: v })} /></Field>
            <Field label="Employee Status"><Select value={form.employmentStatus} options={EMPLOYMENT_STATUS} onChange={(v) => setForm({ ...form, employmentStatus: v })} /></Field>
            <label className="md:col-span-2 flex items-start gap-2 rounded-lg border border-gray-200 dark:border-gray-700 px-3 py-2 text-sm cursor-pointer">
              <input type="checkbox" className="mt-0.5" checked={form.officeStaff} onChange={(e) => setForm({ ...form, officeStaff: e.target.checked })} />
              <span><strong>Office staff</strong> - uses the HR portal <em>Employee Login</em> (onboarding details and payslips only) instead of the Field / Manager app.</span>
            </label>
            {formError ? <div className="md:col-span-2 text-sm" style={{ color: "#b91c1c" }}>{formError}</div> : null}
            <div className="md:col-span-2 flex justify-end gap-2 pt-2">
              <button type="button" className={`${btn} border border-gray-300 dark:border-gray-700`} onClick={() => setFormMode(null)}>Cancel</button>
              <button type="submit" disabled={saving} className={`${btn} text-white disabled:opacity-60`} style={{ background: "#ea580c" }}>{saving ? "Saving..." : formMode === "add" ? "Add Employee" : "Save Changes"}</button>
            </div>
          </form>
        </Modal>
      )}

      {completeFor && (
        <Modal title={`Complete details - ${completeFor.name}`} onClose={() => setCompleteFor(null)}>
          <p className="text-sm text-gray-500 mb-3">This manager was auto-created from a name in the Salesforce upload (placeholder code {completeFor.employeeCode}). Enter the real Employee Code: the team that reports to them is re-linked automatically.</p>
          <div className="flex flex-col gap-3">
            {([["employeeCode", "Real Employee Code *"], ["name", "Name"], ["designation", "Designation"], ["territory", "HQ"], ["phone", "Mobile"], ["email", "Email"]] as const).map(([k, label]) => (
              <Field key={k} label={label}><input className={inputCls} value={cf[k]} onChange={(e) => setCf({ ...cf, [k]: e.target.value })} /></Field>
            ))}
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" className={`${btn} border border-gray-300`} onClick={() => setCompleteFor(null)}>Cancel</button>
            <button type="button" disabled={busy} className={`${btn} text-white disabled:opacity-60`} style={{ background: "#ea580c" }} onClick={() => void confirmComplete()}>{busy ? "Saving..." : "Save"}</button>
          </div>
        </Modal>
      )}

      {resignFor && (
        <Modal title="Mark Resigned" onClose={() => setResignFor(null)}>
          <p className="text-sm text-gray-500 mb-3">{resignFor.name} ({resignFor.employeeCode}) will be deactivated, their login switched off and the left date recorded.</p>
          <Field label="Left Date"><input type="date" className={inputCls} value={resignDate} onChange={(e) => setResignDate(e.target.value)} /></Field>
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" className={`${btn} border border-gray-300`} onClick={() => setResignFor(null)}>Cancel</button>
            <button type="button" disabled={busy} className={`${btn} text-white disabled:opacity-60`} style={{ background: "#dc2626" }} onClick={() => void confirmResign()}>{busy ? "Saving..." : "Mark Resigned"}</button>
          </div>
        </Modal>
      )}

      {pwFor && (
        <Modal title={`Change Password - ${pwFor.name}`} onClose={() => setPwFor(null)}>
          <p className="text-sm text-gray-500 mb-3">Username: <strong>{s(pwFor.employeeCode).toLowerCase()}</strong>. The standard password is "password". If the old password is not known, use Reset Login instead.</p>
          <div className="flex flex-col gap-3">
            <Field label="Old Password"><input type="password" className={inputCls} value={pw.old} onChange={(e) => setPw({ ...pw, old: e.target.value })} /></Field>
            <Field label="New Password"><input type="password" className={inputCls} value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} placeholder="At least 6 characters" /></Field>
            <Field label="Confirm New Password"><input type="password" className={inputCls} value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></Field>
          </div>
          {pwError ? <div className="text-sm mt-3" style={{ color: "#b91c1c" }}>{pwError}</div> : null}
          <div className="flex justify-end gap-2 mt-4">
            <button type="button" className={`${btn} border border-gray-300`} onClick={() => setPwFor(null)}>Cancel</button>
            <button type="button" disabled={busy} className={`${btn} text-white disabled:opacity-60`} style={{ background: "#ea580c" }} onClick={() => void confirmPassword()}>{busy ? "Saving..." : "Save Password"}</button>
          </div>
        </Modal>
      )}

      {loginInfo && (
        <Modal title="Login details" onClose={() => setLoginInfo(null)}>
          <p className="text-sm text-gray-600 mb-3">{loginInfo.created ? "A new login was created" : "The login was reset"} for <strong>{loginInfo.name}</strong>. They use these in the {loginInfo.app ?? "Field / Manager app"}:</p>
          <div className="rounded-lg border border-gray-200 p-3 text-sm space-y-1">
            {loginInfo.appUrl ? <div>Link: <strong className="break-all">{loginInfo.appUrl}</strong></div> : null}
            <div>Username: <strong>{loginInfo.username}</strong></div>
            <div>{loginInfo.app ? "Temporary password" : "Password"}: <strong>{loginInfo.password}</strong></div>
          </div>
          {loginInfo.app ? (
            <>
              <p className="text-xs text-gray-500 mt-2">{loginInfo.onboardingId ? `On first login they set their own password and must fill the onboarding form (${loginInfo.onboardingId}) before using the app.` : "On first login they set their own password."}</p>
              {loginInfo.mailOk === undefined ? null : <div className="mt-3 rounded-lg px-3 py-2 text-sm" style={loginInfo.mailOk ? { background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" } : { background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>
                {loginInfo.mailOk ? <>Welcome mail sent to <strong>{loginInfo.mailTo}</strong>.</> : <>Welcome mail NOT sent: {loginInfo.mailError || "unknown error"}. Please share these details with the employee directly.</>}
              </div>}
            </>
          ) : null}
          <div className="flex justify-end mt-4">
            <button type="button" className={`${btn} text-white`} style={{ background: "#ea580c" }} onClick={() => setLoginInfo(null)}>OK</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
