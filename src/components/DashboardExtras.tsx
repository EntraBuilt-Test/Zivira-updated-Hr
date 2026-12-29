"use client";

// Dashboard extras (Dec 2026):
//  * DaysToRemember - employee birthdays from the employee master (dob): today + next 30 days, and a
//    month calendar (Explore) so HR can wish them.
//  * WorkforceSplit - Zivira / Astra / Aura: active employees and vacant posts.
//  * DivisionRegionPie - pie chart by Division (click a division -> its regions) or by Region
//    (click a region -> its divisions). Each slice = active employees; vacant posts shown beside it.
import { useMemo, useState } from "react";
import type { Employee, OrgVacancy } from "@/lib/api-client";

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const lc = (v: unknown) => s(v).trim().toLowerCase();

export const DIVISIONS = [
  { key: "zivira", label: "Zivira", color: "#ea580c" },
  { key: "astra", label: "Astra", color: "#2563eb" },
  { key: "aura", label: "Aura", color: "#9333ea" },
  { key: "ho", label: "HO", color: "#0f766e" }      // Head Office = office staff (employee.officeStaff)
];
// state -> region (same as the Organogram headcount)
const REGION_OF: Record<string, string> = {
  "tamil nadu": "TN", tamilnadu: "TN", puducherry: "TN", pondicherry: "TN", "andhra pradesh": "AP", telangana: "AP", karnataka: "KA", kerala: "KL",
  maharashtra: "WEST", maharastra: "WEST", gujarat: "WEST", "madhya pradesh": "WEST", chhattisgarh: "WEST", goa: "WEST",
  delhi: "NORTH", punjab: "NORTH", haryana: "NORTH", "uttar pradesh": "NORTH", rajasthan: "NORTH", "jammu and kashmir": "NORTH", "jammu & kashmir": "NORTH", uttarakhand: "NORTH", "himachal pradesh": "NORTH", chandigarh: "NORTH",
  "west bengal": "EAST", assam: "EAST", odisha: "EAST", orissa: "EAST", jharkhand: "EAST", bihar: "EAST", tripura: "EAST", meghalaya: "EAST", manipur: "EAST", nagaland: "EAST", mizoram: "EAST", "arunachal pradesh": "EAST", sikkim: "EAST"
};
export const REGIONS = [
  { key: "NORTH", label: "North", color: "#0891b2" },
  { key: "WEST", label: "West", color: "#ca8a04" },
  { key: "EAST", label: "East", color: "#16a34a" },
  { key: "KA", label: "Karnataka", color: "#db2777" },
  { key: "KL", label: "Kerala", color: "#059669" },
  { key: "TN", label: "Tamil Nadu", color: "#dc2626" },
  { key: "AP", label: "Andhra Pradesh & Telangana", color: "#7c3aed" }
];
const OTHER = { key: "OTHER", label: "State not set", color: "#94a3b8" };
const divOf = (d: unknown) => DIVISIONS.find((x) => x.key === lc(d))?.key || "";
const regionOf = (st: unknown) => REGION_OF[lc(st)] || "OTHER";

type Row = { div: string; region: string };
// active employees + vacant posts, each with a division and region (vacant posts: their manager's when not set)
export function useWorkforce(employees: Employee[], vacancies: OrgVacancy[]) {
  return useMemo(() => {
    const active = employees.filter((e) => s(e.status).toUpperCase() === "ACTIVE");
    const byCode = new Map(employees.map((e) => [s(e.employeeCode).toUpperCase(), e]));
    // office staff count under HO (not under their division)
    const people: Row[] = active.map((e) => ({ div: e.officeStaff ? "ho" : divOf(e.division), region: regionOf(e.state) }));
    const vacant: Row[] = vacancies.map((v) => {
      const m = byCode.get(s(v.managerCode).toUpperCase());
      return { div: divOf(v.division) || divOf(m?.division), region: v.state ? regionOf(v.state) : regionOf(m?.state) };
    });
    return { people, vacant, activeCount: active.length };
  }, [employees, vacancies]);
}

