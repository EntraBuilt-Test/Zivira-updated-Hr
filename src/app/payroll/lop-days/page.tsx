"use client";

// Dec 2026 -- Payroll Inputs > Employee LOP Days (greytHR style).
// Automatic LOP = ABSENT attendance + approved Loss of Pay leave + paid leave beyond eligibility.
// HR can correct the days for a person; the correction is used when payroll is processed (a draft row updates at once).
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type LopRow } from "@/lib/api-client";
import { PayrollFrame, Modal, Field, SearchBox, StatusPill, Empty, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet } from "@/components/payroll-ui";

export default function LopDaysPage() {
  const [month, setMonth] = useState(thisMonth());
  const [rows, setRows] = useState<LopRow[]>([]);
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [onlyLop, setOnlyLop] = useState(true);
  const [edit, setEdit] = useState<LopRow | null>(null);
  const [days, setDays] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    try { const r = await apiClient.payrollLopDays(m); setRows(r.data.rows); setLocked(r.data.locked); }
    catch (e) { toast.error(errMsg(e)); setRows([]); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);

  const list = useMemo(() => rows.filter((r) => (!onlyLop || r.final > 0 || r.override || r.auto > 0) && matches(q, r.name, r.employeeCode, r.territory)), [rows, q, onlyLop]);
  const totals = useMemo(() => ({ people: rows.filter((r) => r.final > 0).length, days: rows.reduce((s, r) => s + r.final, 0), corrected: rows.filter((r) => r.override).length }), [rows]);

  function open(r: LopRow) { setEdit(r); setDays(String(r.final)); setReason(r.override?.reason ?? ""); }
  async function save(clear = false) {
    if (!edit) return;
    const d = clear ? null : Number(days);
    if (!clear && (!Number.isFinite(d) || (d as number) < 0 || (d as number) > 31)) { toast.error("Enter days between 0 and 31"); return; }
    setSaving(true);
    try { await apiClient.setPayrollLopDays(month, edit.employeeCode, d, reason || undefined); toast.success(clear ? "Back to automatic LOP." : "LOP days saved."); setEdit(null); await load(month); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setSaving(false); }
  }

  return (
    <PayrollFrame title="Employee LOP Days" crumb="Employee LOP Days" month={month} onMonth={setMonth}
      help={<>Loss of Pay days for <strong>{monthLabel(month)}</strong>. <strong>Automatic</strong> = days marked Absent + approved Loss of Pay leave + CL / PL / SL taken beyond the leave eligibility. Click <strong>Edit</strong> to correct a person&apos;s days - the corrected number is used when payroll is processed.</>}
      actions={<button type="button" className={cls.btn} onClick={() => void exportSheet(`LOP_Days_${month}`, `Employee LOP Days - ${monthLabel(month)}`, ["Employee No", "Name", "Designation", "HQ", "Absent", "LOP Leave", "Beyond Leave Balance", "Automatic", "Corrected", "Final LOP Days", "Reason"], list.map((r) => [r.employeeCode, r.name, r.designation, r.territory, r.absent, r.lwpLeave, r.overBalance, r.auto, r.override ? r.override.days : null, r.final, r.override?.reason ?? ""]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
        {[["Employees with LOP", totals.people], ["Total LOP days", totals.days], ["Corrected by HR", totals.corrected]].map(([l, v]) => (
          <div key={String(l)} className={`${cls.card} p-space-md`}><div className="text-sm text-on-surface-variant">{l}</div><div className="text-2xl font-bold mt-1">{v}</div></div>
        ))}
      </div>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <div className="flex items-center gap-3"><SearchBox value={q} onChange={setQ} /><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyLop} onChange={(e) => setOnlyLop(e.target.checked)} />Only employees with LOP</label></div>
          {locked && <span className="text-sm font-semibold" style={{ color: "#b91c1c" }}>Payroll for this month is locked - changes are not allowed.</span>}
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text={onlyLop ? `No LOP days in ${monthLabel(month)}.` : "No employees."} /> : (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr>
                <th className={cls.th}>Employee</th><th className={cls.th}>HQ</th>
                <th className={`${cls.th} text-right`}>Absent</th><th className={`${cls.th} text-right`}>LOP Leave</th><th className={`${cls.th} text-right`}>Beyond Balance</th>
                <th className={`${cls.th} text-right`}>Automatic</th><th className={`${cls.th} text-right`}>Final LOP</th><th className={cls.th}>Payroll</th><th className={cls.th}></th>
              </tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.employeeCode} className={cls.tr}>
                    <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode} · {r.designation}</div></td>
                    <td className={cls.td}>{r.territory || "—"}</td>
                    <td className={cls.num}>{r.absent || "–"}</td><td className={cls.num}>{r.lwpLeave || "–"}</td><td className={cls.num}>{r.overBalance || "–"}</td>
                    <td className={cls.num}>{r.auto}</td>
                    <td className={cls.num}><span className="font-bold" style={{ color: r.final ? "#b91c1c" : "#94a3b8" }}>{r.final}</span>{r.override && <div className="text-[11px] font-semibold" style={{ color: "#ea580c" }}>corrected</div>}</td>
                    <td className={cls.td}>{r.stopped ? <StatusPill status="Stopped" /> : r.run ? <div className="flex flex-col gap-0.5"><StatusPill status={r.run.status} /><span className="text-[11px] text-on-surface-variant">{r.run.lwpDays} day(s) · -{inr(r.run.lwpDeduction)}</span></div> : <span className="text-[12px] text-on-surface-variant">Not processed</span>}</td>
                    <td className={cls.td}>{!locked && (!r.run || r.run.status === "DRAFT") && <button type="button" onClick={() => open(r)} className="text-sm font-semibold" style={{ color: "#ea580c" }}>Edit</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {edit && (
        <Modal title={`LOP days · ${edit.name}`} onClose={() => setEdit(null)}
          footer={<>
            {edit.override && <button type="button" className={cls.btn} disabled={saving} onClick={() => void save(true)}>Use automatic ({edit.auto})</button>}
            <button type="button" className={cls.btn} onClick={() => setEdit(null)}>Cancel</button>
            <button type="button" className={cls.primary} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</button>
          </>}>
          <div className="text-sm text-on-surface-variant">Automatic for {monthLabel(month)}: {edit.absent} absent + {edit.lwpLeave} Loss of Pay leave + {edit.overBalance} beyond leave balance = <strong>{edit.auto}</strong> day(s).</div>
          <Field label="LOP days"><input value={days} onChange={(e) => setDays(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" className={cls.input} /></Field>
          <Field label="Reason"><input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. attendance correction" className={cls.input} /></Field>
        </Modal>
      )}
    </PayrollFrame>
  );
}
