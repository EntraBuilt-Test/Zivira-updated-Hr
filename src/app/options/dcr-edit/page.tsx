"use client";

// Dec 2026 -- HR Options > DCR Edit (same as Admin > Options > Update/Delete > DCR Edit).
// Field Force + Month + Year + Go, then Edit a DCR: visit date, work type, hospital / clinic, notes,
// check-in / out time, prescription interest, follow-up. Saves the REAL DCR (PATCH /company/dcrs/:id);
// the backend tells the rep and their manager what changed.
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient } from "@/lib/api-client";
import { OptionsNav } from "@/components/OptionsNav";
import { Modal, Field, EmployeeSelect, SearchBox, Empty, cls, errMsg, matches, FULL_MONTHS } from "@/components/payroll-ui";

const WORK_TYPES = ["Field Work", "Holiday", "Weekly Off", "Transit", "Meeting"] as const;
const INTEREST = ["HIGH", "MEDIUM", "LOW", "NONE"] as const;
type Dcr = Record<string, unknown> & { id: string };
type Draft = { workType: string; visitDate: string; hospitalClinic: string; notes: string; checkInTime: string; checkOutTime: string; followUpRequired: boolean; followUpDate: string; prescriptionInterest: string };

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const d10 = (v: unknown) => { const d = new Date(s(v)); return s(v) && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : ""; };
const dmy = (v: unknown) => { const d = d10(v); return d ? `${d.slice(8, 10)}-${d.slice(5, 7)}-${d.slice(0, 4)}` : "—"; };
const toDraft = (r: Dcr): Draft => ({
  workType: s(r.workType) || "Field Work", visitDate: d10(r.visitDate), hospitalClinic: s(r.hospitalClinic), notes: s(r.notes),
  checkInTime: s(r.checkInTime), checkOutTime: s(r.checkOutTime), followUpRequired: Boolean(r.followUpRequired), followUpDate: d10(r.followUpDate), prescriptionInterest: s(r.prescriptionInterest),
});
const doctorOf = (r: Dcr) => { const d = r.doctorId as Record<string, unknown> | null | undefined; return d && typeof d === "object" ? s(d.name || d.doctorName) : ""; };