const card = "rounded-xl bg-surface-container-lowest p-space-lg shadow-sm flex flex-col gap-space-md";

// ---------------- Workforce Distribution (active + vacant per division) ----------------
export function WorkforceSplit({ people, vacant }: { people: Row[]; vacant: Row[] }) {
  const rows = DIVISIONS.map((d) => ({ ...d, active: people.filter((p) => p.div === d.key).length, vacant: vacant.filter((v) => v.div === d.key).length }));
  const total = rows.reduce((n, r) => n + r.active, 0) || 1;
  return (
    <div className={card}>
      <div className="flex items-center gap-space-xs">
        <span className="material-symbols-outlined text-tertiary text-[20px]">pie_chart</span>
        <h2 className="font-headline-sm text-headline-sm text-on-surface">Workforce Distribution</h2>
      </div>
      <div className="w-full h-3.5 rounded-full overflow-hidden flex bg-surface-container-high">
        {rows.map((r) => <div key={r.key} className="h-full" style={{ width: `${(r.active / total) * 100}%`, background: r.color }} title={`${r.label}: ${r.active} active`} />)}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {rows.map((r) => (
          <div key={r.key} className="rounded-lg p-3 bg-surface-container-low/60">
            <div className="flex items-center gap-1.5 font-label-lg text-label-lg text-on-surface"><span className="w-2.5 h-2.5 rounded-sm" style={{ background: r.color }} />{r.label}{r.key === "ho" ? <span className="text-[11px] text-on-surface-variant font-normal">(office staff)</span> : null}</div>
            <div className="mt-1.5 flex items-center justify-between text-sm"><span className="text-on-surface-variant">Active</span><b style={{ color: "#047857" }}>{r.active}</b></div>
            <div className="flex items-center justify-between text-sm"><span className="text-on-surface-variant">Vacant</span><b style={{ color: r.vacant ? "#b91c1c" : undefined }}>{r.vacant}</b></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ---------------- Pie chart: Division / Region ----------------
type Slice = { key: string; label: string; color: string; value: number; vacant: number };
function arc(cx: number, cy: number, r: number, a0: number, a1: number) {
  const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  const [x0, y0] = p(a0), [x1, y1] = p(a1);
  return `M ${cx} ${cy} L ${x0} ${y0} A ${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1} ${y1} Z`;
}
function Pie({ slices, onPick, hover, setHover }: { slices: Slice[]; onPick?: (k: string) => void; hover: string; setHover: (k: string) => void }) {
  const total = slices.reduce((n, x) => n + x.value, 0);
  const shown = slices.filter((x) => x.value > 0);
  let a = -Math.PI / 2;
  const h = shown.find((x) => x.key === hover);
  return (
    <svg viewBox="0 0 200 200" className="w-full max-w-[220px] mx-auto">
      {total === 0 && <circle cx="100" cy="100" r="90" fill="#e5e7eb" />}
      {shown.length === 1 && <circle cx="100" cy="100" r="90" fill={shown[0].color} style={{ cursor: onPick ? "pointer" : undefined }} onClick={() => onPick?.(shown[0].key)} onMouseEnter={() => setHover(shown[0].key)} onMouseLeave={() => setHover("")} />}
      {shown.length > 1 && shown.map((x) => {
        const a0 = a; const a1 = a + (x.value / total) * Math.PI * 2; a = a1;
        return <path key={x.key} d={arc(100, 100, x.key === hover ? 95 : 90, a0, a1)} fill={x.color} stroke="#fff" strokeWidth="1.5"
          style={{ cursor: onPick ? "pointer" : undefined, transition: "d .15s" }} onClick={() => onPick?.(x.key)} onMouseEnter={() => setHover(x.key)} onMouseLeave={() => setHover("")}><title>{`${x.label}: ${x.value} active, ${x.vacant} vacant`}</title></path>;
      })}
      <circle cx="100" cy="100" r="52" fill="#fff" pointerEvents="none" />
      <text x="100" y="96" textAnchor="middle" fontSize="22" fontWeight="700" fill="#0f172a" pointerEvents="none">{h ? h.value : total}</text>
      <text x="100" y="114" textAnchor="middle" fontSize="10" fill="#64748b" pointerEvents="none">{h ? h.label.slice(0, 18) : "active"}</text>
    </svg>
  );
}
export function DivisionRegionPie({ people, vacant }: { people: Row[]; vacant: Row[] }) {
  const [mode, setMode] = useState<"division" | "region">("division");
  const [pick, setPick] = useState("");   // a division (mode division) or a region (mode region) to look inside
  const [hover, setHover] = useState("");
  const regionList = [...REGIONS, OTHER];
  const count = (f: (r: Row) => boolean) => ({ value: people.filter(f).length, vacant: vacant.filter(f).length });
  const slices: Slice[] = useMemo(() => {
    if (mode === "division" && !pick) return DIVISIONS.map((d) => ({ ...d, ...count((r) => r.div === d.key) }));
    if (mode === "division") return regionList.map((g) => ({ ...g, ...count((r) => r.div === pick && r.region === g.key) })).filter((x) => x.value || x.vacant);
    if (!pick) return regionList.map((g) => ({ ...g, ...count((r) => r.region === g.key) })).filter((x) => x.key !== "OTHER" || x.value || x.vacant);
    return DIVISIONS.map((d) => ({ ...d, ...count((r) => r.region === pick && r.div === d.key) }));
  }, [mode, pick, people, vacant]); // eslint-disable-line react-hooks/exhaustive-deps
  const title = !pick ? (mode === "division" ? "By Division" : "By Region")
    : mode === "division" ? `${DIVISIONS.find((d) => d.key === pick)?.label} - regions` : `${regionList.find((g) => g.key === pick)?.label} - divisions`;
  const totals = slices.reduce((a, x) => ({ v: a.v + x.value, vac: a.vac + x.vacant }), { v: 0, vac: 0 });
  const tab = (k: "division" | "region", label: string) => (
    <button type="button" onClick={() => { setMode(k); setPick(""); }} className="px-3 py-1 text-sm font-semibold rounded-md"
      style={mode === k ? { background: "#ea580c", color: "#fff" } : { color: "#475569" }}>{label}</button>
  );
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Workforce Map</span>
        <div className="flex gap-1 rounded-lg bg-surface-container p-0.5">{tab("division", "Division")}{tab("region", "Region")}</div>
      </div>
      <div className="flex items-center justify-between">
        <span className="font-label-lg text-label-lg text-on-surface">{title}</span>
        {pick && <button type="button" onClick={() => setPick("")} className="text-sm font-semibold" style={{ color: "#ea580c" }}>← Back</button>}
      </div>
      <Pie slices={slices} hover={hover} setHover={setHover} onPick={pick ? undefined : (k) => { setPick(k); setHover(""); }} />
      <div className="flex flex-col">
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 text-[11px] uppercase text-on-surface-variant pb-1 border-b border-surface-container"><span>{(mode === "division") === !pick ? "Division" : "Region"}</span><span className="text-right">Active</span><span className="text-right">Vacant</span></div>
        {slices.map((x) => (
          <button key={x.key} type="button" disabled={!!pick} onClick={() => setPick(x.key)} onMouseEnter={() => setHover(x.key)} onMouseLeave={() => setHover("")}
            className={`grid grid-cols-[1fr_auto_auto] gap-x-3 items-center py-1.5 text-sm text-left border-b border-surface-container/60 ${pick ? "" : "hover:bg-surface-container-low"}`}>
            <span className="flex items-center gap-1.5 min-w-0"><span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: x.color }} /><span className="truncate">{x.label}</span>{!pick && <span className="text-on-surface-variant text-xs">›</span>}</span>
            <b className="text-right" style={{ color: "#047857" }}>{x.value}</b>
            <b className="text-right" style={{ color: x.vacant ? "#b91c1c" : "#94a3b8" }}>{x.vacant}</b>
          </button>
        ))}
        <div className="grid grid-cols-[1fr_auto_auto] gap-x-3 pt-1.5 text-sm font-bold"><span>Total</span><span className="text-right">{totals.v}</span><span className="text-right">{totals.vac}</span></div>
      </div>
      {!pick && <p className="text-[11px] text-on-surface-variant">Click a slice or a row to see {mode === "division" ? "its regions" : "its divisions"}. Region comes from the employee&apos;s state (vacant posts: their manager&apos;s).</p>}
    </div>
  );
}

// ---------------- Days to Remember (birthdays) ----------------
const MON = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
type Bday = { e: Employee; month: number; day: number; year: number };
function dobOf(e: Employee): Bday | null {
  const d = s(e.dob).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
  return { e, year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)) - 1, day: Number(d.slice(8, 10)) };
}
const daysUntil = (b: Bday, today: Date) => {
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  let n = new Date(t.getFullYear(), b.month, b.day);
  if (n < t) n = new Date(t.getFullYear() + 1, b.month, b.day);
  return Math.round((n.getTime() - t.getTime()) / 86400000);
};
function wishLink(e: Employee) {
  const text = `Happy Birthday ${s(e.name)}! Wishing you a wonderful year ahead. - Team Zivira Labs`;
  const phone = s(e.phone).replace(/\D/g, "").slice(-10);
  if (phone.length === 10) return `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
  if (s(e.email)) return `mailto:${s(e.email)}?subject=${encodeURIComponent("Happy Birthday!")}&body=${encodeURIComponent(text)}`;
  return "";
}
function Person({ b, note }: { b: Bday; note: string }) {
  const link = wishLink(b.e);
  return (
    <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-surface-container-low/60">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0" style={{ background: "#ea580c" }}>{s(b.e.name).charAt(0)}</div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-on-surface truncate">{b.e.name}</div>
          <div className="text-[11px] text-on-surface-variant truncate">{s(b.e.employeeCode).toUpperCase()} · {s(b.e.designation)} · {s(b.e.territory)}</div>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full" style={note === "Today" ? { background: "#fee2e2", color: "#b91c1c" } : { background: "#f1f5f9", color: "#475569" }}>{note}</span>
        {link && <a href={link} target="_blank" rel="noreferrer" className="text-[12px] font-semibold px-2.5 py-1 rounded-md text-white" style={{ background: "#16a34a" }}>Wish</a>}
      </div>
    </div>
  );
}
export function DaysToRemember({ employees }: { employees: Employee[] }) {
  const [explore, setExplore] = useState(false);
  const today = new Date();
  const [view, setView] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [day, setDay] = useState<number | null>(null);
  const active = employees.filter((e) => s(e.status).toUpperCase() === "ACTIVE");
  const bdays = useMemo(() => active.map(dobOf).filter((x): x is Bday => !!x), [employees]); // eslint-disable-line react-hooks/exhaustive-deps
  const noDob = active.length - bdays.length;
  const upcoming = bdays.map((b) => ({ b, n: daysUntil(b, today) })).filter((x) => x.n <= 30).sort((a, b) => a.n - b.n);
  const todays = upcoming.filter((x) => x.n === 0);
  const note = (n: number) => (n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`);

  const first = new Date(view.y, view.m, 1).getDay();
  const dim = new Date(view.y, view.m + 1, 0).getDate();
  const inMonth = (d: number) => bdays.filter((b) => b.month === view.m && b.day === d);
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  const isToday = (d: number) => view.y === today.getFullYear() && view.m === today.getMonth() && d === today.getDate();
  const move = (k: number) => { setDay(null); setView((v) => { const m = v.m + k; return { y: v.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 }; }); };
  const monthList = bdays.filter((b) => b.month === view.m).sort((a, b) => a.day - b.day);

  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-space-xs">
          <span className="material-symbols-outlined text-primary text-[22px]">cake</span>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Days to Remember</h2>
          {todays.length > 0 && <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "#fee2e2", color: "#b91c1c" }}>{todays.length} birthday{todays.length > 1 ? "s" : ""} today</span>}
        </div>
        <button type="button" onClick={() => { setExplore(true); setView({ y: today.getFullYear(), m: today.getMonth() }); setDay(null); }} className="px-3 py-1.5 rounded-lg text-sm font-semibold text-white" style={{ background: "#ea580c" }}>Explore calendar</button>
      </div>
      {upcoming.length === 0 ? <p className="text-sm text-on-surface-variant">No birthdays in the next 30 days.</p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {upcoming.slice(0, 6).map((x) => <Person key={s(x.b.e.employeeCode)} b={x.b} note={note(x.n)} />)}
        </div>
      )}
      <p className="text-[11px] text-on-surface-variant">
        Birthdays in the next 30 days{upcoming.length > 6 ? ` (showing 6 of ${upcoming.length} - see the calendar)` : ""}. From the employee&apos;s Date of Birth.
        {noDob > 0 ? ` ${noDob} active employee(s) have no Date of Birth saved.` : ""}
      </p>

      {explore && (
        <div className="fixed inset-0 z-[150] bg-black/50 flex items-center justify-center p-4" onClick={() => setExplore(false)}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200">
              <h3 className="font-bold text-gray-900">Days to Remember - Birthdays</h3>
              <button type="button" onClick={() => setExplore(false)} className="text-gray-400 hover:text-gray-700 text-2xl leading-none" aria-label="Close">×</button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_300px] gap-4 p-5">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <button type="button" onClick={() => move(-1)} className="h-9 w-9 rounded-md border border-gray-300">‹</button>
                  <span className="font-bold text-gray-900">{MON[view.m]} {view.y}</span>
                  <button type="button" onClick={() => move(1)} className="h-9 w-9 rounded-md border border-gray-300">›</button>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-gray-500 mb-1">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <span key={d}>{d}</span>)}</div>
                <div className="grid grid-cols-7 gap-1">
                  {cells.map((d, i) => {
                    if (!d) return <div key={`x${i}`} />;
                    const list = inMonth(d); const sel = day === d;
                    return (
                      <button key={d} type="button" onClick={() => setDay(sel ? null : d)} className="h-16 rounded-md border text-left p-1 flex flex-col"
                        style={{ borderColor: sel ? "#ea580c" : isToday(d) ? "#fb923c" : "#e5e7eb", background: sel ? "#fff7ed" : list.length ? "#fffbeb" : "#fff" }}>
                        <span className={`text-[11px] ${isToday(d) ? "font-bold text-orange-600" : "text-gray-600"}`}>{d}</span>
                        {list.length > 0 && <span className="mt-auto text-[10px] font-semibold text-orange-700 truncate">🎂 {list.length === 1 ? s(list[0].e.name).split(" ")[0] : `${list.length} people`}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-gray-700">{day ? `${day} ${MON[view.m]}` : `All of ${MON[view.m]}`} ({(day ? inMonth(day) : monthList).length})</span>
                <div className="flex flex-col gap-2 overflow-y-auto" style={{ maxHeight: 420 }}>
                  {(day ? inMonth(day) : monthList).map((b) => {
                    const n = daysUntil(b, today);
                    const isThis = b.month === today.getMonth();
                    return <Person key={s(b.e.employeeCode)} b={b} note={n === 0 ? "Today" : isThis || n <= 31 ? note(n) : `${b.day} ${MON[b.month].slice(0, 3)}`} />;
                  })}
                  {(day ? inMonth(day) : monthList).length === 0 && <p className="text-sm text-gray-400 text-center py-6">No birthdays.</p>}
                </div>
                <p className="text-[11px] text-gray-500">Wish opens WhatsApp (or email) with a birthday message ready - you check and send it.</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
