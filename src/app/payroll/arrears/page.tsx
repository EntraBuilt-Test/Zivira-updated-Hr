"use client";

// Dec 2026 -- Payroll Inputs > Arrears (greytHR style): one-off amounts added to (or, if negative,
// taken from) an employee's pay in a chosen payroll month - e.g. a back-dated salary revision.
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient } from "@/lib/api-client";
import { PayrollFrame, Modal, Field, SearchBox, StatusPill, Empty, EmployeeSelect, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet, dmy } from "@/components/payroll-ui";

type Row = Awaited<ReturnType<typeof apiClient.payrollArrears>>["data"][number];

export default function ArrearsPage() {
  const [month, setMonth] = useState(thisMonth());
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [add, setAdd] = useState(false);
  const [form, setForm] = useState({ employeeCode: "", amount: "", reason: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    try { setRows((await apiClient.payrollArrears(m)).data); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);
  const list = useMemo(() => rows.filter((r) => matches(q, r.name, r.employeeCode, r.territory, r.reason)), [rows, q]);

  async function create() {
    const amount = Number(form.amount);
    if (!form.employeeCode || !amount) { toast.error("Choose the employee and enter the amount"); return; }
    setBusy(true);
    try { await apiClient.createArrear({ employeeCode: form.employeeCode, month, amount, reason: form.reason || undefined }); toast.success("Arrear added. Process payroll to include it."); setAdd(false); setForm({ employeeCode: "", amount: "", reason: "" }); await load(month); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  async function remove(r: Row) {
    if (!confirm(`Delete the arrear of ${inr(r.amount)} for ${r.name}?`)) return;
    try { await apiClient.deleteArrear(r.id); toast.success("Deleted."); await load(month); } catch (e) { toast.error(errMsg(e)); }
  }

  return (
    <PayrollFrame title="Arrears" crumb="Arrears" month={month} onMonth={setMonth}
      help={<>One-off amounts paid with <strong>{monthLabel(month)}</strong> salary (for example the difference after a back-dated salary revision). A negative amount is recovered. After adding, click <strong>Process Payroll</strong> in Overview - draft rows pick up new arrears.</>}
      actions={<>
        <button type="button" className={cls.btn} onClick={() => void exportSheet(`Arrears_${month}`, `Arrears - ${monthLabel(month)}`, ["Employee No", "Name", "HQ", "Amount", "Reason", "Status"], list.map((r) => [r.employeeCode, r.name, r.territory, r.amount, r.reason ?? "", r.status]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>
        <button type="button" className={cls.primary} onClick={() => setAdd(true)}><span className="material-symbols-outlined text-[18px]">add</span>Add Arrear</button>
      </>}>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <SearchBox value={q} onChange={setQ} />
          <div className="text-sm text-on-surface-variant">{rows.length} arrear(s) · total <strong>{inr(rows.reduce((s, r) => s + r.amount, 0))}</strong></div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text={`No arrears for ${monthLabel(month)}.`} /> : (
          <table className="w-full text-left">
            <thead className={cls.thead}><tr><th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={`${cls.th} text-right`}>Amount</th><th className={cls.th}>Reason</th><th className={cls.th}>Added</th><th className={cls.th}>Status</th><th className={cls.th}></th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id} className={cls.tr}>
                  <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode}</div></td>
                  <td className={cls.td}>{r.territory || "—"}</td>
                  <td className={cls.num}><strong style={{ color: r.amount < 0 ? "#b91c1c" : "#047857" }}>{inr(r.amount)}</strong></td>
                  <td className={cls.td}>{r.reason || "—"}</td><td className={cls.td}>{dmy(r.createdAt)}</td>
                  <td className={cls.td}><StatusPill status={r.status} /></td>
                  <td className={cls.td}>{r.status === "PENDING" && <button type="button" onClick={() => void remove(r)} className="text-sm font-semibold text-red-600">Delete</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {add && (
        <Modal title={`Add Arrear · ${monthLabel(month)}`} onClose={() => setAdd(false)} footer={<><button type="button" className={cls.btn} onClick={() => setAdd(false)}>Cancel</button><button type="button" className={cls.primary} disabled={busy} onClick={() => void create()}>{busy ? "Saving…" : "Save"}</button></>}>
          <Field label="Employee"><EmployeeSelect value={form.employeeCode} onChange={(c) => setForm({ ...form, employeeCode: c })} /></Field>
          <Field label="Amount (₹, use - to recover)"><input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^0-9.-]/g, "") })} className={cls.input} /></Field>
          <Field label="Reason"><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. salary revision Oct-Nov difference" className={cls.input} /></Field>
        </Modal>
      )}
    </PayrollFrame>
  );
}
