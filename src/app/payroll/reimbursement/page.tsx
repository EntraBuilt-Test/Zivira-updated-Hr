"use client";

// Dec 2026 -- Payroll Inputs > Reimbursement (greytHR style): approved claims (fuel, mobile, medical,
// travel ...) paid with a payroll month. Added to net pay, not part of gross (no PF / ESI / PT on it).
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Reimbursement } from "@/lib/api-client";
import { PayrollFrame, Modal, Field, SearchBox, StatusPill, Empty, EmployeeSelect, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet, dmy } from "@/components/payroll-ui";
import { Dropdown } from "@/components/Dropdown";

const CATEGORIES = ["Fuel / Conveyance", "Mobile / Internet", "Medical", "Travel", "Food", "Other"];

export default function ReimbursementPage() {
  const [month, setMonth] = useState(thisMonth());
  const [rows, setRows] = useState<Reimbursement[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [add, setAdd] = useState(false);
  const [form, setForm] = useState({ employeeCode: "", category: CATEGORIES[0], amount: "", note: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    try { setRows((await apiClient.reimbursements(m)).data); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);
  const list = useMemo(() => rows.filter((r) => matches(q, r.name, r.employeeCode, r.territory, r.category, r.note)), [rows, q]);
  const byCat = useMemo(() => CATEGORIES.map((c) => [c, rows.filter((r) => r.category === c).reduce((s, r) => s + r.amount, 0)] as const).filter(([, v]) => v > 0), [rows]);

  async function create() {
    const amount = Number(form.amount);
    if (!form.employeeCode || !(amount > 0)) { toast.error("Choose the employee and enter the amount"); return; }
    setBusy(true);
    try { await apiClient.createReimbursement({ employeeCode: form.employeeCode, month, category: form.category, amount, note: form.note || undefined }); toast.success("Reimbursement added. Process payroll to pay it."); setAdd(false); setForm({ employeeCode: "", category: CATEGORIES[0], amount: "", note: "" }); await load(month); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  async function remove(r: Reimbursement) {
    if (!confirm(`Delete ${r.category} reimbursement of ${inr(r.amount)} for ${r.name}?`)) return;
    try { await apiClient.deleteReimbursement(r.id); toast.success("Deleted."); await load(month); } catch (e) { toast.error(errMsg(e)); }
  }

  return (
    <PayrollFrame title="Reimbursement" crumb="Reimbursement" month={month} onMonth={setMonth}
      help={<>Approved claims paid with <strong>{monthLabel(month)}</strong> salary. The amount is added to <strong>net pay</strong> (it is not salary, so no PF / ESI / PT is taken on it). After adding, click <strong>Process Payroll</strong> in Overview.</>}
      actions={<>
        <button type="button" className={cls.btn} onClick={() => void exportSheet(`Reimbursements_${month}`, `Reimbursements - ${monthLabel(month)}`, ["Employee No", "Name", "HQ", "Category", "Amount", "Note", "Status"], list.map((r) => [r.employeeCode, r.name, r.territory, r.category, r.amount, r.note ?? "", r.status]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>
        <button type="button" className={cls.primary} onClick={() => setAdd(true)}><span className="material-symbols-outlined text-[18px]">add</span>Add Claim</button>
      </>}>
      {byCat.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-space-md">
          {byCat.map(([c, v]) => <div key={c} className={`${cls.card} p-space-md`}><div className="text-sm text-on-surface-variant">{c}</div><div className="text-xl font-bold mt-1">{inr(v)}</div></div>)}
        </div>
      )}
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <SearchBox value={q} onChange={setQ} />
          <div className="text-sm text-on-surface-variant">{rows.length} claim(s) · total <strong>{inr(rows.reduce((s, r) => s + r.amount, 0))}</strong></div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text={`No reimbursements for ${monthLabel(month)}.`} /> : (
          <table className="w-full text-left">
            <thead className={cls.thead}><tr><th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={cls.th}>Category</th><th className={`${cls.th} text-right`}>Amount</th><th className={cls.th}>Note</th><th className={cls.th}>Added</th><th className={cls.th}>Status</th><th className={cls.th}></th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={cls.tr}>
                  <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode}</div></td>
                  <td className={cls.td}>{r.territory || "—"}</td><td className={cls.td}>{r.category}</td>
                  <td className={cls.num}><strong>{inr(r.amount)}</strong></td>
                  <td className={cls.td}>{r.note || "—"}</td><td className={cls.td}>{dmy(r.createdAt)}{r.createdBy ? ` · ${r.createdBy}` : ""}</td>
                  <td className={cls.td}><StatusPill status={r.status} /></td>
                  <td className={cls.td}>{r.status === "APPROVED" && <button type="button" onClick={() => void remove(r)} className="text-sm font-semibold text-red-600">Delete</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {add && (
        <Modal title={`Add Reimbursement · ${monthLabel(month)}`} onClose={() => setAdd(false)} footer={<><button type="button" className={cls.btn} onClick={() => setAdd(false)}>Cancel</button><button type="button" className={cls.primary} disabled={busy} onClick={() => void create()}>{busy ? "Saving…" : "Save"}</button></>}>
          <Field label="Employee"><EmployeeSelect value={form.employeeCode} onChange={(c) => setForm({ ...form, employeeCode: c })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category"><Dropdown value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={cls.input}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Dropdown></Field>
            <Field label="Amount (₹)"><input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.]/g, "") })} className={cls.input} /></Field>
          </div>
          <Field label="Note"><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. bill no. / trip" className={cls.input} /></Field>
        </Modal>
      )}
    </PayrollFrame>
  );
}
