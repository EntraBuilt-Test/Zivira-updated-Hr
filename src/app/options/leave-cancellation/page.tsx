"use client";

// Dec 2026 -- HR Options > Leave Cancellation (After Approval), same as Admin > Options > Update/Delete.
// Applied Year / Month / Field Force + Go; tick approved leaves and Cancel Leave with a reason.
// Cancels the REAL leave application (backend: masters PUT leaveCancellation -> status CANCELLED, who / when / why,
// history and notifications) - it then stops counting in leave balance and payroll LOP.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Employee } from "@/lib/api-client";
import { OptionsNav } from "@/components/OptionsNav";
import { Modal, Field, SearchBox, Empty, cls, errMsg, matches, FULL_MONTHS } from "@/components/payroll-ui";
import { Dropdown } from "@/components/Dropdown";

type Row = Record<string, unknown> & { id: string };
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const d10 = (v: unknown) => { const d = new Date(s(v)); return s(v) && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : ""; };
const dmy = (v: unknown) => { const d = d10(v); return d ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : s(v) || "—"; };

export default function LeaveCancellationPage() {
  const now = new Date();
  const [emps, setEmps] = useState<Employee[]>([]);
  const [year, setYear] = useState(String(now.getFullYear()));
  const [month, setMonth] = useState("");
  const [name, setName] = useState("");
  const [all, setAll] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [askConfirm, setAskConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => { apiClient.employees().then((r) => setEmps(r.data)).catch(() => setEmps([])); }, []);
  const byName = useMemo(() => new Map(emps.map((e) => [s(e.name).trim().toLowerCase(), e])), [emps]);
  const names = useMemo(() => Array.from(new Set(emps.filter((e) => e.status === "ACTIVE").map((e) => s(e.name)))).sort(), [emps]);
  const empOf = (r: Row) => byName.get(s(r.fieldForceName).trim().toLowerCase());

  async function go() {
    setLoading(true); setSel(new Set());
    try { setAll((await apiClient.leaveCancellationRows()).data as Row[]); }
    catch (e) { toast.error(errMsg(e, "Failed to load")); setAll([]); }
    finally { setLoading(false); }
  }
  // only leaves the reporting manager APPROVED and still standing (cancelled ones are not shown)
  const rows = useMemo(() => (all ?? []).filter((r) => {
    if (s(r.status || "Active") === "Cancelled") return false;
    const a = d10(r.leaveAppliedDate) || d10(r.fromDate);
    if (year && a.slice(0, 4) !== year) return false;
    if (month && Number(a.slice(5, 7)) !== Number(month)) return false;
    if (name && s(r.fieldForceName).trim().toLowerCase() !== name.trim().toLowerCase()) return false;
    const e = empOf(r);
    return matches(q, r.fieldForceName, e?.employeeCode, e?.territory, r.approvedBy);
  }).sort((a, b) => (d10(b.fromDate)).localeCompare(d10(a.fromDate))), [all, year, month, name, q, byName]); // eslint-disable-line react-hooks/exhaustive-deps
  const allSel = rows.length > 0 && rows.every((r) => sel.has(r.id));

  async function cancel() {
    setBusy(true);
    let ok = 0; const bad: string[] = [];
    for (const id of sel) {
      try { await apiClient.cancelLeaveRow(id, "Cancelled by HR"); ok++; }
      catch (e) { const r = (all ?? []).find((x) => x.id === id); bad.push(`${s(r?.fieldForceName)}: ${errMsg(e)}`); }
    }
    if (ok) toast.success(`${ok} leave(s) cancelled.`);
    if (bad.length) toast.error(bad.join("\n"));
    setBusy(false); setAskConfirm(false); await go();
  }

  const years = Array.from({ length: 6 }, (_, i) => String(now.getFullYear() - 4 + i));
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Options · Update / Delete</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">Leave Cancellation (After Approval)</h1>
        <p className="text-on-surface-variant mt-0.5">Only leave the reporting manager has approved is shown here. Cancel it and it becomes Cancelled in every app and no longer counts in the leave balance or payroll.</p>
      </section>
      <OptionsNav />

      <section className={`${cls.card} p-space-md flex flex-col xl:flex-row xl:items-end gap-space-md`}>
        <Field label="Applied Year"><Dropdown value={year} onChange={(e) => setYear(e.target.value)} className={cls.input}><option value="">All Years</option>{years.map((y) => <option key={y}>{y}</option>)}</Dropdown></Field>
        <Field label="Applied Month"><Dropdown value={month} onChange={(e) => setMonth(e.target.value)} className={cls.input}><option value="">All Months</option>{FULL_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Dropdown></Field>
        <div className="flex-1 min-w-[240px]"><Field label="Field Force Name"><Dropdown value={name} onChange={(e) => setName(e.target.value)} className={`${cls.input} w-full`}><option value="">All</option>{names.map((n) => <option key={n}>{n}</option>)}</Dropdown></Field></div>
        <button type="button" onClick={() => void go()} disabled={loading} className={`${cls.primary} h-11 px-6`}><span className="material-symbols-outlined text-[20px]">search</span>{loading ? "Searching…" : "Go"}</button>
      </section>

      {all && (
        <section className={`${cls.card} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
            <SearchBox value={q} onChange={setQ} />
            <div className="flex items-center gap-3">
              <span className="text-sm text-on-surface-variant">{rows.length} approved leave(s)</span>
              <button type="button" disabled={!sel.size} onClick={() => setAskConfirm(true)} className="h-10 px-4 rounded-lg font-semibold text-white disabled:opacity-50 flex items-center gap-1.5" style={{ background: "#dc2626" }}><span className="material-symbols-outlined text-[18px]">event_busy</span>Cancel Leave{sel.size ? ` (${sel.size})` : ""}</button>
            </div>
          </div>
          {rows.length === 0 ? <Empty text="No approved leave found" /> : (
            <div className="overflow-auto max-h-[65vh]">
              <table className="w-full text-left">
                <thead className={cls.thead}><tr>
                  <th className={cls.th}><label className="flex items-center gap-1.5"><input type="checkbox" checked={allSel} disabled={!rows.length} onChange={() => setSel(allSel ? new Set() : new Set(rows.map((r) => r.id)))} />All</label></th>
                  <th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={cls.th}>Designation</th><th className={cls.th}>Applied</th>
                  <th className={cls.th}>From</th><th className={cls.th}>To</th><th className={`${cls.th} text-right`}>Days</th><th className={cls.th}>Approved By</th>
                </tr></thead>
                <tbody>
                  {rows.map((r) => {
                    const e = empOf(r);
                    return (
                      <tr key={r.id} className={cls.tr}>
                        <td className={cls.td}><input type="checkbox" checked={sel.has(r.id)} onChange={() => setSel((p) => { const n = new Set(p); if (n.has(r.id)) n.delete(r.id); else n.add(r.id); return n; })} /></td>
                        <td className={cls.td}><div className="font-semibold">{s(r.fieldForceName)}</div><div className="text-[12px] text-on-surface-variant">#{s(e?.employeeCode ?? r.employeeId) || "—"}</div></td>
                        <td className={cls.td}>{s(e?.territory ?? r.hq) || "—"}</td>
                        <td className={cls.td}>{s(e?.designation ?? r.designation) || "—"}</td>
                        <td className={cls.td}>{dmy(r.leaveAppliedDate)}</td>
                        <td className={cls.td}>{dmy(r.fromDate)}</td>
                        <td className={cls.td}>{dmy(r.toDate)}</td>
                        <td className={cls.num}>{s(r.noOfDays) || "—"}</td>
                        <td className={cls.td}>{s(r.approvedBy) || "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {askConfirm && (
        <Modal title={`Cancel ${sel.size} approved leave(s)?`} onClose={() => setAskConfirm(false)}
          footer={<><button type="button" className={cls.btn} onClick={() => setAskConfirm(false)}>Back</button><button type="button" disabled={busy} onClick={() => void cancel()} className="h-10 px-4 rounded-lg font-semibold text-white disabled:opacity-50" style={{ background: "#dc2626" }}>{busy ? "Cancelling…" : "Cancel Leave"}</button></>}>
          <p className="text-sm text-on-surface-variant">The leave becomes <strong>Cancelled</strong> in every app and stops counting in the leave balance and payroll. The employee and manager are notified. It will no longer show in this list.</p>
        </Modal>
      )}
    </div>
  );
}
