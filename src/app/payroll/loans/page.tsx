"use client";

// Dec 2026 -- Payroll Inputs > Loan (greytHR style): every employee loan, EMI, paid and balance.
// New loan, change EMI, close. Payroll deducts the EMI each month from the loan's start month.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient } from "@/lib/api-client";
import { PayrollFrame, Modal, Field, SearchBox, StatusPill, Empty, EmployeeSelect, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet } from "@/components/payroll-ui";

type Row = Awaited<ReturnType<typeof apiClient.payrollLoans>>["data"][number];

export default function LoansPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"ACTIVE" | "CLOSED" | "ALL">("ACTIVE");
  const [add, setAdd] = useState(false);
  const [form, setForm] = useState({ employeeCode: "", principal: "", emiAmount: "", startMonth: thisMonth(), reason: "" });
  const [emiEdit, setEmiEdit] = useState<Row | null>(null);
  const [emi, setEmi] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    try { setRows((await apiClient.payrollLoans()).data); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  const list = useMemo(() => rows.filter((r) => (tab === "ALL" || r.status === tab) && matches(q, r.name, r.employeeCode, r.territory, r.reason)), [rows, tab, q]);
  const active = rows.filter((r) => r.status === "ACTIVE");

  async function create() {
    const principal = Number(form.principal), emiAmount = Number(form.emiAmount);
    if (!form.employeeCode || !(principal > 0) || !(emiAmount > 0)) { toast.error("Choose the employee and enter loan amount and EMI"); return; }
    if (emiAmount > principal) { toast.error("EMI cannot be more than the loan amount"); return; }
    setBusy(true);
    try { await apiClient.createLoan({ employeeCode: form.employeeCode, principal, emiAmount, startMonth: form.startMonth, reason: form.reason || undefined }); toast.success("Loan added."); setAdd(false); setForm({ employeeCode: "", principal: "", emiAmount: "", startMonth: thisMonth(), reason: "" }); await load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  async function update(r: Row, input: { emiAmount?: number; status?: "ACTIVE" | "CLOSED" }) {
    setBusy(true);
    try { await apiClient.updateLoan(r.id, input); toast.success("Loan updated."); setEmiEdit(null); await load(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }

  return (
    <PayrollFrame title="Loan" crumb="Loan"
      help={<>Employee loans and advances. Payroll deducts the <strong>EMI</strong> every month from the <strong>start month</strong> until the balance is 0 (then the loan closes by itself). You can change the EMI or close a loan early.</>}
      actions={<>
        <button type="button" className={cls.btn} onClick={() => void exportSheet("Loans", "Employee Loans", ["Employee No", "Name", "HQ", "Loan Amount", "EMI", "Start Month", "EMIs Paid", "Amount Paid", "Balance", "Status", "Reason"], list.map((r) => [r.employeeCode, r.name, r.territory, r.principal, r.emiAmount, r.startMonth, r.emisPaid, r.amountPaid, r.remainingBalance, r.status, r.reason ?? ""]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>
        <button type="button" className={cls.primary} onClick={() => setAdd(true)}><span className="material-symbols-outlined text-[18px]">add</span>New Loan</button>
      </>}>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
        {[["Active loans", String(active.length)], ["Outstanding balance", inr(active.reduce((s, r) => s + r.remainingBalance, 0))], ["Monthly EMI total", inr(active.reduce((s, r) => s + Math.min(r.emiAmount, r.remainingBalance), 0))]].map(([l, v]) => (
          <div key={l} className={`${cls.card} p-space-md`}><div className="text-sm text-on-surface-variant">{l}</div><div className="text-2xl font-bold mt-1">{v}</div></div>
        ))}
      </div>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <SearchBox value={q} onChange={setQ} />
          <div className="flex gap-1">{(["ACTIVE", "CLOSED", "ALL"] as const).map((t) => <button key={t} type="button" onClick={() => setTab(t)} className="px-3 py-1.5 rounded-lg text-sm font-semibold" style={tab === t ? { background: "#ea580c", color: "#fff" } : { background: "#f1f5f9" }}>{t === "ALL" ? "All" : t === "ACTIVE" ? "Active" : "Closed"}</button>)}</div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text="No loans." /> : (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr>
                <th className={cls.th}>Employee</th><th className={`${cls.th} text-right`}>Loan Amount</th><th className={`${cls.th} text-right`}>EMI</th><th className={cls.th}>Start</th>
                <th className={`${cls.th} text-right`}>EMIs Paid</th><th className={`${cls.th} text-right`}>Balance</th><th className={cls.th}>Status</th><th className={cls.th}>Reason</th><th className={cls.th}></th>
              </tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className={cls.tr}>
                    <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode} · {r.territory}</div></td>
                    <td className={cls.num}>{inr(r.principal)}</td><td className={cls.num}>{inr(r.emiAmount)}</td><td className={cls.td}>{monthLabel(r.startMonth)}</td>
                    <td className={cls.num}>{r.emisPaid} · {inr(r.amountPaid)}</td>
                    <td className={cls.num}><strong>{inr(r.remainingBalance)}</strong></td>
                    <td className={cls.td}><StatusPill status={r.status} /></td>
                    <td className={cls.td}>{r.reason || "—"}</td>
                    <td className={cls.td}>
                      {r.status === "ACTIVE" ? (
                        <div className="flex gap-3">
                          <button type="button" className="text-sm font-semibold" style={{ color: "#ea580c" }} onClick={() => { setEmiEdit(r); setEmi(String(r.emiAmount)); }}>Change EMI</button>
                          <button type="button" className="text-sm font-semibold text-on-surface-variant" disabled={busy} onClick={() => { if (confirm(`Close ${r.name}'s loan? No more EMI will be deducted (balance ${inr(r.remainingBalance)}).`)) void update(r, { status: "CLOSED" }); }}>Close</button>
                        </div>
                      ) : r.remainingBalance > 0 ? <button type="button" className="text-sm font-semibold" style={{ color: "#ea580c" }} disabled={busy} onClick={() => void update(r, { status: "ACTIVE" })}>Re-open</button> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {add && (
        <Modal title="New Loan" onClose={() => setAdd(false)} footer={<><button type="button" className={cls.btn} onClick={() => setAdd(false)}>Cancel</button><button type="button" className={cls.primary} disabled={busy} onClick={() => void create()}>{busy ? "Saving…" : "Save"}</button></>}>
          <Field label="Employee"><EmployeeSelect value={form.employeeCode} onChange={(c) => setForm({ ...form, employeeCode: c })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Loan amount (₹)"><input value={form.principal} onChange={(e) => setForm({ ...form, principal: e.target.value.replace(/[^0-9.]/g, "") })} className={cls.input} /></Field>
            <Field label="EMI per month (₹)"><input value={form.emiAmount} onChange={(e) => setForm({ ...form, emiAmount: e.target.value.replace(/[^0-9.]/g, "") })} className={cls.input} /></Field>
          </div>
          {Number(form.principal) > 0 && Number(form.emiAmount) > 0 && <div className="text-sm text-on-surface-variant">About {Math.ceil(Number(form.principal) / Number(form.emiAmount))} month(s) to repay.</div>}
          <Field label="First EMI month"><input type="month" value={form.startMonth} onChange={(e) => setForm({ ...form, startMonth: e.target.value })} className={cls.input} /></Field>
          <Field label="Reason"><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="e.g. salary advance" className={cls.input} /></Field>
        </Modal>
      )}
      {emiEdit && (
        <Modal title={`Change EMI · ${emiEdit.name}`} onClose={() => setEmiEdit(null)} footer={<><button type="button" className={cls.btn} onClick={() => setEmiEdit(null)}>Cancel</button><button type="button" className={cls.primary} disabled={busy || !(Number(emi) > 0)} onClick={() => void update(emiEdit, { emiAmount: Number(emi) })}>Save</button></>}>
          <div className="text-sm text-on-surface-variant">Balance {inr(emiEdit.remainingBalance)}. The new EMI is used from the next payroll processed.</div>
          <Field label="EMI per month (₹)"><input value={emi} onChange={(e) => setEmi(e.target.value.replace(/[^0-9.]/g, ""))} className={cls.input} /></Field>
        </Modal>
      )}
    </PayrollFrame>
  );
}