export default function DcrEditPage() {
  const now = new Date();
  const [code, setCode] = useState("");
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [rows, setRows] = useState<Dcr[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<Dcr | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  async function go() {
    setLoading(true);
    try {
      const r = await apiClient.hrDcrs({ employeeCode: code || undefined, month: `${year}-${String(month).padStart(2, "0")}` });
      setRows((r.data as Dcr[]).sort((a, b) => d10(b.visitDate).localeCompare(d10(a.visitDate))));
    } catch (e) { toast.error(errMsg(e, "Failed to load DCRs")); setRows([]); }
    finally { setLoading(false); }
  }
  const list = useMemo(() => (rows ?? []).filter((r) => matches(q, r.employeeCodeName, r.employeeCode, doctorOf(r), r.hospitalClinic, r.workType, r.status)), [rows, q]);

  async function save() {
    if (!edit || !draft) return;
    setSaving(true);
    try {
      const r = await apiClient.hrUpdateDcr(edit.id, {
        workType: draft.workType, visitDate: draft.visitDate || undefined, hospitalClinic: draft.hospitalClinic || null, notes: draft.notes || null,
        checkInTime: draft.checkInTime || null, checkOutTime: draft.checkOutTime || null, followUpRequired: draft.followUpRequired,
        followUpDate: draft.followUpRequired && draft.followUpDate ? draft.followUpDate : null, prescriptionInterest: draft.prescriptionInterest || null,
      });
      setRows((p) => (p ?? []).map((x) => (x.id === edit.id ? { ...x, ...(r.data as Dcr) } : x)));
      toast.success("DCR updated. The rep and their manager are notified.");
      setEdit(null); setDraft(null);
    } catch (e) { toast.error(errMsg(e, "Failed to update DCR")); }
    finally { setSaving(false); }
  }

  const years = Array.from({ length: 6 }, (_, i) => now.getFullYear() - 3 + i);
  const statusPill = (st: string) => {
    const u = st.toUpperCase();
    const [bg, fg] = u === "APPROVED" ? ["#dcfce7", "#166534"] : u === "REJECTED" ? ["#fee2e2", "#991b1b"] : u === "SUBMITTED" ? ["#dbeafe", "#1e40af"] : ["#f1f5f9", "#475569"];
    return <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: bg, color: fg }}>{st || "—"}</span>;
  };

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Options · Update / Delete</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">DCR Edit</h1>
        <p className="text-on-surface-variant mt-0.5">Find a DCR and correct it. The change is saved on the real DCR, and the rep and their manager are told what changed.</p>
      </section>
      <OptionsNav />

      <section className={`${cls.card} p-space-md flex flex-col xl:flex-row xl:items-end gap-space-md`}>
        <div className="flex-1 min-w-[260px]"><Field label="Field Force Name"><div className="flex gap-2"><div className="flex-1"><EmployeeSelect value={code} onChange={setCode} /></div>{code && <button type="button" className={cls.btn} onClick={() => setCode("")}>All</button>}</div></Field></div>
        <Field label="Month"><select value={month} onChange={(e) => setMonth(Number(e.target.value))} className={cls.input}>{FULL_MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></Field>
        <Field label="Year"><select value={year} onChange={(e) => setYear(Number(e.target.value))} className={cls.input}>{years.map((y) => <option key={y}>{y}</option>)}</select></Field>
        <button type="button" onClick={() => void go()} disabled={loading} className={`${cls.primary} h-11 px-6`}><span className="material-symbols-outlined text-[20px]">search</span>{loading ? "Searching…" : "Go"}</button>
      </section>

      {rows && (
        <section className={`${cls.card} overflow-hidden`}>
          <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
            <SearchBox value={q} onChange={setQ} placeholder="Search name, doctor, hospital…" />
            <div className="text-sm text-on-surface-variant">{rows.length} DCR(s){rows.length >= 200 ? " (first 200 - pick a field force to narrow)" : ""}</div>
          </div>
          {list.length === 0 ? <Empty text="No Records Found" /> : (
            <div className="overflow-auto max-h-[65vh]">
              <table className="w-full text-left">
                <thead className={cls.thead}><tr>
                  <th className={cls.th}>Field Force</th><th className={cls.th}>DCR Date</th><th className={cls.th}>Doctor</th><th className={cls.th}>Hospital / Clinic</th>
                  <th className={cls.th}>Work Type</th><th className={cls.th}>Status</th><th className={cls.th}></th>
                </tr></thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} className={cls.tr}>
                      <td className={cls.td}><div className="font-semibold">{s(r.employeeCodeName) || s(r.employeeCode)}</div><div className="text-[12px] text-on-surface-variant">#{s(r.employeeCode)}</div></td>
                      <td className={cls.td}>{dmy(r.visitDate)}</td>
                      <td className={cls.td}>{doctorOf(r) || "—"}</td>
                      <td className={cls.td}>{s(r.hospitalClinic) || "—"}</td>
                      <td className={cls.td}>{s(r.workType) || "Field Work"}</td>
                      <td className={cls.td}>{statusPill(s(r.status))}</td>
                      <td className={cls.td}><button type="button" onClick={() => { setEdit(r); setDraft(toDraft(r)); }} className="flex items-center gap-1 text-sm font-semibold" style={{ color: "#ea580c" }}><span className="material-symbols-outlined text-[16px]">edit</span>Edit</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {edit && draft && (
        <Modal title={`Edit DCR · ${s(edit.employeeCodeName) || s(edit.employeeCode)} · ${dmy(edit.visitDate)}`} onClose={() => { setEdit(null); setDraft(null); }}
          footer={<><button type="button" className={cls.btn} onClick={() => { setEdit(null); setDraft(null); }}>Cancel</button><button type="button" className={cls.primary} disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save Changes"}</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Visit Date"><input type="date" value={draft.visitDate} onChange={(e) => setDraft({ ...draft, visitDate: e.target.value })} className={cls.input} /></Field>
            <Field label="Work Type"><select value={draft.workType} onChange={(e) => setDraft({ ...draft, workType: e.target.value })} className={cls.input}>{WORK_TYPES.map((w) => <option key={w}>{w}</option>)}</select></Field>
          </div>
          <Field label="Hospital / Clinic"><input value={draft.hospitalClinic} onChange={(e) => setDraft({ ...draft, hospitalClinic: e.target.value })} className={cls.input} /></Field>
          <Field label="Notes"><textarea value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={3} className={`${cls.input} h-auto py-2`} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Check-In Time"><input type="time" value={draft.checkInTime} onChange={(e) => setDraft({ ...draft, checkInTime: e.target.value })} className={cls.input} /></Field>
            <Field label="Check-Out Time"><input type="time" value={draft.checkOutTime} onChange={(e) => setDraft({ ...draft, checkOutTime: e.target.value })} className={cls.input} /></Field>
          </div>
          <Field label="Prescription Interest"><select value={draft.prescriptionInterest} onChange={(e) => setDraft({ ...draft, prescriptionInterest: e.target.value })} className={cls.input}><option value="">Not set</option>{INTEREST.map((p) => <option key={p}>{p}</option>)}</select></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.followUpRequired} onChange={(e) => setDraft({ ...draft, followUpRequired: e.target.checked })} />Follow-Up Required</label>
          {draft.followUpRequired && <Field label="Follow-Up Date"><input type="date" value={draft.followUpDate} onChange={(e) => setDraft({ ...draft, followUpDate: e.target.value })} className={cls.input} /></Field>}
        </Modal>
      )}
    </div>
  );
}
