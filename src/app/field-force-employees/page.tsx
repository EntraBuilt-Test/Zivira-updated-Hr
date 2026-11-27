"use client";

// Field Force Employees -- moved here from the Admin app. HR adds, edits,
// resigns and resets logins for field-force employees; the Admin app now
// only views this list. The backend accepts these changes only from the HR
// app (see the "X-Zivira-App: hr" header in lib/api-client.ts).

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
const BASE_REGIONS = ["Tamil Nadu", "Kerala", "Karnataka", "Andhra Pradesh", "Telangana", "Maharashtra", "Gujarat", "Delhi"];
const DEFAULT_DIVISIONS = ["Astra", "Aura", "Zivira"];
const DEPARTMENTS = ["Sales", "Marketing", "Medical Affairs", "Production", "Quality Assurance (QA)", "Quality Control (QC)", "Research & Development (R&D)"];
type Opt = { value: string; label: string };
const DESIGNATIONS: Opt[] = [
  { value: "Medical Representative", label: "Medical Representative (MR)" },
  { value: "Area Sales Manager", label: "Area Sales Manager (ASM)" },
  { value: "Regional Sales Manager", label: "Regional Sales Manager (RSM)" },
  { value: "Zonal Sales Manager", label: "Zonal Sales Manager (ZSM)" },
  { value: "Product Manager", label: "Product Manager" },
  { value: "Finance Executive", label: "Finance Executive" },
  { value: "HR Executive", label: "HR Executive" }
];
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
  designation: string; division: string; region: string; reportingManager: string; hq: string; department: string; drivingLicense: string; employmentStatus: string;
};
const BLANK: Form = {
  employeeCode: "", name: "", gender: "Male", dob: "", joinDate: "", phone: "", secondaryPhone: "", email: "",
  designation: "Medical Representative", division: "Zivira", region: "Tamil Nadu", reportingManager: "", hq: "", department: "Sales", drivingLicense: "", employmentStatus: "PROBATION"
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

export default function FieldForceEmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hqMaster, setHqMaster] = useState<Record<string, unknown>[]>([]);
  const [divisionNames, setDivisionNames] = useState<string[]>(DEFAULT_DIVISIONS);
  const [showChanges, setShowChanges] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");

  const [formMode, setFormMode] = useState<"add" | "edit" | null>(null);
  const [form, setForm] = useState<Form>({ ...BLANK });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [completeFor, setCompleteFor] = useState<Employee | null>(null);
  const [cf, setCf] = useState({ employeeCode: "", name: "", designation: "", territory: "", phone: "", email: "" });
  const [resignFor, setResignFor] = useState<Employee | null>(null);
  const [resignDate, setResignDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [loginInfo, setLoginInfo] = useState<{ name: string; username: string; password: string; created: boolean } | null>(null);

  async function load() {
    setLoading(true); setError("");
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

  const byCode = useMemo(() => new Map(employees.map((e) => [s(e.employeeCode), e])), [employees]);
  const hqState = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of hqMaster) if (r.headquartersName && r.state) m.set(lc(r.headquartersName), s(r.state));
    return m;
  }, [hqMaster]);
  const regionOf = (e: Employee) => s(e.state) || hqState.get(lc(e.territory)) || "";
  const regionOptions = useMemo(() => {
    const extra = [...hqMaster.map((r) => s(r.state)), ...employees.map((e) => s(e.state))].map((v) => v.trim()).filter((v) => v && !BASE_REGIONS.some((b) => lc(b) === lc(v)));
    return [...BASE_REGIONS, ...Array.from(new Set(extra)).sort()];
  }, [hqMaster, employees]);
  const allManagers = useMemo(() => employees.filter((e) => MANAGER_ROLES.has(s(e.role).toUpperCase()) && e.status !== "INACTIVE" && !e.codePending && e.employeeCode !== form.employeeCode), [employees, form.employeeCode]);
  const regionManagers = useMemo(() => allManagers.filter((e) => lc(regionOf(e)) === lc(form.region)), [allManagers, form.region, hqState]); // eslint-disable-line react-hooks/exhaustive-deps
  const managerList = regionManagers.length ? regionManagers : allManagers;
  const hqOptions = useMemo(() => {
    const inRegion = hqMaster.filter((r) => lc(r.state) === lc(form.region));
    const inDivision = inRegion.filter((r) => !r.division || lc(r.division) === lc(form.division));
    const pick = inDivision.length ? inDivision : inRegion.length ? inRegion : hqMaster;
    let names = pick.map((r) => s(r.headquartersName).trim()).filter(Boolean);
    if (!names.length) names = employees.map((e) => s(e.territory).trim()).filter((v) => v && v !== "Pending");
    if (form.hq && !names.includes(form.hq)) names.push(form.hq);
    return Array.from(new Set(names)).sort();
  }, [hqMaster, employees, form.region, form.division, form.hq]);

  const rows = useMemo(() => {
    const q = lc(search);
    return employees.filter((e) => {
      if (statusFilter !== "ALL" && e.status !== statusFilter) return false;
      if (!q) return true;
      return [e.employeeCode, e.name, e.designation, e.territory, e.division, e.phone, e.email].some((v) => lc(v).includes(q));
    });
  }, [employees, search, statusFilter]);

  function openAdd() {
    setFormError("");
    setForm({ ...BLANK, division: divisionNames.includes("Zivira") ? "Zivira" : divisionNames[0] ?? "Zivira", employeeCode: nextEmployeeCode(employees) });
    setFormMode("add");
  }
  function openEdit(e: Employee) {
    setFormError("");
    const designation = DESIGNATION_TO_ROLE[s(e.designation)] ? s(e.designation) : ROLE_TO_DESIGNATION[s(e.role)] ?? s(e.designation);
    setForm({
      employeeCode: s(e.employeeCode), name: s(e.name), gender: s(e.gender) || "Male", dob: dateOnly(e.dob), joinDate: dateOnly(e.joinDate),
      phone: s(e.phone), secondaryPhone: s(e.secondaryPhone), email: s(e.email), designation, division: s(e.division) || "Zivira",
      region: regionOf(e) || "Tamil Nadu", reportingManager: s(e.reportingManager), hq: s(e.territory), department: s(e.department) || "Sales",
      drivingLicense: s(e.drivingLicense), employmentStatus: s(e.employmentStatus) || "PROBATION"
    });
    setFormMode("edit");
  }

  async function saveForm(ev: React.FormEvent) {
    ev.preventDefault();
    setFormError("");
    if (!form.name.trim()) return setFormError("Enter the employee name.");
    if (!form.hq.trim()) return setFormError("Please select the HQ.");
    if (form.phone && !/^\d{10}$/.test(form.phone)) return setFormError("Mobile Number must be 10 digits.");
    if (form.secondaryPhone && !/^\d{10}$/.test(form.secondaryPhone)) return setFormError("Secondary Mobile Number must be 10 digits.");
    const body: Record<string, unknown> = {
      name: form.name.trim(), gender: form.gender, dob: form.dob || null, joinDate: form.joinDate || null,
      phone: form.phone.trim() || null, secondaryPhone: form.secondaryPhone.trim() || null, email: form.email.trim() || null,
      designation: form.designation, division: form.division, state: form.region, territory: form.hq, department: form.department,
      role: DESIGNATION_TO_ROLE[form.designation] ?? "OTHER", drivingLicense: form.drivingLicense.trim() || undefined, employmentStatus: form.employmentStatus
    };
    if (form.reportingManager) body.reportingManager = form.reportingManager;
    setSaving(true);
    try {
      if (formMode === "add") {
        await apiClient.createEmployee({ ...body, employeeCode: form.employeeCode, status: "ACTIVE" } as never);
        // Create the Field / Manager app login straight away (standard password).
        let loginMsg = "";
        try {
          const lr = await apiClient.resetEmployeeLogin(form.employeeCode);
          setLoginInfo({ name: form.name.trim(), ...lr.data });
        } catch (e) { loginMsg = ` Login was not created: ${e instanceof Error ? e.message : "error"}. Use "Reset Login".`; }
        setNotice(`${form.name.trim()} added with Employee Code ${form.employeeCode.toUpperCase()}.${loginMsg}`);
      } else {
        if (!form.reportingManager) body.reportingManager = "";
        await apiClient.updateEmployee(form.employeeCode, body);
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
    <div className="flex flex-col w-full gap-5 p-6">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: "#ea580c" }}>Moved from Admin</span>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Field Force Employees</h1>
          <p className="text-sm text-gray-500">Add, edit, resign and reset logins for field-force employees. Admin can only view this list now.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={openAdd} className={`${btn} text-white`} style={{ background: "#ea580c" }}>+ Add Employee</button>
          <button type="button" onClick={() => void load()} className={`${btn} border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200`}>{loading ? "Refreshing…" : "Refresh"}</button>
        </div>
      </div>

      {/* What changed from Admin to HR */}
      <div className="rounded-xl border" style={{ borderColor: "#fdba74", background: "#fff7ed" }}>
        <button type="button" onClick={() => setShowChanges((v) => !v)} className="w-full flex items-center justify-between px-5 py-3 text-left">
          <span className="font-semibold" style={{ color: "#9a3412" }}>What changed from Admin to HR</span>
          <span className="text-sm" style={{ color: "#9a3412" }}>{showChanges ? "Hide ▲" : "Show ▼"}</span>
        </button>
        {showChanges && (
          <div className="px-5 pb-4 grid md:grid-cols-3 gap-4 text-sm" style={{ color: "#431407" }}>
            <div>
              <div className="font-semibold mb-1">Moved to HR (this tab)</div>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>Add Employee</li>
                <li>Edit employee details (new here)</li>
                <li>Mark Resigned</li>
                <li>Complete details (code-pending managers)</li>
                <li>Reset Login (new here)</li>
              </ul>
            </div>
            <div>
              <div className="font-semibold mb-1">Admin now</div>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>Field Force list is view only</li>
                <li>Add / Resign / Complete buttons removed</li>
                <li>Backend blocks employee changes from Admin</li>
                <li>Reports, DCR, masters stay in Admin</li>
              </ul>
            </div>
            <div>
              <div className="font-semibold mb-1">New in the Add Employee form</div>
              <ul className="list-disc pl-5 space-y-0.5">
                <li>Employee Code made automatically (next number)</li>
                <li>Secondary Mobile Number</li>
                <li>Order: Email → Designation → Division → Region</li>
                <li>Reporting Manager list = managers of the selected region</li>
                <li>HQ is a dropdown (Territory / HQ Master)</li>
                <li>Patch and Saneforce Code removed</li>
                <li>Status: Probation / Trainee / Confirmed</li>
                <li>Login created automatically (password Zivirachennai)</li>
              </ul>
            </div>
          </div>
        )}
      </div>

      {notice && (
        <div className="flex justify-between gap-3 px-4 py-2 rounded-lg text-sm" style={{ background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" }}>
          <span>{notice}</span>
          <button type="button" className="underline" onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}
      {error && (
        <div className="flex justify-between gap-3 px-4 py-2 rounded-lg text-sm" style={{ background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>
          <span>{error}</span>
          <button type="button" className="underline" onClick={() => setError("")}>Close</button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
        <input className={`${inputCls} sm:max-w-sm`} placeholder="Search code, name, HQ, mobile…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="sm:w-48">
          <Select value={statusFilter} onChange={setStatusFilter} options={[{ value: "ACTIVE", label: "Active employees" }, { value: "INACTIVE", label: "Resigned / Inactive" }, { value: "ALL", label: "All employees" }]} />
        </div>
        <span className="text-sm text-gray-500">{rows.length} employee(s)</span>
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-800 overflow-auto bg-white dark:bg-gray-900" style={{ maxHeight: "65vh" }}>
        <table className="w-full border-collapse">
          <thead className="sticky top-0 z-10">
            <tr>
              {["Employee Code", "Employee Name", "Gender", "DOB", "DOJ", "Mobile", "Secondary Mobile", "Email", "Designation", "Division", "Region", "Reporting Manager", "HQ", "Department", "Driving License", "Employee Status", "Login", "Left Date", "Action"].map((h) => <th key={h} className={th}>{h}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((e) => (
              <tr key={e.id || s(e.employeeCode)} className="hover:bg-gray-50 dark:hover:bg-gray-800/40">
                <td className={td} style={{ fontWeight: 600 }}>{e.employeeCode}{e.codePending ? <span className="ml-2 text-[11px] px-2 py-0.5 rounded-full" style={{ background: "#fef3c7", color: "#92400e" }}>Code pending</span> : null}</td>
                <td className={td}><strong>{e.name}</strong></td>
                <td className={td}>{s(e.gender) || "—"}</td>
                <td className={td}>{showDate(e.dob)}</td>
                <td className={td}>{showDate(e.joinDate)}</td>
                <td className={td}>{s(e.phone) || "—"}</td>
                <td className={td}>{s(e.secondaryPhone) || "—"}</td>
                <td className={td}>{s(e.email) || "—"}</td>
                <td className={td}>{e.designation}</td>
                <td className={td}>{e.division}</td>
                <td className={td}>{regionOf(e) || "—"}</td>
                <td className={td}>{managerName(e.reportingManager)}</td>
                <td className={td}>{s(e.territory) || "—"}</td>
                <td className={td}>{s(e.department) || "—"}</td>
                <td className={td}>{s(e.drivingLicense) || "—"}</td>
                <td className={td}>{e.employmentStatus ? labelOf(EMPLOYMENT_STATUS, s(e.employmentStatus)) : "—"}</td>
                <td className={td}>
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={e.status === "ACTIVE" ? { background: "#10b98115", color: "#059669", border: "1px solid #10b98140" } : { background: "#ef444415", color: "#dc2626", border: "1px solid #ef444440" }}>
                    {e.status === "ACTIVE" ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className={td}>{e.leftDate ? showDate(e.leftDate) : "—"}</td>
                <td className={td}>
                  {e.codePending ? (
                    <button type="button" className="px-3 py-1 rounded text-xs font-semibold text-white" style={{ background: "#ea580c" }} onClick={() => { setCompleteFor(e); setCf({ employeeCode: "", name: s(e.name), designation: s(e.designation), territory: e.territory === "Pending" ? "" : s(e.territory), phone: s(e.phone), email: s(e.email) }); }}>Complete details</button>
                  ) : e.status === "ACTIVE" ? (
                    <div className="flex gap-2">
                      <button type="button" className="px-3 py-1 rounded border border-gray-300 dark:border-gray-700 text-xs font-semibold hover:bg-gray-100 dark:hover:bg-gray-800" onClick={() => openEdit(e)}>Edit</button>
                      <button type="button" disabled={busy} className="px-3 py-1 rounded border border-gray-300 dark:border-gray-700 text-xs font-semibold hover:bg-gray-100 dark:hover:bg-gray-800" onClick={() => void resetLogin(e)}>Reset Login</button>
                      <button type="button" className="px-3 py-1 rounded border text-xs font-semibold" style={{ borderColor: "#fca5a5", color: "#b91c1c" }} onClick={() => { setResignFor(e); setResignDate(""); }}>Mark Resigned</button>
                    </div>
                  ) : "—"}
                </td>
              </tr>
            ))}
            {!loading && rows.length === 0 && (
              <tr><td colSpan={19} className="text-center text-sm text-gray-400 py-10">No employees found</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {formMode && (
        <Modal title={formMode === "add" ? "Add Employee" : `Edit Employee - ${form.employeeCode}`} onClose={() => setFormMode(null)} wide>
          <form onSubmit={saveForm} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Employee Code" hint={formMode === "add" ? <span className="text-[11px] text-gray-400">Generated automatically (next number)</span> : undefined}>
              <input readOnly value={form.employeeCode} className={inputCls} style={{ background: "#f3f4f6", fontWeight: 600 }} />
            </Field>
            <Field label="Employee Name"><input required className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Rahul Sharma" /></Field>
            <Field label="Gender"><Select value={form.gender} options={asOpts(["Male", "Female", "Other"])} onChange={(v) => setForm({ ...form, gender: v })} /></Field>
            <Field label="Date of Birth"><input type="date" required={formMode === "add"} className={inputCls} value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} /></Field>
            <Field label="Date of Joining (DOJ)"><input type="date" required={formMode === "add"} className={inputCls} value={form.joinDate} onChange={(e) => setForm({ ...form, joinDate: e.target.value })} /></Field>
            <Field label="Mobile Number"><input required={formMode === "add"} inputMode="numeric" maxLength={10} className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "") })} placeholder="9876543210" /></Field>
            <Field label="Secondary Mobile Number"><input inputMode="numeric" maxLength={10} className={inputCls} value={form.secondaryPhone} onChange={(e) => setForm({ ...form, secondaryPhone: e.target.value.replace(/\D/g, "") })} placeholder="Optional" /></Field>
            <Field label="Email ID"><input type="email" required={formMode === "add"} className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="rahul@example.com" /></Field>
            <Field label="Designation"><Select value={form.designation} options={DESIGNATIONS} onChange={(v) => setForm({ ...form, designation: v })} /></Field>
            <Field label="Division"><Select value={form.division} options={asOpts(divisionNames.includes(form.division) || !form.division ? divisionNames : [...divisionNames, form.division])} onChange={(v) => setForm({ ...form, division: v, hq: "" })} /></Field>
            <Field label="Region"><Select value={form.region} options={asOpts(regionOptions.includes(form.region) ? regionOptions : [...regionOptions, form.region])} onChange={(v) => setForm({ ...form, region: v, reportingManager: "", hq: "" })} /></Field>
            <Field
              label="Reporting Manager"
              hint={!regionManagers.length && allManagers.length ? <span className="text-[11px]" style={{ color: "#b45309" }}>No manager found in {form.region} - showing all managers</span> : undefined}
            >
              <Select
                value={form.reportingManager}
                placeholder={managerList.length ? "Select manager" : "No managers found"}
                options={[{ value: "", label: "No reporting manager" }, ...managerList.map((m) => ({ value: s(m.employeeCode), label: `${m.name} (${m.employeeCode})` })), ...(form.reportingManager && !managerList.some((m) => m.employeeCode === form.reportingManager) ? [{ value: form.reportingManager, label: managerName(form.reportingManager) }] : [])]}
                onChange={(v) => setForm({ ...form, reportingManager: v })}
              />
            </Field>
            <Field label="HQ"><Select value={form.hq} options={asOpts(hqOptions)} placeholder={hqOptions.length ? "Select HQ" : "No HQ in Territory / HQ Master"} onChange={(v) => setForm({ ...form, hq: v })} /></Field>
            <Field label="Department"><Select value={form.department} options={asOpts(DEPARTMENTS.includes(form.department) ? DEPARTMENTS : [...DEPARTMENTS, form.department])} onChange={(v) => setForm({ ...form, department: v })} /></Field>
            <Field label="Driving License"><input className={inputCls} value={form.drivingLicense} onChange={(e) => setForm({ ...form, drivingLicense: e.target.value })} placeholder="e.g. DL-MH-20-1234567" /></Field>
            <Field label="Employee Status"><Select value={form.employmentStatus} options={EMPLOYMENT_STATUS} onChange={(v) => setForm({ ...form, employmentStatus: v })} /></Field>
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

      {loginInfo && (
        <Modal title="Login details" onClose={() => setLoginInfo(null)}>
          <p className="text-sm text-gray-600 mb-3">{loginInfo.created ? "A new login was created" : "The login was reset"} for <strong>{loginInfo.name}</strong>. They use these in the Field / Manager app:</p>
          <div className="rounded-lg border border-gray-200 p-3 text-sm space-y-1">
            <div>Username: <strong>{loginInfo.username}</strong></div>
            <div>Password: <strong>{loginInfo.password}</strong></div>
          </div>
          <div className="flex justify-end mt-4">
            <button type="button" className={`${btn} text-white`} style={{ background: "#ea580c" }} onClick={() => setLoginInfo(null)}>OK</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
