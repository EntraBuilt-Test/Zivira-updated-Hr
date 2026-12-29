"use client";

// Organogram (HR, Dec 2026) - who reports to whom, like greytHR's org chart.
//  * Chart: tree from the top (people with no manager who lead a team), cards
//    with name / designation / code / team size, expand-collapse, top-down or
//    left-right, zoom / fit, search, division filter, VACANT posts as dashed cards.
//  * Unassigned panel: active employees with no manager and no team.
//  * HR edits: Assign Manager (also drag a person onto a card), Mass Transfer,
//    add / remove VACANT posts. Bulk changes: Bulk Upload > Reporting Managers.
//  * People (and vacant posts) can sit UNDER a vacant post. They really report to the post's manager
//    (the next manager up) until HR clicks Fill on the post; then they report to the new person.
//  * Headcount tab: Region x Division x BE / ABM / RBM - Present (live), Vacant, Allocated.
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiClient, type Employee, type OrgVacancy } from "@/lib/api-client";
import { Dropdown } from "@/components/Dropdown";

const ORANGE = "#ea580c";
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const lc = (v: unknown) => s(v).trim().toLowerCase();
const tc = (v: string) => v.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
const DIV_COLOR: Record<string, string> = { astra: "#2563eb", aura: "#9333ea", zivira: "#ea580c" };
const divColor = (d: unknown) => DIV_COLOR[lc(d)] || "#64748b";
// card colour by designation (level)
const LEVELS: { key: string; label: string; color: string; test: (u: string) => boolean }[] = [
  { key: "top", label: "Top Management", color: "#0f172a", test: (u) => /HEAD|DIRECTOR|CEO|PRESIDENT|GENERAL MANAGER|\bGM\b|\bDGM\b|\bAGM\b|VICE/.test(u) },
  { key: "sm", label: "Sales / Zonal Manager", color: "#7c3aed", test: (u) => /ZONAL|ZBM|SALES MANAGER|\bSM\b|NATIONAL/.test(u) },
  { key: "rbm", label: "RBM", color: "#2563eb", test: (u) => /REGIONAL|RBM/.test(u) },
  { key: "abm", label: "ABM", color: "#059669", test: (u) => /AREA BUSINESS|ABM/.test(u) },
  { key: "be", label: "BE", color: "#ea580c", test: (u) => /BUSINESS EXECUTIVE|\bBE\b|MEDICAL REP|\bMR\b|TRAINEE/.test(u) },
  { key: "other", label: "Office / Other", color: "#64748b", test: () => true }
];
const levelOf = (d: unknown) => { const u = s(d).toUpperCase(); return LEVELS.find((l) => l.test(u)) || LEVELS[LEVELS.length - 1]; };
const desigColor = (d: unknown) => levelOf(d).color;

// state -> region used in HR's headcount sheet
const REGION_OF: Record<string, string> = {
  "tamil nadu": "TN", puducherry: "TN", pondicherry: "TN", "andhra pradesh": "APTS", telangana: "APTS", karnataka: "KA", kerala: "KL",
  maharashtra: "WEST", maharastra: "WEST", gujarat: "WEST", "madhya pradesh": "WEST", chhattisgarh: "WEST", goa: "WEST",
  delhi: "NORTH", punjab: "NORTH", haryana: "NORTH", "uttar pradesh": "NORTH", rajasthan: "NORTH", "jammu and kashmir": "NORTH", "jammu & kashmir": "NORTH", uttarakhand: "NORTH", "himachal pradesh": "NORTH", chandigarh: "NORTH",
  "west bengal": "EAST", assam: "EAST", odisha: "EAST", orissa: "EAST", jharkhand: "EAST", bihar: "EAST", tripura: "EAST", meghalaya: "EAST", manipur: "EAST", nagaland: "EAST", mizoram: "EAST", "arunachal pradesh": "EAST", sikkim: "EAST"
};
const REGIONS = ["TN", "APTS", "KA", "KL", "WEST", "NORTH", "EAST"];
const regionOfState = (st: unknown) => REGION_OF[lc(st)] || "";
const bucketOfRole = (role: unknown, desig: unknown) => {
  const r = s(role).toUpperCase(); const d = s(desig).toUpperCase();
  if (r === "MR" || r === "SR_MR" || d === "BE" || d.includes("BUSINESS EXECUTIVE")) return "BE";
  if (r === "ABM" || d === "ABM" || d.includes("AREA BUSINESS")) return "ABM";
  if (r === "RBM" || d === "RBM" || d.includes("REGIONAL BUSINESS")) return "RBM";
  return "";
};
const shortDesig = (d: string) => {
  const u = d.toUpperCase();
  if (u.includes("AREA BUSINESS")) return "ABM";
  if (u.includes("REGIONAL BUSINESS")) return "RBM";
  if (u.includes("ZONAL BUSINESS")) return "ZBM";
  if (u === "BUSINESS EXECUTIVE") return "BE";
  return d;
};

type Node = { code: string; e: Employee; children: Node[]; vacancies: VNode[]; size: number };
// a VACANT post with the people / vacant posts under it; people = everyone below it
type VNode = { key: string; v: OrgVacancy; members: Node[]; subs: VNode[]; people: number };
const vkey = (id: string) => `v:${id}`;

