"use client";

// Dec 2026 -- Payout (greytHR style): Bank Transfer = employees with a bank account (from onboarding), with the
// bank file (Excel) to upload to the bank; Cash = employees without one. Mark paid after paying (payroll must be locked).
import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type PayoutRow } from "@/lib/api-client";
import { PayrollFrame, SearchBox, Empty, cls, thisMonth, monthLabel, inr, errMsg, matches, exportSheet, dmy } from "@/components/payroll-ui";

export default function PayoutPage() {
  const [month, setMonth] = useState(thisMonth());
  const [tab, setTab] = useState<"bank" | "cash">("bank");
  const [rows, setRows] = useState<PayoutRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => { const t = new URLSearchParams(window.location.search).get("tab"); if (t === "cash") setTab("cash"); }, []);
  const load = useCallback(async (m: string) => {
    setLoading(true); setSel(new Set());
    try { setRows((await apiClient.payrollPayout(m)).data.rows); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(month); }, [month, load]);
  useEffect(() => setSel(new Set()), [tab]);

  const part = useMemo(() => rows.filter((r) => (tab === "bank" ? r.bank : !r.bank)), [rows, tab]);
  const list = useMemo(() => part.filter((r) => matches(q, r.name, r.employeeCode, r.territory, r.bank?.bankName)), [part, q]);
  const unpaid = list.filter((r) => !r.paidAt && r.netPay > 0);
  const allLocked = rows.length > 0 && rows.every((r) => r.status === "LOCKED");

  async function mark(paid: boolean, ids: string[]) {
    if (!ids.length) return;
    if (paid && !confirm(`Mark ${ids.length} employee(s) as PAID by ${tab === "bank" ? "bank transfer" : "cash"}?`)) return;
    setBusy(true);
    try { await apiClient.markPayout(month, ids, paid, tab === "bank" ? "BANK" : "CASH"); toast.success(paid ? "Marked paid." : "Marked unpaid."); await load(month); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  }
  function bankFile() {
    const rowsOut = unpaid.filter((r) => r.bank);
    void exportSheet(`Bank_Transfer_${month}`, `Salary Bank Transfer - ${monthLabel(month)}`, ["S.No", "Employee No", "Beneficiary Name", "Account Number", "IFSC", "Bank", "Amount", "Narration"],
      rowsOut.map((r, i) => [i + 1, r.employeeCode, r.bank!.accountHolderName || r.name, r.bank!.accountNumber, r.bank!.ifsc, r.bank!.bankName, Math.round(r.netPay), `Salary ${monthLabel(month)}`]), "Bank Transfer");
  }

  const total = (a: PayoutRow[]) => a.reduce((s, r) => s + r.netPay, 0);
  return (
    <PayrollFrame title={tab === "bank" ? "Bank Transfer" : "Cash Payout"} crumb="Payout" month={month} onMonth={setMonth}
      help={<>Pay the salary of <strong>{monthLabel(month)}</strong>. <strong>Bank Transfer</strong> lists employees with a bank account in their onboarding details - download the <strong>Bank File</strong> and upload it in your bank. <strong>Cash</strong> lists employees without a bank account. After paying, select them and click <strong>Mark Paid</strong> (the payroll must be locked first).</>}
      actions={tab === "bank" ? <button type="button" className={cls.btn} disabled={!unpaid.length} onClick={bankFile}><span className="material-symbols-outlined text-[18px]">account_balance</span>Bank File</button> : <button type="button" className={cls.btn} onClick={() => void exportSheet(`Cash_Payout_${month}`, `Cash Payout - ${monthLabel(month)}`, ["Employee No", "Name", "HQ", "Net Pay", "Paid On"], list.map((r) => [r.employeeCode, r.name, r.territory, r.netPay, r.paidAt ? dmy(r.paidAt) : ""]))}><span className="material-symbols-outlined text-[18px]">download</span>Excel</button>}>
      <div className="flex gap-1.5">
        {([["bank", "Bank Transfer", "account_balance", rows.filter((r) => r.bank).length], ["cash", "Cash", "payments", rows.filter((r) => !r.bank).length]] as const).map(([k, l, i, c]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg ${tab === k ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant"}`}><span className="material-symbols-outlined text-[18px]">{i}</span>{l} ({c})</button>
        ))}
      </div>
      {!loading && rows.length > 0 && !allLocked && <section className="rounded-xl px-space-md py-3 text-sm flex items-center gap-2" style={{ background: "#fff7ed", border: "1px solid #fdba74" }}><span className="material-symbols-outlined" style={{ color: "#f59e0b" }}>lock_open</span>Payroll for {monthLabel(month)} is not locked yet. Lock it in Overview before paying.</section>}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-md">
        {[["To pay", inr(total(part.filter((r) => !r.paidAt)))], ["Paid", inr(total(part.filter((r) => r.paidAt)))], ["Employees pending", String(part.filter((r) => !r.paidAt).length)]].map(([l, v]) => (
          <div key={l} className={`${cls.card} p-space-md`}><div className="text-sm text-on-surface-variant">{l}</div><div className="text-2xl font-bold mt-1">{v}</div></div>
        ))}
      </div>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <SearchBox value={q} onChange={setQ} />
          <div className="flex gap-2">
            <button type="button" className={cls.btn} disabled={busy || !sel.size} onClick={() => void mark(false, [...sel])}>Mark Unpaid</button>
            <button type="button" className={cls.primary} disabled={busy || !sel.size} onClick={() => void mark(true, [...sel])}><span className="material-symbols-outlined text-[18px]">done_all</span>Mark Paid{sel.size ? ` (${sel.size})` : ""}</button>
          </div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty text={rows.length ? "Nobody here." : `Payroll is not processed for ${monthLabel(month)} yet.`} /> : (
          <div className="overflow-auto max-h-[65vh]">
            <table className="w-full text-left">
              <thead className={cls.thead}><tr>
                <th className={cls.th}><input type="checkbox" checked={sel.size > 0 && sel.size === list.length} onChange={(e) => setSel(e.target.checked ? new Set(list.map((r) => r.id)) : new Set())} /></th>
                <th className={cls.th}>Employee</th><th className={cls.th}>HQ</th>
                {tab === "bank" && <><th className={cls.th}>Bank</th><th className={cls.th}>Account No.</th><th className={cls.th}>IFSC</th></>}
                <th className={`${cls.th} text-right`}>Net Pay</th><th className={cls.th}>Payout</th>
              </tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.id} className={cls.tr}>
                    <td className={cls.td}><input type="checkbox" checked={sel.has(r.id)} onChange={(e) => { const nx = new Set(sel); if (e.target.checked) nx.add(r.id); else nx.delete(r.id); setSel(nx); }} /></td>
                    <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode}</div></td>
                    <td className={cls.td}>{r.territory || "—"}</td>
                    {tab === "bank" && <><td className={cls.td}>{r.bank?.bankName || "—"}</td><td className={`${cls.td} font-mono`}>{r.bank?.accountNumber}</td><td className={`${cls.td} font-mono`}>{r.bank?.ifsc || "—"}</td></>}
                    <td className={cls.num}><strong style={{ color: r.netPay < 0 ? "#b91c1c" : undefined }}>{inr(r.netPay)}</strong></td>
                    <td className={cls.td}>{r.paidAt ? <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#dcfce7", color: "#166534" }}>Paid {dmy(r.paidAt)}{r.payMode === "CASH" ? " · Cash" : ""}</span> : <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#ffedd5", color: "#9a3412" }}>Pending</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PayrollFrame>
  );
}
