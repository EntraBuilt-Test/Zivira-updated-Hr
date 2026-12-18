"use client";

// Exit (HR, Dec 2026) - everyone who resigned / left, same look as the Employee Directory.
// Data stays saved (inactive). Click a name for the exit profile. ("Replace with new joiner" is in the
// Employee Directory ⋮ menu.) Mark Resignation button.
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { apiClient, type Employee } from "@/lib/api-client";

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const lc = (v: unknown) => s(v).trim().toLowerCase();
const tc = (v: string) => v.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());
const dateOnly = (v: unknown) => (v ? s(v).slice(0, 10) : "");
const showDate = (v: unknown) => { const d = dateOnly(v); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : "—"; };
const leftOf = (e: Employee) => dateOnly((e as Record<string, unknown>).leftDate) || dateOnly((e as Record<string, unknown>).deactivatedAt);
function service(join: unknown, left: string) {
  const a = dateOnly(join); if (!/^\d{4}-\d{2}-\d{2}$/.test(a) || !left) return "—";
  const [y1, m1, d1] = a.split("-").map(Number); const [y2, m2, d2] = left.split("-").map(Number);
  let months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  if (months < 0) return "—";
  const y = Math.floor(months / 12); months %= 12;
  return y ? `${y} yr${y > 1 ? "s" : ""}${months ? ` ${months} mo` : ""}` : `${months} mo`;
}
// Indian financial year: April - March
const fyStart = () => { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-04-01`; };

type Period = "ALL" | "MONTH" | "3M" | "FY";

export default function ExitPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [division, setDivision] = useState("ALL");
  const [period, setPeriod] = useState<Period>("ALL");
  const [resignOpen, setResignOpen] = useState(false);
  const [rq, setRq] = useState("");
  const [pick, setPick] = useState<Employee | null>(null);
  const [leftDate, setLeftDate] = useState("");
  const [busy, setBusy] = useState(false);
  // FFS (Full & Final Settlement) status per employee; the FFS chip shows only people not settled yet
  const [ffsBy, setFfsBy] = useState<Map<string, { status: string; netPayable: number }>>(new Map());
  const [ffsOnly, setFfsOnly] = useState(false);

  async function load() {
    setLoading(true); setError("");
    try {
      const [r, f] = await Promise.all([apiClient.employees(), apiClient.ffsList().catch(() => ({ data: [] as { employeeCode: string; status: string; netPayable: number }[] }))]);
      setEmployees(r.data); setFfsBy(new Map(f.data.map((x) => [x.employeeCode, x])));
    }
    catch (e) { setError(e instanceof Error ? e.message : "Unable to load employees"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const byCode = useMemo(() => new Map(employees.map((e) => [s(e.employeeCode).toUpperCase(), e])), [employees]);
  const nameOf = (code: unknown) => { const m = byCode.get(s(code).toUpperCase()); return m ? `${m.name} (${m.employeeCode})` : s(code) || "—"; };
  const exits = useMemo(() => employees.filter((e) => e.status !== "ACTIVE" && !e.codePending), [employees]);
  const today = new Date().toISOString().slice(0, 10);
  const thisMonth = today.slice(0, 7);
  const threeAgo = (() => { const d = new Date(); d.setMonth(d.getMonth() - 3); return d.toISOString().slice(0, 10); })();
  const fy = fyStart();
  const inPeriod = (e: Employee, p: Period) => {
    const l = leftOf(e); if (p === "ALL") return true; if (!l) return false;
    if (p === "MONTH") return l.slice(0, 7) === thisMonth;
    if (p === "3M") return l >= threeAgo;
    return l >= fy;
  };
  const divisions = useMemo(() => Array.from(new Set(exits.map((e) => tc(s(e.division).trim())).filter(Boolean))).sort(), [exits]);
  const rows = useMemo(() => {
    const q = lc(search);
    return exits
      .filter((e) => inPeriod(e, period))
      .filter((e) => division === "ALL" || lc(e.division) === lc(division))
      .filter((e) => !ffsOnly || ffsBy.get(s(e.employeeCode))?.status !== "SETTLED")
      .filter((e) => !q || [e.employeeCode, e.name, e.designation, e.territory, e.division, e.phone, e.email].some((v) => lc(v).includes(q)))
      .sort((a, b) => (leftOf(b) || "").localeCompare(leftOf(a) || "") || s(a.name).localeCompare(s(b.name)));
  }, [exits, search, division, period, ffsOnly, ffsBy]); // eslint-disable-line react-hooks/exhaustive-deps

  const openCount = exits.filter((e) => !e.replacedByCode).length;
  async function exportExcel() {
    const XLSX = await import("xlsx");
    const data = rows.map((e) => ({
      "Employee Code": e.employeeCode, Name: e.name, Designation: e.designation, Division: e.division, HQ: e.territory,
      "Reporting Manager": nameOf(e.reportingManager), Mobile: e.phone ?? "", Email: e.email ?? "",
      "Date of Joining": showDate(e.joinDate), "Left Date": showDate(leftOf(e)), Service: service(e.joinDate, leftOf(e)),
      "Replaced By": e.replacedByCode ? nameOf(e.replacedByCode) : "Not filled"
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.length ? data : [{ Note: "No exits" }]), "Exit");
    XLSX.writeFile(wb, `Exit_List_${today}.xlsx`);
  }
  async function confirmResign() {
    if (!pick) return setError("Choose the employee.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(leftDate)) return setError("Choose the last working day.");
    setBusy(true); setError("");
    try {
      await apiClient.resignEmployee(s(pick.employeeCode), leftDate);
      setNotice(`${pick.name} (${pick.employeeCode}) marked as resigned. Login switched off; all data is kept.`);
      setResignOpen(false); setPick(null); setLeftDate(""); setRq("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to mark resigned"); }
    finally { setBusy(false); }
  }

  const chip = (active: boolean) => `px-3.5 py-1.5 rounded-full font-label-md text-label-md transition-colors ${active ? "bg-primary-container text-on-primary shadow-xs" : "bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface"}`;
  const stat = (label: string, value: number, icon: string, bar: string, note: string) => (
    <div className="relative bg-surface-container-lowest p-space-lg rounded-xl shadow-sm hover:shadow-md transition-all flex flex-col justify-between overflow-hidden">
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${bar}`}></div>
      <div className="flex items-start justify-between">
        <div className="flex flex-col">
          <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">{label}</span>
          <span className="font-metric-xl text-metric-xl text-on-surface mt-1">{value}</span>
        </div>
        <div className="w-10 h-10 rounded-lg bg-primary-fixed/40 flex items-center justify-center text-primary"><span className="material-symbols-outlined text-[22px]">{icon}</span></div>
      </div>
      <span className="font-body-sm text-body-sm text-on-surface-variant mt-space-md pt-space-xs">{note}</span>
    </div>
  );
  const activeMatches = employees.filter((e) => e.status === "ACTIVE" && !e.codePending && (!rq || lc(`${e.name} ${e.employeeCode}`).includes(lc(rq)))).slice(0, 8);

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface">
      <section className="flex flex-col gap-space-lg w-full mb-space-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-space-md">
          <div className="flex flex-col">
            <div className="flex items-center gap-space-xs mb-1">
              <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Employee Lifecycle</span>
            </div>
            <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">Exit</h1>
            <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">Employees who resigned or left. Their data stays saved as inactive. Click a name to see the exit details.</p>
          </div>
          <div className="flex flex-wrap items-center gap-space-sm">
            <button type="button" onClick={() => { setResignOpen(true); setError(""); }} className="flex items-center gap-space-xs px-space-md py-2 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg hover:brightness-105 transition-all shadow-sm">
              <span className="material-symbols-outlined text-[20px]">person_remove</span><span>Mark Resignation</span>
            </button>
            <button type="button" onClick={() => void exportExcel()} className="flex items-center gap-2 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-lg text-label-lg transition-colors">
              <span className="material-symbols-outlined text-[18px]">download</span><span>Export Excel</span>
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
          {stat("Total Exits", exits.length, "logout", "bg-error", "All resigned / inactive employees")}
          {stat("Left This Month", exits.filter((e) => inPeriod(e, "MONTH")).length, "event_busy", "bg-primary-container", new Date().toLocaleString("en-IN", { month: "long", year: "numeric" }))}
          {stat("This Financial Year", exits.filter((e) => inPeriod(e, "FY")).length, "calendar_month", "bg-tertiary", `Since ${showDate(fy)}`)}
          {stat("Position Not Filled", openCount, "person_search", "bg-secondary", `${exits.length - openCount} replaced with a new joiner`)}
        </div>
      </section>

      {notice && (
        <div className="flex justify-between gap-3 px-4 py-2 mb-space-md rounded-lg text-sm" style={{ background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" }}>
          <span>{notice}</span><button type="button" className="underline" onClick={() => setNotice("")}>Dismiss</button>
        </div>
      )}
      {error && !resignOpen && (
        <div className="flex justify-between gap-3 px-4 py-2 mb-space-md rounded-lg text-sm" style={{ background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b" }}>
          <span>{error}</span><button type="button" className="underline" onClick={() => setError("")}>Close</button>
        </div>
      )}

      <section className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm mb-space-md flex flex-col gap-space-md">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-space-md">
          <div className="relative flex-1 min-w-[280px]">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
            <input className="w-full h-11 pl-11 pr-4 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md placeholder-on-surface-variant/70 focus:outline-none focus:ring-2 focus:ring-primary-container"
              placeholder="Search by name, employee code, designation, HQ, mobile..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center gap-space-sm">
            <select value={division} onChange={(e) => setDivision(e.target.value)} className="h-10 w-56 px-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm">
              <option value="ALL">All Divisions</option>{divisions.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <button type="button" onClick={() => void load()} className="flex items-center gap-2 h-10 px-space-md rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface font-label-lg text-label-lg transition-colors">
              <span className="material-symbols-outlined text-[18px]">refresh</span><span>{loading ? "Refreshing..." : "Refresh"}</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-space-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {([["ALL", "All time"], ["MONTH", "This month"], ["3M", "Last 3 months"], ["FY", "This financial year"]] as const).map(([k, l]) => (
              <button key={k} type="button" onClick={() => setPeriod(k)} className={chip(period === k)}>{l}</button>
            ))}
            {/* FFS (Full & Final Settlement): show only people whose FFS is not settled yet */}
            <button type="button" onClick={() => setFfsOnly((v) => !v)} className="ml-1 px-3.5 py-1.5 rounded-full font-label-md text-label-md border transition-colors" style={ffsOnly ? { background: "#ea580c", borderColor: "#ea580c", color: "#fff" } : { borderColor: "#fdba74", color: "#ea580c" }} title="Show employees whose Full & Final Settlement is pending">FFS pending ({exits.filter((e) => ffsBy.get(s(e.employeeCode))?.status !== "SETTLED").length})</button>
          </div>
          <span className="hidden md:inline text-on-surface-variant font-label-md text-label-md">{rows.length} shown · Latest exit first</span>
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left text-on-surface">
            <thead className="bg-surface-container-low/70 text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider sticky top-0 z-10 backdrop-blur-md">
              <tr>
                {["Employee Code", "Name", "Designation", "Division", "HQ", "Reporting Manager", "Joined", "Left On", "Service", "Position", "FFS"].map((h, i) => (
                  <th key={h} className={`py-3.5 whitespace-nowrap ${i === 0 ? "pl-space-lg pr-space-md" : "px-space-md"}`} scope="col">{h}</th>
                ))}
                <th className="py-3.5 pr-space-lg pl-space-md text-right whitespace-nowrap" scope="col">View</th>
              </tr>
            </thead>
            <tbody className="text-body-md font-body-md">
              {loading && employees.length === 0 ? (
                <tr><td colSpan={12} className="px-6 py-8 text-center text-on-surface-variant">Loading...</td></tr>
              ) : rows.length === 0 ? (
                <tr><td colSpan={12} className="px-6 py-8 text-center text-on-surface-variant">No exits found.</td></tr>
              ) : rows.map((e) => (
                <tr key={e.id || s(e.employeeCode)} className="hover:bg-surface-container-low/50 transition-colors border-b border-surface-container-high last:border-b-0">
                  <td className="py-3.5 pl-space-lg pr-space-md whitespace-nowrap">
                    <span className="px-2 py-1 rounded font-label-md text-label-md bg-surface-container text-on-surface-variant font-mono">#{e.employeeCode}</span>
                  </td>
                  <td className="py-3.5 px-space-md">
                    <div className="flex items-center gap-space-md">
                      <div className="relative flex-shrink-0">
                        <div className="w-10 h-10 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center font-headline-md">{s(e.name).charAt(0).toUpperCase()}</div>
                        <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-surface-container-lowest bg-error"></span>
                      </div>
                      <div className="flex flex-col min-w-0">
                        <Link href={`/employees/${e.employeeCode}`} className="font-label-lg text-label-lg text-on-surface hover:text-primary transition-colors truncate">{e.name}</Link>
                        <span className="font-body-sm text-body-sm text-on-surface-variant truncate">{s(e.phone) || s(e.email) || "—"}</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-3.5 px-space-md whitespace-nowrap"><span className="font-label-lg text-label-lg text-on-surface">{e.designation || "N/A"}</span></td>
                  <td className="py-3.5 px-space-md whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md bg-primary-fixed text-on-primary-fixed-variant"><span className="w-1.5 h-1.5 rounded-full bg-primary"></span>{e.division || "N/A"}</span>
                  </td>
                  <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{s(e.territory) || "—"}</td>
                  <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{nameOf(e.reportingManager)}</td>
                  <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{showDate(e.joinDate)}</td>
                  <td className="py-3.5 px-space-md whitespace-nowrap">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md bg-error-container/50 text-error"><span className="w-1.5 h-1.5 rounded-full bg-error"></span>{showDate(leftOf(e))}</span>
                  </td>
                  <td className="py-3.5 px-space-md whitespace-nowrap text-sm">{service(e.joinDate, leftOf(e))}</td>
                  <td className="py-3.5 px-space-md whitespace-nowrap text-sm">
                    {e.replacedByCode
                      ? <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md bg-secondary-fixed/50 text-secondary"><span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>Filled · {nameOf(e.replacedByCode)}</span>
                      : <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md" style={{ background: "#fef3c7", color: "#92400e" }}><span className="w-1.5 h-1.5 rounded-full" style={{ background: "#d97706" }}></span>Not filled</span>}
                  </td>
                  <td className="py-3.5 px-space-md whitespace-nowrap text-sm">
                    {(() => {
                      const f = ffsBy.get(s(e.employeeCode));
                      const st = f?.status === "SETTLED" ? { t: `Settled · ₹${f.netPayable.toLocaleString("en-IN")}`, bg: "#dcfce7", fg: "#166534" } : f ? { t: `Draft · ₹${f.netPayable.toLocaleString("en-IN")}`, bg: "#ffedd5", fg: "#9a3412" } : { t: "Start FFS", bg: "#fff7ed", fg: "#ea580c" };
                      return <Link href={`/exit/ffs/${encodeURIComponent(s(e.employeeCode))}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label-md text-label-md hover:brightness-95" style={{ background: st.bg, color: st.fg }}>{st.t}<span className="material-symbols-outlined text-[14px]">chevron_right</span></Link>;
                    })()}
                  </td>
                  <td className="py-3.5 pr-space-lg pl-space-md text-right whitespace-nowrap">
                    <Link href={`/employees/${e.employeeCode}`} className="inline-flex p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors" title="View exit details">
                      <span className="material-symbols-outlined text-[18px]">visibility</span>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {resignOpen && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">Mark Resignation</h2>
              <button type="button" onClick={() => setResignOpen(false)} className="text-gray-400 hover:text-gray-700 text-xl leading-none" aria-label="Close">×</button>
            </div>
            <div className="px-6 py-5 flex flex-col gap-3">
              <p className="text-sm text-gray-500">The employee becomes inactive and their login is switched off. All their data stays saved.</p>
              <label className="text-sm font-medium text-gray-600">Employee
                {pick ? (
                  <div className="mt-1 flex items-center justify-between h-10 px-3 rounded-md border border-gray-300 text-sm">
                    <span>{pick.name} ({pick.employeeCode}) · {pick.designation}</span>
                    <button type="button" className="text-xs underline text-gray-500" onClick={() => setPick(null)}>Change</button>
                  </div>
                ) : (
                  <>
                    <input autoFocus value={rq} onChange={(e) => setRq(e.target.value)} placeholder="Type name or code..." className="mt-1 w-full h-10 px-3 rounded-md border border-gray-300 text-sm focus:outline-none focus:border-orange-500" />
                    {rq && (
                      <div className="mt-1 border border-gray-200 rounded-md" style={{ padding: "4px 0" }}>
                        {activeMatches.length === 0 ? <div className="px-3 py-2 text-sm text-gray-400">No active employee found</div> : activeMatches.map((e) => (
                          <button key={s(e.employeeCode)} type="button" className="block w-full text-left px-3 py-1.5 text-[13px] hover:bg-gray-100" onClick={() => { setPick(e); setRq(""); }}>{e.name} ({e.employeeCode}) · {e.designation}</button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </label>
              <label className="text-sm font-medium text-gray-600">Last working day
                <input type="date" max={today} value={leftDate} onChange={(e) => setLeftDate(e.target.value)} className="mt-1 w-full h-10 px-3 rounded-md border border-gray-300 text-sm" />
              </label>
              {error ? <div className="text-sm" style={{ color: "#b91c1c" }}>{error}</div> : null}
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" className="h-10 px-4 rounded-md text-sm font-semibold border border-gray-300" onClick={() => setResignOpen(false)}>Cancel</button>
                <button type="button" disabled={busy} className="h-10 px-4 rounded-md text-sm font-semibold text-white disabled:opacity-60" style={{ background: "#dc2626" }} onClick={() => void confirmResign()}>{busy ? "Saving..." : "Mark Resigned"}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