// ---------- small searchable picker ----------
function Picker({ options, value, onChange, placeholder }: { options: { value: string; label: string }[]; value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: PointerEvent) => { if (ref.current && !ref.current.contains(ev.target as globalThis.Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const list = useMemo(() => options.filter((o) => !q || lc(o.label).includes(lc(q))).slice(0, 200), [options, q]);
  const cur = options.find((o) => o.value === value);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full h-10 px-3 rounded-md border border-gray-300 bg-white text-sm text-left flex items-center justify-between">
        <span className={`truncate ${cur ? "text-gray-900" : "text-gray-400"}`}>{cur?.label || placeholder || "Select"}</span>
        <span className="text-gray-400">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-[120] mt-1 bg-white border border-gray-200" style={{ borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
          <div className="p-2 border-b border-gray-100"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or code..." className="w-full h-9 px-3 rounded border border-gray-200 text-sm focus:outline-none focus:border-orange-500" /></div>
          <div className="overflow-y-auto" style={{ maxHeight: 280, padding: "6px 0" }}>
            {list.length === 0 && <div className="px-4 py-2 text-sm text-gray-400">Nothing found</div>}
            {list.map((o) => {
              const sel = o.value === value;
              return (
                <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); setQ(""); }} className={`block w-full text-left ${sel ? "" : "hover:bg-gray-100 text-gray-900"}`}
                  style={{ padding: "8px 16px", fontSize: 13, borderLeft: sel ? "3px solid #f97316" : "3px solid transparent", background: sel ? "rgba(249,115,22,0.1)" : undefined, color: sel ? "#f97316" : undefined, fontWeight: sel ? 600 : 400 }}>
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[110] bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
          <h2 className="font-bold text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 hover:text-gray-700 text-xl" aria-label="Close">×</button>
        </div>
        <div className="px-5 py-4 flex flex-col gap-3">{children}</div>
      </div>
    </div>
  );
}

const CHART_CSS = `
.oc ul { display:flex; justify-content:center; padding-top:22px; position:relative; margin:0; padding-left:0; }
.oc li { list-style:none; position:relative; padding:22px 5px 0; display:flex; flex-direction:column; align-items:center; }
.oc li::before, .oc li::after { content:''; position:absolute; top:0; right:50%; border-top:1.5px solid #cbd5e1; width:50%; height:22px; }
.oc li::after { right:auto; left:50%; border-left:1.5px solid #cbd5e1; }
.oc li:only-child::before, .oc li:only-child::after { display:none; }
.oc li:only-child { padding-top:0; }
.oc li:first-child::before, .oc li:last-child::after { border:0 none; }
.oc li:last-child::before { border-right:1.5px solid #cbd5e1; border-radius:0 6px 0 0; }
.oc li:first-child::after { border-radius:6px 0 0 0; }
.oc ul ul::before { content:''; position:absolute; top:0; left:50%; border-left:1.5px solid #cbd5e1; width:0; height:22px; }
.oc > ul { padding-top:0; }
.oc > ul > li { padding-top:0; }
.oc > ul > li::before, .oc > ul > li::after { display:none; }
.och ul { display:flex; flex-direction:column; padding:0 0 0 26px; margin:0; position:relative; }
.och li { list-style:none; display:flex; flex-direction:row; align-items:center; position:relative; padding:5px 0; }
.och li::before { content:''; position:absolute; left:-13px; top:0; bottom:0; border-left:1.5px solid #cbd5e1; }
.och li::after { content:''; position:absolute; left:-13px; top:50%; width:13px; border-top:1.5px solid #cbd5e1; }
.och li:first-child::before { top:50%; }
.och li:last-child::before { bottom:50%; }
.och li:only-child::before { display:none; }
.och li > ul::before { content:''; position:absolute; left:0; top:50%; width:13px; border-top:1.5px solid #cbd5e1; }
.och > ul { padding-left:0; }
.och > ul::before { display:none; }
.och > ul > li::before, .och > ul > li::after { display:none; }
.oc-hit { box-shadow: 0 0 0 3px #f97316, 0 6px 18px rgba(234,88,12,.35) !important; }
@media print { aside, header, .oc-noprint { display:none !important; } .oc-scroll { overflow:visible !important; height:auto !important; } }
`;

export default function OrganogramPage() {
  const [tab, setTab] = useState<"chart" | "headcount">("chart");
  const [emps, setEmps] = useState<Employee[]>([]);
  const [vacs, setVacs] = useState<OrgVacancy[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [horizontal, setHorizontal] = useState(false);
  const [zoom, setZoom] = useState(0.9);
  const [division, setDivision] = useState("ALL");
  const [search, setSearch] = useState("");
  const [hit, setHit] = useState("");
  const [showPanel, setShowPanel] = useState(true);
  const [panelQ, setPanelQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [assign, setAssign] = useState<{ emp: string; mgr: string } | null>(null);
  const [transfer, setTransfer] = useState<{ from: string; to: string } | null>(null);
  const [vacForm, setVacForm] = useState<{ id?: string; designation: string; division: string; hq: string; managerCode: string; parentVacancyId: string } | null>(null);
  const [membersForm, setMembersForm] = useState<{ v: OrgVacancy; codes: Set<string>; q: string } | null>(null);
  const [fillForm, setFillForm] = useState<{ v: OrgVacancy; code: string } | null>(null);
  const [menu, setMenu] = useState<{ code: string; x: number; y: number } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const r = await apiClient.orgChart(); setEmps(r.data.employees); setVacs(r.data.vacancies); }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load the organogram"); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!menu) return;
    const close = (ev: PointerEvent) => { if (!(ev.target as HTMLElement).closest("[data-oc-menu]")) setMenu(null); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menu]);

  const byCode = useMemo(() => new Map(emps.map((e) => [s(e.employeeCode).toUpperCase(), e])), [emps]);
  const vacById = useMemo(() => new Map(vacs.map((v) => [v.id, v])), [vacs]);
  // the vacant post a person sits under (only while they still report to that post's manager)
  const postOf = useCallback((e: Employee): OrgVacancy | null => {
    const id = s(e.vacantPostId); const v = id ? vacById.get(id) : undefined;
    return v && s(v.managerCode).toUpperCase() === s(e.reportingManager).toUpperCase() ? v : null;
  }, [vacById]);
  // the vacant post another vacant post sits under (same manager)
  const parentOf = useCallback((v: OrgVacancy): OrgVacancy | null => {
    const p = v.parentVacancyId ? vacById.get(v.parentVacancyId) : undefined;
    return p && p.id !== v.id && s(p.managerCode).toUpperCase() === s(v.managerCode).toUpperCase() ? p : null;
  }, [vacById]);
  // everyone who reports to a manager (also those drawn under a vacant post) - for counts and transfers
  const allReportsOf = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of emps) { const mg = s(e.reportingManager).toUpperCase(); if (mg) m.set(mg, (m.get(mg) || 0) + 1); }
    return m;
  }, [emps]);
  const reportsOf = useMemo(() => {
    const m = new Map<string, Employee[]>();
    for (const e of emps) {
      const mg = s(e.reportingManager).toUpperCase();
      if (postOf(e)) continue;   // drawn under the vacant post instead
      if (mg && byCode.has(mg) && mg !== s(e.employeeCode).toUpperCase()) m.set(mg, [...(m.get(mg) || []), e]);
    }
    for (const [k, v] of m) m.set(k, v.sort((a, b) => s(a.name).localeCompare(s(b.name))));
    return m;
  }, [emps, byCode, postOf]);
  const membersOf = useMemo(() => {
    const m = new Map<string, Employee[]>();
    for (const e of emps) { const v = postOf(e); if (v) m.set(v.id, [...(m.get(v.id) || []), e]); }
    for (const [k, v] of m) m.set(k, v.sort((a, b) => s(a.name).localeCompare(s(b.name))));
    return m;
  }, [emps, postOf]);
  const vacsOf = useMemo(() => {
    const m = new Map<string, OrgVacancy[]>();
    for (const v of vacs) { if (parentOf(v)) continue; const k = s(v.managerCode).toUpperCase(); m.set(k, [...(m.get(k) || []), v]); }
    return m;
  }, [vacs, parentOf]);
  const subVacsOf = useMemo(() => {
    const m = new Map<string, OrgVacancy[]>();
    for (const v of vacs) { const p = parentOf(v); if (p) m.set(p.id, [...(m.get(p.id) || []), v]); }
    return m;
  }, [vacs, parentOf]);

  // full tree (guards against loops)
  const roots = useMemo(() => {
    const buildVac = (v: OrgVacancy, seen: Set<string>, depth: number): VNode => {
      const members = depth > 10 ? [] : (membersOf.get(v.id) || []).filter((k) => !seen.has(s(k.employeeCode).toUpperCase())).map((k) => build(k, seen));
      const subs = depth > 10 ? [] : (subVacsOf.get(v.id) || []).map((x) => buildVac(x, seen, depth + 1));
      return { key: vkey(v.id), v, members, subs, people: members.reduce((n, c) => n + 1 + c.size, 0) + subs.reduce((n, c) => n + c.people, 0) };
    };
    const build = (e: Employee, seen: Set<string>): Node => {
      const code = s(e.employeeCode).toUpperCase();
      const kids = (reportsOf.get(code) || []).filter((k) => !seen.has(s(k.employeeCode).toUpperCase()));
      const next = new Set(seen); next.add(code);
      const children = kids.map((k) => build(k, next));
      const vacancies = (vacsOf.get(code) || []).map((v) => buildVac(v, next, 0));
      return { code, e, children, vacancies, size: children.reduce((n, c) => n + 1 + c.size, 0) + vacancies.reduce((n, c) => n + c.people, 0) };
    };
    const tops = emps.filter((e) => { const mg = s(e.reportingManager).toUpperCase(); return (!mg || !byCode.has(mg)) && (reportsOf.get(s(e.employeeCode).toUpperCase())?.length || vacsOf.get(s(e.employeeCode).toUpperCase())?.length); });
    return tops.map((t) => build(t, new Set())).sort((a, b) => b.size - a.size);
  }, [emps, byCode, reportsOf, vacsOf, membersOf, subVacsOf]);
  const unassigned = useMemo(() => emps.filter((e) => {
    const mg = s(e.reportingManager).toUpperCase(); const code = s(e.employeeCode).toUpperCase();
    return (!mg || !byCode.has(mg)) && !allReportsOf.get(code) && !vacsOf.get(code)?.length;
  }).sort((a, b) => s(a.name).localeCompare(s(b.name))), [emps, byCode, allReportsOf, vacsOf]);

  // open the first two levels by default
  useEffect(() => {
    if (!roots.length || open.size) return;
    const o = new Set<string>(); for (const r of roots) o.add(r.code);
    setOpen(o);
  }, [roots]); // eslint-disable-line react-hooks/exhaustive-deps

  const divisions = useMemo(() => Array.from(new Set(emps.map((e) => tc(s(e.division).trim())).filter(Boolean))).sort(), [emps]);
  const matchesDiv = (e: Employee) => division === "ALL" || lc(e.division) === lc(division);
  const keepVac = useCallback((x: VNode): boolean => division === "ALL" || lc(x.v.division) === lc(division) || x.members.some((m) => keepRef.current(m)) || x.subs.some((y) => keepVac(y)), [division]);
  const keep = useCallback((n: Node): boolean => matchesDiv(n.e) || n.children.some(keep) || n.vacancies.some(keepVac), [division, keepVac]); // eslint-disable-line react-hooks/exhaustive-deps
  const keepRef = useRef(keep); keepRef.current = keep;

  // cards to open so `code` is visible: its managers, and any vacant posts it (or a manager) sits under
  const pathTo = (code: string): string[] => {
    const path: string[] = []; let cur = byCode.get(code); let guard = 0;
    while (cur && guard < 60) {
      let post = postOf(cur); let g2 = 0;
      while (post && g2 < 10) { path.push(vkey(post.id)); post = parentOf(post); g2++; }
      const mg = s(cur.reportingManager).toUpperCase(); if (!mg || !byCode.has(mg)) break; path.push(mg); cur = byCode.get(mg); guard++;
    }
    return path;
  };
  function focus(code: string) {
    const c = code.toUpperCase();
    setOpen((o) => { const n = new Set(o); for (const p of pathTo(c)) n.add(p); return n; });
    setHit(c);
    setTimeout(() => document.getElementById(`oc-${c}`)?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" }), 80);
  }
  const searchOptions = useMemo(() => emps.map((e) => ({ value: s(e.employeeCode).toUpperCase(), label: `${e.name} (${e.employeeCode}) - ${shortDesig(s(e.designation))}` })), [emps]);
  const empOptions = searchOptions;
  const searchHits = useMemo(() => (search.trim() ? searchOptions.filter((o) => lc(o.label).includes(lc(search))).slice(0, 8) : []), [search, searchOptions]);

  function fit() {
    const sc = scrollRef.current, inner = innerRef.current; if (!sc || !inner) return;
    const w = inner.scrollWidth / zoom, h = inner.scrollHeight / zoom;
    setZoom(Math.max(0.15, Math.min(1.2, Math.min((sc.clientWidth - 24) / w, (sc.clientHeight - 24) / h))));
  }
  // drag the empty background to move around
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null);
  const onDown = (ev: React.PointerEvent) => {
    if ((ev.target as HTMLElement).closest("[data-card]") || !scrollRef.current) return;
    drag.current = { x: ev.clientX, y: ev.clientY, l: scrollRef.current.scrollLeft, t: scrollRef.current.scrollTop };
  };
  const onMove = (ev: React.PointerEvent) => {
    if (!drag.current || !scrollRef.current) return;
    scrollRef.current.scrollLeft = drag.current.l - (ev.clientX - drag.current.x);
    scrollRef.current.scrollTop = drag.current.t - (ev.clientY - drag.current.y);
  };
  const onUp = () => { drag.current = null; };

  async function saveManager(empCode: string, mgrCode: string) {
    setBusy(true); setError("");
    try {
      await apiClient.setManager(empCode, mgrCode || null);
      const e = byCode.get(empCode.toUpperCase()); const m = byCode.get(mgrCode.toUpperCase());
      setNotice(mgrCode ? `${e?.name ?? empCode} now reports to ${m?.name ?? mgrCode}.` : `${e?.name ?? empCode} is now at the top (no manager).`);
      setAssign(null); await load(); focus(empCode);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to change the manager"); }
    finally { setBusy(false); }
  }
  async function doTransfer() {
    if (!transfer?.from || !transfer.to) return setError("Choose both managers.");
    setBusy(true); setError("");
    try {
      const r = await apiClient.massTransfer(transfer.from, transfer.to);
      setNotice(`${r.data.moved} person(s)${r.data.vacanciesMoved ? ` and ${r.data.vacanciesMoved} vacant post(s)` : ""} moved to ${byCode.get(transfer.to)?.name ?? transfer.to}.`);
      setTransfer(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to move the team"); }
    finally { setBusy(false); }
  }
  async function saveVacancy() {
    if (!vacForm?.designation.trim()) return setError("Enter the designation (e.g. BE, ABM).");
    setBusy(true); setError("");
    try {
      const body = { designation: vacForm.designation.trim(), division: vacForm.division, hq: vacForm.hq.trim(), managerCode: vacForm.managerCode || null, parentVacancyId: vacForm.parentVacancyId || null };
      if (vacForm.id) await apiClient.updateVacancy(vacForm.id, body); else await apiClient.addVacancy(body);
      setNotice(vacForm.id ? "Vacant post updated." : "Vacant post added."); setVacForm(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save the vacant post"); }
    finally { setBusy(false); }
  }
  async function saveMembers() {
    if (!membersForm) return;
    setBusy(true); setError("");
    try {
      const r = await apiClient.setVacancyMembers(membersForm.v.id, Array.from(membersForm.codes));
      setNotice(`${r.data.members} person(s) now shown under the vacant ${membersForm.v.designation}${membersForm.v.hq ? ` (${membersForm.v.hq})` : ""} post.`);
      setOpen((o) => new Set(o).add(vkey(membersForm.v.id))); setMembersForm(null); await load();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to save"); }
    finally { setBusy(false); }
  }
  async function fillVacancy() {
    if (!fillForm?.code) return setError("Choose the person who joins this post.");
    setBusy(true); setError("");
    try {
      const r = await apiClient.fillVacancy(fillForm.v.id, fillForm.code);
      setNotice(`${r.data.name} now holds the ${fillForm.v.designation}${fillForm.v.hq ? ` (${fillForm.v.hq})` : ""} post. ${r.data.moved} person(s)${r.data.postsMoved ? ` and ${r.data.postsMoved} vacant post(s)` : ""} now report to them.`);
      setFillForm(null); await load(); focus(r.data.employeeCode);
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to fill the post"); }
    finally { setBusy(false); }
  }
  async function removeVacancy(v: OrgVacancy) {
    const n = (membersOf.get(v.id)?.length || 0);
    if (!window.confirm(`Remove the vacant ${v.designation} post${v.hq ? ` (${v.hq})` : ""}?${n ? ` The ${n} person(s) under it stay with their manager.` : ""}`)) return;
    setBusy(true);
    try { await apiClient.deleteVacancy(v.id); setNotice("Vacant post removed."); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : "Unable to remove"); }
    finally { setBusy(false); }
  }
  // Export in greytHR "Org Chart Report" format: title row, then Employee No | Employee Name | Manager No |
  // Manager Name | Effective Date. Level by level from the top (top person: "NA" / "Top Level Manager"),
  // each manager's team sorted by code; people with no manager and no team at the end with blank manager.
  async function exportExcel() {
    const XLSX = await import("xlsx");
    const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const fmt = (v: unknown) => { const d = s(v).slice(0, 10); if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return ""; return `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`; };
    const byCodeSort = (a: Employee, b: Employee) => s(a.employeeCode).localeCompare(s(b.employeeCode), undefined, { numeric: true });
    const rows: (string)[][] = [["Organization Chart", "", "", "", ""], ["Employee No", "Employee Name", "Manager No", "Manager Name", "Effective Date"]];
    const done = new Set<string>();
    let level = roots.map((r) => r.e).sort(byCodeSort);
    for (const e of level) { rows.push([s(e.employeeCode), s(e.name), "NA", "Top Level Manager", fmt((e as Record<string, unknown>).reportingManagerSince)]); done.add(s(e.employeeCode).toUpperCase()); }
    let guard = 0;
    while (level.length && guard < 60) {
      const next: Employee[] = [];
      for (const m of level) {
        const kids = (reportsOf.get(s(m.employeeCode).toUpperCase()) || []).filter((k) => !done.has(s(k.employeeCode).toUpperCase())).slice().sort(byCodeSort);
        for (const k of kids) {
          rows.push([s(k.employeeCode), s(k.name), s(m.employeeCode), s(m.name), fmt((k as Record<string, unknown>).reportingManagerSince)]);
          done.add(s(k.employeeCode).toUpperCase()); next.push(k);
        }
      }
      level = next; guard++;
    }
    for (const e of emps.filter((x) => !done.has(s(x.employeeCode).toUpperCase())).sort(byCodeSort)) rows.push([s(e.employeeCode), s(e.name), "", "", ""]);
    const ws = XLSX.utils.aoa_to_sheet(rows);
    ws["!merges"] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 4 } }];
    ws["!cols"] = [{ wch: 13 }, { wch: 34 }, { wch: 13 }, { wch: 34 }, { wch: 15 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet0");
    const vrows = vacs.map((v) => ({ Post: "VACANT", Designation: v.designation, Division: v.division, HQ: v.hq, "Manager No": v.managerCode ?? "", "Manager Name": byCode.get(s(v.managerCode).toUpperCase())?.name ?? "", "Under vacant post": parentOf(v) ? `${parentOf(v)!.designation} ${parentOf(v)!.hq}` : "", "People under it": (membersOf.get(v.id) || []).map((e) => `${e.name} (${e.employeeCode})`).join(", ") }));
    if (vrows.length) XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(vrows), "Vacant posts");
    const stamp = new Date().toISOString().slice(0, 19).replace(/:/g, "_");
    XLSX.writeFile(wb, `Org_Chart_Report_-_${stamp}.xlsx`);
  }

  // ---------- cards ----------
  const Card = ({ n }: { n: Node }) => {
    const e = n.e; const isOpen = open.has(n.code); const direct = n.children.length + n.vacancies.length;
    return (
      <div
        id={`oc-${n.code}`}
        data-card
        onDragOver={(ev) => { if (ev.dataTransfer.types.includes("text/oc-emp")) ev.preventDefault(); }}
        onDrop={(ev) => { const c = ev.dataTransfer.getData("text/oc-emp"); if (c && c !== n.code) setAssign({ emp: c, mgr: n.code }); }}
        draggable
        onDragStart={(ev) => ev.dataTransfer.setData("text/oc-emp", n.code)}
        className={`relative bg-white rounded-lg border text-left select-none ${hit === n.code ? "oc-hit" : ""}`}
        style={{ width: 196, borderColor: "#e2e8f0", borderLeft: `4px solid ${desigColor(e.designation)}`, boxShadow: "0 2px 6px rgba(15,23,42,.08)", opacity: matchesDiv(e) ? 1 : 0.45 }}
      >
        <div className="flex items-start gap-2 p-2">
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0" style={{ background: desigColor(e.designation) }}>{s(e.name).charAt(0)}</div>
          <div className="min-w-0 flex-1">
            <Link href={`/employees/${e.employeeCode}`} className="block text-[12px] font-bold text-gray-900 truncate hover:text-orange-600" title={s(e.name)}>{e.name}</Link>
            <div className="text-[10.5px] text-gray-600 truncate" title={s(e.designation)}>{e.designation}</div>
            <div className="text-[10px] text-gray-400 truncate">{e.employeeCode} · {e.territory}{e.division ? <span className="ml-1 font-semibold" style={{ color: divColor(e.division) }}>· {tc(s(e.division))}</span> : null}</div>
          </div>
          <button type="button" data-oc-menu className="oc-noprint text-gray-400 hover:text-gray-700 px-1 leading-none" title="Actions"
            onClick={(ev) => { const r = (ev.currentTarget as HTMLElement).getBoundingClientRect(); setMenu({ code: n.code, x: Math.min(r.right, window.innerWidth - 220), y: r.bottom + 4 }); }}>⋮</button>
        </div>
        {direct > 0 && (
          <button type="button" onClick={() => setOpen((o) => { const x = new Set(o); if (x.has(n.code)) x.delete(n.code); else x.add(n.code); return x; })}
            className="absolute left-1/2 -translate-x-1/2 -bottom-3 z-10 text-[10px] font-bold px-2 rounded-full border bg-white" style={{ borderColor: "#cbd5e1", color: isOpen ? ORANGE : "#475569" }}
            title={isOpen ? "Hide team" : "Show team"}>
            {isOpen ? "−" : "+"} {n.size + n.vacancies.length}
          </button>
        )}
      </div>
    );
  };
  const VacCard = ({ x }: { x: VNode }) => {
    const v = x.v; const isOpen = open.has(x.key); const direct = x.members.length + x.subs.length;
    return (
    <div data-card className="relative rounded-lg text-left" style={{ width: 196, border: "1.5px dashed #94a3b8", background: "#f8fafc", opacity: division === "ALL" || lc(v.division) === lc(division) ? 1 : 0.45 }}>
      <div className="flex items-start gap-2 p-2">
        <div className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 text-xs font-bold shrink-0 border border-dashed border-gray-400">?</div>
        <div className="min-w-0 flex-1">
          <div className="text-[12px] font-bold text-gray-500">VACANT</div>
          <div className="text-[10.5px] text-gray-600 truncate">{v.designation}{v.division ? ` · ${v.division}` : ""}</div>
          <div className="text-[10px] text-gray-400 truncate">{v.hq || "—"}</div>
        </div>
        <div className="oc-noprint flex flex-col gap-0.5 items-end">
          <button type="button" className="text-[10px] font-semibold hover:underline" style={{ color: ORANGE }} title="Someone joined this post" onClick={() => setFillForm({ v, code: "" })}>Fill</button>
          <button type="button" className="text-[10px] text-gray-500 hover:text-orange-600" title="Choose who sits under this post" onClick={() => setMembersForm({ v, q: "", codes: new Set((membersOf.get(v.id) || []).map((e) => s(e.employeeCode).toUpperCase())) })}>People</button>
          <button type="button" className="text-[10px] text-gray-500 hover:text-orange-600" onClick={() => setVacForm({ id: v.id, designation: v.designation, division: v.division, hq: v.hq, managerCode: s(v.managerCode), parentVacancyId: s(v.parentVacancyId) })}>Edit</button>
          <button type="button" className="text-[10px] text-gray-500 hover:text-red-600" onClick={() => void removeVacancy(v)}>Remove</button>
        </div>
      </div>
      {direct > 0 && (
        <button type="button" onClick={() => setOpen((o) => { const y = new Set(o); if (y.has(x.key)) y.delete(x.key); else y.add(x.key); return y; })}
          className="absolute left-1/2 -translate-x-1/2 -bottom-3 z-10 text-[10px] font-bold px-2 rounded-full border bg-white" style={{ borderColor: "#cbd5e1", color: isOpen ? ORANGE : "#475569" }}
          title={isOpen ? "Hide" : "Show who is under this post"}>
          {isOpen ? "−" : "+"} {x.people + x.subs.length}
        </button>
      )}
      {direct > 0 && <div className="text-[9.5px] text-gray-500 px-2 pb-2 -mt-1">Reports to {byCode.get(s(v.managerCode).toUpperCase())?.name ?? "—"} till filled</div>}
    </div>
    );
  };
  const VacBranch = ({ x }: { x: VNode }): React.ReactElement | null => {
    if (!keepVac(x)) return null;
    const isOpen = open.has(x.key);
    const kids = x.members.filter(keep); const subs = x.subs.filter(keepVac);
    return (
      <li>
        <VacCard x={x} />
        {isOpen && (kids.length > 0 || subs.length > 0) && (
          <ul>
            {kids.map((c) => <Branch key={c.code} n={c} />)}
            {subs.map((y) => <VacBranch key={y.key} x={y} />)}
          </ul>
        )}
      </li>
    );
  };
  const Branch = ({ n }: { n: Node }): React.ReactElement | null => {
    if (!keep(n)) return null;
    const isOpen = open.has(n.code);
    const kids = n.children.filter(keep);
    const vs = n.vacancies.filter(keepVac);
    return (
      <li>
        <Card n={n} />
        {isOpen && (kids.length > 0 || vs.length > 0) && (
          <ul>
            {kids.map((c) => <Branch key={c.code} n={c} />)}
            {vs.map((x) => <VacBranch key={x.key} x={x} />)}
          </ul>
        )}
      </li>
    );
  };

  // ---------- headcount ----------
  const headcount = useMemo(() => {
    const divs = divisions.length ? divisions : ["Astra", "Aura", "Zivira"];
    const cell = () => ({ present: 0, vacant: 0 });
    const t: Record<string, Record<string, Record<string, { present: number; vacant: number }>>> = {};
    const get = (reg: string, b: string, d: string) => { t[reg] ??= {}; t[reg][b] ??= {}; t[reg][b][d] ??= cell(); return t[reg][b][d]; };
    for (const e of emps) { const b = bucketOfRole(e.role, e.designation); const reg = regionOfState(e.state); if (!b || !reg) continue; get(reg, b, tc(s(e.division))).present++; }
    for (const v of vacs) {
      const b = bucketOfRole("", v.designation); const mgr = byCode.get(s(v.managerCode).toUpperCase());
      const reg = regionOfState(v.state) || regionOfState(mgr?.state); if (!b || !reg) continue;
      get(reg, b, tc(s(v.division) || s(mgr?.division))).vacant++;
    }
    return { t, divs };
  }, [emps, vacs, divisions, byCode]);

  const btn = "h-10 px-4 rounded-md text-sm font-semibold";
  return (
    <div className="flex flex-col w-full gap-4">
      <style>{CHART_CSS}</style>
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3 oc-noprint">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: ORANGE }}>Employee</span>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Organogram</h1>
          <p className="text-sm text-gray-500">Who reports to whom. Drag a person onto a card to change their manager, or use the buttons.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={`${btn} text-white`} style={{ background: ORANGE }} onClick={() => setAssign({ emp: "", mgr: "" })}>Assign Manager</button>
          <button type="button" className={`${btn} border border-gray-300 text-gray-700 bg-white`} onClick={() => setTransfer({ from: "", to: "" })}>Mass Transfer</button>
          <button type="button" className={`${btn} border border-gray-300 text-gray-700 bg-white`} onClick={() => setVacForm({ designation: "BE", division: "", hq: "", managerCode: "", parentVacancyId: "" })}>+ Vacant Post</button>
          <Link href="/employees/bulk-upload" className={`${btn} border border-gray-300 text-gray-700 bg-white inline-flex items-center`}>Upload</Link>
        </div>
      </div>

      <div className="flex gap-1 border-b border-gray-200 oc-noprint">
        {(["chart", "headcount"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className="px-4 py-2.5 text-sm font-semibold -mb-px"
            style={tab === k ? { color: ORANGE, borderBottom: `2px solid ${ORANGE}` } : { color: "#6b7280", borderBottom: "2px solid transparent" }}>
            {k === "chart" ? "Org Chart" : "Headcount"}
          </button>
        ))}
      </div>

      {notice && <div className="flex justify-between gap-3 px-4 py-2 rounded-lg text-sm oc-noprint" style={{ background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" }}><span>{notice}</span><button type="button" className="underline" onClick={() => setNotice("")}>Dismiss</button></div>}
      {error && <div className="flex justify-between gap-3 px-4 py-2 rounded-lg text-sm oc-noprint" style={{ background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}><span>{error}</span><button type="button" className="underline" onClick={() => setError("")}>Close</button></div>}

      {tab === "chart" && (
        <div className="flex gap-4 items-start">
          <div className="flex-1 min-w-0 rounded-xl border border-gray-200 bg-white overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 p-3 border-b border-gray-200 oc-noprint">
              <div className="relative w-72">
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or code..." className="w-full h-10 px-3 rounded-md border border-gray-300 text-sm focus:outline-none focus:border-orange-500" />
                {searchHits.length > 0 && (
                  <div className="absolute left-0 right-0 z-50 mt-1 bg-white border border-gray-200 rounded-md shadow-lg" style={{ padding: "6px 0" }}>
                    {searchHits.map((h) => <button key={h.value} type="button" className="block w-full text-left px-4 py-1.5 text-[13px] hover:bg-gray-100" onClick={() => { setSearch(""); focus(h.value); }}>{h.label}</button>)}
                  </div>
                )}
              </div>
              <Dropdown value={division} onChange={(e) => setDivision(e.target.value)} className="h-10 px-3 rounded-md border border-gray-300 text-sm bg-white">
                <option value="ALL">All Divisions</option>
                {divisions.map((d) => <option key={d} value={d}>{d}</option>)}
              </Dropdown>
              <div className="flex rounded-md border border-gray-300 overflow-hidden">
                <button type="button" title="Top to bottom" onClick={() => setHorizontal(false)} className="h-10 px-3 text-sm" style={!horizontal ? { background: ORANGE, color: "#fff" } : undefined}>↕</button>
                <button type="button" title="Left to right" onClick={() => setHorizontal(true)} className="h-10 px-3 text-sm" style={horizontal ? { background: ORANGE, color: "#fff" } : undefined}>↔</button>
              </div>
              <div className="flex items-center rounded-md border border-gray-300 overflow-hidden">
                <button type="button" title="Zoom out" onClick={() => setZoom((z) => Math.max(0.15, +(z - 0.1).toFixed(2)))} className="h-10 w-9 text-lg">−</button>
                <span className="text-xs w-12 text-center text-gray-600">{Math.round(zoom * 100)}%</span>
                <button type="button" title="Zoom in" onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))} className="h-10 w-9 text-lg">+</button>
              </div>
              <button type="button" onClick={fit} className="h-10 px-3 rounded-md border border-gray-300 text-sm">Fit</button>
              <button type="button" onClick={() => { const all = new Set<string>(); const walkV = (x: VNode): void => { all.add(x.key); x.members.forEach(walk); x.subs.forEach(walkV); }; const walk = (n: Node): void => { all.add(n.code); n.children.forEach(walk); n.vacancies.forEach(walkV); }; roots.forEach(walk); setOpen(all); }} className="h-10 px-3 rounded-md border border-gray-300 text-sm">Expand all</button>
              <button type="button" onClick={() => setOpen(new Set(roots.map((r) => r.code)))} className="h-10 px-3 rounded-md border border-gray-300 text-sm">Collapse</button>
              <div className="ml-auto flex gap-2">
                <button type="button" onClick={() => void exportExcel()} className="h-10 px-3 rounded-md text-sm font-semibold text-white" style={{ background: "#2563eb" }}>Export Excel</button>
                <button type="button" onClick={() => window.print()} className="h-10 px-3 rounded-md border border-gray-300 text-sm">Print / PDF</button>
                {!showPanel && <button type="button" onClick={() => setShowPanel(true)} className="h-10 px-3 rounded-md border border-gray-300 text-sm">Unassigned ({unassigned.length})</button>}
              </div>
            </div>
            <div ref={scrollRef} className="oc-scroll overflow-auto bg-gray-50" style={{ height: "68vh", cursor: drag.current ? "grabbing" : "grab" }} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}>
              {loading ? <div className="p-10 text-center text-gray-400">Loading...</div> : roots.length === 0 ? (
                <div className="p-10 text-center text-gray-500">No reporting lines yet. Upload them in Bulk Upload → Reporting Managers, or use Assign Manager.</div>
              ) : (
                <div ref={innerRef} className={horizontal ? "och" : "oc"} style={{ zoom, padding: 24, width: "max-content", minWidth: "100%" }}>
                  <ul>{roots.map((r) => <Branch key={r.code} n={r} />)}</ul>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-4 px-3 py-2 text-[11px] text-gray-500 border-t border-gray-200 oc-noprint">
              {LEVELS.map((l) => <span key={l.key} className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm" style={{ background: l.color }} />{l.label}</span>)}
              <span className="inline-flex items-center gap-1"><span className="w-3 h-3 rounded-sm border border-dashed border-gray-400" />Vacant post</span>
              <span>{emps.length} active employees · {vacs.length} vacant posts · {unassigned.length} unassigned</span>
            </div>
          </div>

          {showPanel && (
            <div className="w-72 shrink-0 rounded-xl border border-gray-200 bg-white oc-noprint">
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
                <span className="font-semibold text-gray-900">Unassigned ({unassigned.length})</span>
                <button type="button" onClick={() => setShowPanel(false)} className="text-gray-400 hover:text-gray-700" title="Hide">›</button>
              </div>
              <div className="p-3 flex flex-col gap-2">
                <p className="text-[11px] text-gray-500 rounded-md border border-blue-200 bg-blue-50 px-2 py-1.5">No manager and no team. Drag a person onto a card in the chart, or click Assign.</p>
                <input value={panelQ} onChange={(e) => setPanelQ(e.target.value)} placeholder="Search" className="h-9 px-3 rounded-md border border-gray-300 text-sm" />
                <div className="flex flex-col gap-2 overflow-y-auto" style={{ maxHeight: "58vh" }}>
                  {unassigned.filter((e) => !panelQ || lc(`${e.name} ${e.employeeCode}`).includes(lc(panelQ))).map((e) => (
                    <div key={s(e.employeeCode)} draggable onDragStart={(ev) => ev.dataTransfer.setData("text/oc-emp", s(e.employeeCode).toUpperCase())}
                      className="rounded-lg border border-dashed border-gray-300 p-2 cursor-grab hover:border-orange-400" style={{ borderLeft: `3px solid ${desigColor(e.designation)}` }}>
                      <div className="text-[13px] font-semibold text-gray-900 truncate">{e.name}</div>
                      <div className="text-[11px] text-gray-600 truncate">{e.designation}</div>
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-gray-400">{e.employeeCode} · {e.territory}</span>
                        <button type="button" className="text-[11px] font-semibold" style={{ color: ORANGE }} onClick={() => setAssign({ emp: s(e.employeeCode).toUpperCase(), mgr: "" })}>Assign</button>
                      </div>
                    </div>
                  ))}
                  {unassigned.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Everyone has a manager.</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "headcount" && (
        <div className="rounded-xl border border-gray-200 bg-white overflow-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-gray-50">
                <th rowSpan={3} className="border border-gray-200 px-3 py-2 text-left">Region</th>
                {["BE", "ABM", "RBM"].map((b) => <th key={b} colSpan={headcount.divs.length * 3} className="border border-gray-200 px-3 py-2">{b}</th>)}
              </tr>
              <tr className="bg-gray-50">{["BE", "ABM", "RBM"].flatMap((b) => headcount.divs.map((d) => <th key={b + d} colSpan={3} className="border border-gray-200 px-2 py-1" style={{ color: divColor(d) }}>{d}</th>))}</tr>
              <tr className="bg-gray-50 text-[11px] text-gray-600">{["BE", "ABM", "RBM"].flatMap((b) => headcount.divs.flatMap((d) => ["Allocated", "Vacant", "Present"].map((k) => <th key={b + d + k} className="border border-gray-200 px-2 py-1 font-medium">{k}</th>)))}</tr>
            </thead>
            <tbody>
              {[...REGIONS, "TOTAL"].map((reg) => (
                <tr key={reg} className={reg === "TOTAL" ? "font-bold bg-orange-50" : "hover:bg-gray-50"}>
                  <td className="border border-gray-200 px-3 py-1.5">{reg}</td>
                  {["BE", "ABM", "RBM"].flatMap((b) => headcount.divs.flatMap((d) => {
                    const c = reg === "TOTAL"
                      ? REGIONS.reduce((a, r) => { const x = headcount.t[r]?.[b]?.[d]; return { present: a.present + (x?.present || 0), vacant: a.vacant + (x?.vacant || 0) }; }, { present: 0, vacant: 0 })
                      : headcount.t[reg]?.[b]?.[d] || { present: 0, vacant: 0 };
                    const show = (n: number) => (n ? n : <span className="text-gray-300">0</span>);
                    return [
                      <td key={b + d + "a"} className="border border-gray-200 px-2 py-1.5 text-center">{show(c.present + c.vacant)}</td>,
                      <td key={b + d + "v"} className="border border-gray-200 px-2 py-1.5 text-center" style={{ color: c.vacant ? "#b91c1c" : undefined }}>{show(c.vacant)}</td>,
                      <td key={b + d + "p"} className="border border-gray-200 px-2 py-1.5 text-center" style={{ color: c.present ? "#065f46" : undefined }}>{show(c.present)}</td>
                    ];
                  }))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-xs text-gray-500 px-4 py-3">Present = active employees today (from the employee master, live). Vacant = VACANT posts in the Organogram. Allocated = Present + Vacant. Region comes from the employee&apos;s state (vacant posts: their manager&apos;s state).</p>
        </div>
      )}

      {menu && (() => {
        const e = byCode.get(menu.code); if (!e) return null;
        const item = "block w-full text-left px-4 py-2 text-[13px] hover:bg-gray-100";
        const hasTeam = (allReportsOf.get(menu.code) || 0) + (vacsOf.get(menu.code)?.length || 0) > 0;
        return (
          <div data-oc-menu className="bg-white border border-gray-200" style={{ position: "fixed", left: menu.x - 200, top: menu.y, width: 210, zIndex: 100, borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)", padding: "6px 0" }}>
            <Link href={`/employees/${e.employeeCode}`} className={item} onClick={() => setMenu(null)}>View profile</Link>
            <button type="button" className={item} onClick={() => { setMenu(null); setAssign({ emp: menu.code, mgr: s(e.reportingManager).toUpperCase() }); }}>Change manager</button>
            {hasTeam && <button type="button" className={item} onClick={() => { setMenu(null); setTransfer({ from: menu.code, to: "" }); }}>Move whole team…</button>}
            <button type="button" className={item} onClick={() => { setMenu(null); setVacForm({ designation: "BE", division: tc(s(e.division)), hq: "", managerCode: menu.code, parentVacancyId: "" }); }}>Add vacant post under</button>
          </div>
        );
      })()}

      {assign && (
        <Modal title="Assign Manager" onClose={() => setAssign(null)}>
          <label className="text-sm font-medium text-gray-600">Employee<Picker options={empOptions} value={assign.emp} onChange={(v) => setAssign({ ...assign, emp: v })} placeholder="Select employee" /></label>
          <label className="text-sm font-medium text-gray-600">Reports to (manager)<Picker options={[{ value: "", label: "— No manager (top of the chart) —" }, ...empOptions.filter((o) => o.value !== assign.emp)]} value={assign.mgr} onChange={(v) => setAssign({ ...assign, mgr: v })} placeholder="Select manager" /></label>
          <p className="text-[11px] text-gray-500">The Manager app uses this too (team, DCR and leave approvals).</p>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={`${btn} border border-gray-300`} onClick={() => setAssign(null)}>Cancel</button>
            <button type="button" disabled={busy || !assign.emp} className={`${btn} text-white disabled:opacity-60`} style={{ background: ORANGE }} onClick={() => void saveManager(assign.emp, assign.mgr)}>{busy ? "Saving..." : "Save"}</button>
          </div>
        </Modal>
      )}
      {transfer && (
        <Modal title="Mass Transfer" onClose={() => setTransfer(null)}>
          <p className="text-[12px] text-gray-500">Moves everyone who reports to the first manager (and their vacant posts) to the second manager.</p>
          <label className="text-sm font-medium text-gray-600">From manager<Picker options={empOptions.filter((o) => (allReportsOf.get(o.value) || 0) + (vacsOf.get(o.value)?.length || 0) > 0)} value={transfer.from} onChange={(v) => setTransfer({ ...transfer, from: v })} placeholder="Current manager" /></label>
          {transfer.from && <p className="text-[12px] text-gray-600">{allReportsOf.get(transfer.from) || 0} person(s) and {vacs.filter((v) => s(v.managerCode).toUpperCase() === transfer.from).length} vacant post(s) will move.</p>}
          <label className="text-sm font-medium text-gray-600">To manager<Picker options={empOptions.filter((o) => o.value !== transfer.from)} value={transfer.to} onChange={(v) => setTransfer({ ...transfer, to: v })} placeholder="New manager" /></label>
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={`${btn} border border-gray-300`} onClick={() => setTransfer(null)}>Cancel</button>
            <button type="button" disabled={busy || !transfer.from || !transfer.to} className={`${btn} text-white disabled:opacity-60`} style={{ background: ORANGE }} onClick={() => void doTransfer()}>{busy ? "Moving..." : "Move team"}</button>
          </div>
        </Modal>
      )}
      {vacForm && (
        <Modal title={vacForm.id ? "Edit Vacant Post" : "Add Vacant Post"} onClose={() => setVacForm(null)}>
          <label className="text-sm font-medium text-gray-600">Designation
            <Dropdown value={vacForm.designation} onChange={(e) => setVacForm({ ...vacForm, designation: e.target.value })} className="w-full h-10 px-3 rounded-md border border-gray-300 text-sm bg-white">
              {Array.from(new Set(["BE", "ABM", "RBM", "ZBM", "SM", vacForm.designation])).map((d) => <option key={d} value={d}>{d}</option>)}
            </Dropdown>
          </label>
          <label className="text-sm font-medium text-gray-600">Division
            <Dropdown value={vacForm.division} onChange={(e) => setVacForm({ ...vacForm, division: e.target.value })} className="w-full h-10 px-3 rounded-md border border-gray-300 text-sm bg-white">
              <option value="">—</option>{Array.from(new Set([...divisions, vacForm.division].filter(Boolean))).map((d) => <option key={d} value={d}>{d}</option>)}
            </Dropdown>
          </label>
          <label className="text-sm font-medium text-gray-600">HQ<input value={vacForm.hq} onChange={(e) => setVacForm({ ...vacForm, hq: e.target.value })} className="w-full h-10 px-3 rounded-md border border-gray-300 text-sm" placeholder="e.g. Indore" /></label>
          <label className="text-sm font-medium text-gray-600">Reports to<Picker options={empOptions} value={vacForm.managerCode} onChange={(v) => setVacForm({ ...vacForm, managerCode: v, parentVacancyId: "" })} placeholder="Manager" /></label>
          {(() => {
            const same = vacs.filter((x) => x.id !== vacForm.id && s(x.managerCode).toUpperCase() === vacForm.managerCode.toUpperCase());
            if (!vacForm.managerCode || !same.length) return null;
            return (
              <label className="text-sm font-medium text-gray-600">Sits under vacant post (optional)
                <Dropdown value={vacForm.parentVacancyId} onChange={(e) => setVacForm({ ...vacForm, parentVacancyId: e.target.value })} className="w-full h-10 px-3 rounded-md border border-gray-300 text-sm bg-white">
                  <option value="">— No, directly under the manager —</option>
                  {same.map((x) => <option key={x.id} value={x.id}>VACANT {x.designation}{x.hq ? ` - ${x.hq}` : ""}</option>)}
                </Dropdown>
              </label>
            );
          })()}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" className={`${btn} border border-gray-300`} onClick={() => setVacForm(null)}>Cancel</button>
            <button type="button" disabled={busy} className={`${btn} text-white disabled:opacity-60`} style={{ background: ORANGE }} onClick={() => void saveVacancy()}>{busy ? "Saving..." : "Save"}</button>
          </div>
        </Modal>
      )}
      {membersForm && (() => {
        const v = membersForm.v; const mgr = s(v.managerCode).toUpperCase();
        const choices = emps.filter((e) => s(e.reportingManager).toUpperCase() === mgr && mgr)
          .filter((e) => { const p = postOf(e); return !p || p.id === v.id; })
          .filter((e) => !membersForm.q || lc(`${e.name} ${e.employeeCode} ${e.territory}`).includes(lc(membersForm.q)))
          .sort((a, b) => s(a.name).localeCompare(s(b.name)));
        const toggle = (c: string) => setMembersForm((f) => { if (!f) return f; const codes = new Set(f.codes); if (codes.has(c)) codes.delete(c); else codes.add(c); return { ...f, codes }; });
        return (
          <Modal title={`People under VACANT ${v.designation}${v.hq ? ` - ${v.hq}` : ""}`} onClose={() => setMembersForm(null)}>
            <p className="text-[12px] text-gray-500">Tick who sits under this vacant post. Until the post is filled they keep reporting to <b>{byCode.get(mgr)?.name ?? (mgr || "—")}</b> (leave, DCR and approvals go there). When someone fills the post, they move under the new person.</p>
            <input value={membersForm.q} onChange={(e) => setMembersForm({ ...membersForm, q: e.target.value })} placeholder="Search" className="h-9 px-3 rounded-md border border-gray-300 text-sm" />
            <div className="flex flex-col overflow-y-auto border border-gray-200 rounded-md" style={{ maxHeight: 300 }}>
              {choices.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Nobody else reports to {byCode.get(mgr)?.name ?? "this manager"}.</p>}
              {choices.map((e) => { const c = s(e.employeeCode).toUpperCase(); return (
                <label key={c} className="flex items-center gap-2 px-3 py-1.5 text-[13px] hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" checked={membersForm.codes.has(c)} onChange={() => toggle(c)} />
                  <span className="truncate">{e.name} <span className="text-gray-400">({e.employeeCode}) · {shortDesig(s(e.designation))} · {e.territory}</span></span>
                </label>
              ); })}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={`${btn} border border-gray-300`} onClick={() => setMembersForm(null)}>Cancel</button>
              <button type="button" disabled={busy} className={`${btn} text-white disabled:opacity-60`} style={{ background: ORANGE }} onClick={() => void saveMembers()}>{busy ? "Saving..." : `Save (${membersForm.codes.size})`}</button>
            </div>
          </Modal>
        );
      })()}
      {fillForm && (() => {
        const v = fillForm.v; const n = membersOf.get(v.id)?.length || 0; const subs = subVacsOf.get(v.id)?.length || 0;
        return (
          <Modal title={`Fill VACANT ${v.designation}${v.hq ? ` - ${v.hq}` : ""}`} onClose={() => setFillForm(null)}>
            <p className="text-[12px] text-gray-500">Choose the person who joined this post (add a new joiner in Employee Directory first). They will report to <b>{byCode.get(s(v.managerCode).toUpperCase())?.name ?? "—"}</b>{n || subs ? <> and the <b>{n} person(s){subs ? ` and ${subs} vacant post(s)` : ""}</b> under this post will report to them</> : null}. The vacant card is removed.</p>
            <label className="text-sm font-medium text-gray-600">Person<Picker options={empOptions.filter((o) => o.value !== s(v.managerCode).toUpperCase())} value={fillForm.code} onChange={(c) => setFillForm({ ...fillForm, code: c })} placeholder="Select employee" /></label>
            <p className="text-[11px] text-gray-500">Their designation is not changed here - update it in their profile if needed.</p>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" className={`${btn} border border-gray-300`} onClick={() => setFillForm(null)}>Cancel</button>
              <button type="button" disabled={busy || !fillForm.code} className={`${btn} text-white disabled:opacity-60`} style={{ background: ORANGE }} onClick={() => void fillVacancy()}>{busy ? "Saving..." : "Fill post"}</button>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}
