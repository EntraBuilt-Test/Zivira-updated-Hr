"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type LeaveApplication, type CompOff, type LeaveQ } from "@/lib/api-client";
import { CustomDatePicker } from "@/components/CustomDatePicker";
import { Dropdown } from "@/components/Dropdown";

// Zivira_HR_Client_Requirement_1A.docx §25 Leave Management (employee
// side): Leave Type -> Leave Request. Backed by GET/POST /ess/leave and
// GET /ess/leave/types. Dec 2026: also shows the employee's own leave eligibility,
// taken, pending and balance (CL / PL / SL / LOP) from GET /ess/leave/balance
// (same numbers HR sees on the Leave Entitlement page).
type Bucket = keyof LeaveQ;
const BUCKETS: { k: Bucket; label: string; full: string }[] = [
  { k: "cl", label: "CL", full: "Casual Leave" },
  { k: "pl", label: "PL", full: "Privilege Leave" },
  { k: "sl", label: "SL", full: "Sick Leave" },
  { k: "lop", label: "LOP", full: "Loss of Pay" },
];
function bucketOf(leaveType: string): Bucket | null {
  const t = (leaveType || "").toLowerCase().trim();
  if (t.includes("loss of pay") || t === "lop" || t === "lwp" || t.includes("without pay")) return "lop";
  if (t.includes("casual") || t === "cl") return "cl";
  if (t.includes("sick") || t.includes("medical") || t === "sl") return "sl";
  if (t.includes("earned") || t.includes("privilege") || t === "pl" || t === "el") return "pl";
  return null;
}
const fmtN = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
type Summary = { year: number; eligibility: LeaveQ; eligibilitySet: boolean; taken: LeaveQ; pending: LeaveQ; balance: LeaveQ };

export default function ESSLeaveApplyPage() {
  const [leaveTypes, setLeaveTypes] = useState<{ id: string; leaveTypeDesc: string }[]>([]);
  const [history, setHistory] = useState<LeaveApplication[]>([]);
  const [compOffs, setCompOffs] = useState<CompOff[]>([]);
  const [leaveType, setLeaveType] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [compOffId, setCompOffId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);

  const load = () => {
    Promise.all([apiClient.essLeaveTypes(), apiClient.essLeave(), apiClient.essCompOffs()])
      .then(([typesRes, leaveRes, compRes]) => {
        setLeaveTypes(typesRes.data);
        setHistory(leaveRes.data);
        setCompOffs(compRes.data.filter((c) => c.status === "AVAILABLE"));
      })
      .catch(() => {});
    apiClient.essLeaveBalance().then((r) => setSummary(r.data)).catch(() => setSummary(null));
  };

  useEffect(() => { load(); }, []);

  const duration = useMemo(() => {
    if (!fromDate || !toDate) return 0;
    const from = new Date(fromDate);
    const to = new Date(toDate);
    if (to < from) return 0;
    return Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  }, [fromDate, toDate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaveType || !fromDate || !toDate) {
      toast.error("Please fill in leave type and dates.");
      return;
    }
    setIsSubmitting(true);
    try {
      await apiClient.essApplyLeave({ leaveType, fromDate, toDate, reason, compOffId: compOffId || undefined });
      toast.success(compOffId ? "Comp-Off leave request sent to your reporting manager." : "Leave request sent to your reporting manager.");
      setLeaveType(""); setFromDate(""); setToDate(""); setReason(""); setCompOffId("");
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit leave request");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="max-w-3xl mx-auto px-6 pt-24 pb-12 space-y-6">
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Apply for Leave</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Submit a time-off request to your reporting manager.</p>
        </div>
        <Link href="/ess" className="text-orange-600 hover:underline font-medium text-sm">
          &larr; Back to Dashboard
        </Link>
      </div>

      {summary && (
        <section className="bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-gray-700 dark:text-gray-300 text-sm uppercase tracking-wide">My Leave Balance · {summary.year}</h3>
            {!summary.eligibilitySet && <span className="text-xs font-semibold px-2 py-1 rounded" style={{ background: "#fef3c7", color: "#92400e" }}>Eligibility not set by HR yet</span>}
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {BUCKETS.map(({ k, label, full }) => {
              const bal = summary.balance[k];
              const active = bucketOf(leaveType) === k;
              return (
                <div key={k} className="rounded-xl border p-4 transition-shadow" style={active ? { borderColor: "#ea580c", boxShadow: "0 0 0 2px rgba(234,88,12,0.25)" } : { borderColor: "#e5e7eb" }}>
                  <div className="flex items-baseline justify-between">
                    <span className="font-bold text-gray-800 dark:text-gray-200">{label}</span>
                    <span className="text-[11px] text-gray-400">{full}</span>
                  </div>
                  <div className="mt-2 text-3xl font-bold tabular-nums" style={{ color: bal < 0 ? "#b91c1c" : bal > 0 ? "#047857" : "#94a3b8" }}>{fmtN(bal)}</div>
                  <div className="text-[11px] text-gray-500 -mt-0.5">balance</div>
                  <div className="mt-3 grid grid-cols-3 gap-1 text-center text-[11px] border-t border-gray-100 dark:border-gray-800 pt-2">
                    <div><div className="font-semibold text-gray-700 dark:text-gray-300 text-sm tabular-nums">{fmtN(summary.eligibility[k])}</div><div className="text-gray-400">Eligible</div></div>
                    <div><div className="font-semibold text-sm tabular-nums" style={{ color: summary.taken[k] ? "#c2410c" : "#9ca3af" }}>{fmtN(summary.taken[k])}</div><div className="text-gray-400">Taken</div></div>
                    <div><div className="font-semibold text-sm tabular-nums" style={{ color: summary.pending[k] ? "#a16207" : "#9ca3af" }}>{fmtN(summary.pending[k])}</div><div className="text-gray-400">Pending</div></div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-[11px] text-gray-400 mt-3">Balance = Eligible − Taken (approved). Pending requests are waiting for your reporting manager.</p>
        </section>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-1 space-y-4">
          <h3 className="font-bold text-gray-700 dark:text-gray-300 text-sm uppercase tracking-wide">Recent Requests</h3>
          {history.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">No leave requests yet.</p>}
          {history.slice(0, 6).map((l) => (
            <div key={l.id} className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 rounded-xl">
              <div className="flex justify-between items-start">
                <h4 className="font-bold text-gray-800 dark:text-gray-200 text-sm">{l.leaveType}</h4>
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${l.status === "APPROVED" ? "bg-green-100 text-green-700" : l.status === "REJECTED" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700"}`}>{l.status}</span>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{l.fromDate?.slice(0, 10)} to {l.toDate?.slice(0, 10)} · {l.days} day{l.days === 1 ? "" : "s"}</p>
            </div>
          ))}
        </div>

        <div className="md:col-span-2 bg-white dark:bg-gray-900 rounded-xl shadow-sm border border-gray-200 dark:border-gray-800 p-6">
          <form className="space-y-6" onSubmit={handleSubmit}>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Leave Type <span className="text-red-500">*</span></label>
              <Dropdown
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                required
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-600 focus:border-transparent outline-none transition-shadow text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900"
              >
                <option value="">Select leave type</option>
                {leaveTypes.map((t) => <option key={t.id} value={t.leaveTypeDesc}>{t.leaveTypeDesc}</option>)}
              </Dropdown>
              {summary && bucketOf(leaveType) && bucketOf(leaveType) !== "lop" && (() => {
                const b = bucketOf(leaveType)!; const left = summary.balance[b] - summary.pending[b];
                return (
                  <p className="text-xs mt-2" style={{ color: duration > left ? "#b91c1c" : "#047857" }}>
                    {BUCKETS.find((x) => x.k === b)!.label} available: <strong>{fmtN(left)}</strong> day(s){summary.pending[b] ? ` (after ${fmtN(summary.pending[b])} pending)` : ""}
                    {duration > left ? ` · this request (${duration} days) is more than your balance` : ""}
                  </p>
                );
              })()}
            </div>

            {compOffs.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Spend a Comp-Off Credit (optional)</label>
                <Dropdown
                  value={compOffId}
                  onChange={(e) => setCompOffId(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-600 focus:border-transparent outline-none transition-shadow text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900"
                >
                  <option value="">Don't use a Comp-Off credit</option>
                  {compOffs.map((c) => (
                    <option key={c.id} value={c.id}>Earned {c.earnedDate?.slice(0, 10)} — {c.reason}</option>
                  ))}
                </Dropdown>
                {compOffId && <p className="text-xs text-gray-400 mt-1">This request will be paid time off, spending the selected Comp-Off credit instead of your leave balance.</p>}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Start Date <span className="text-red-500">*</span></label>
                <CustomDatePicker required value={fromDate} onChange={setFromDate} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">End Date <span className="text-red-500">*</span></label>
                <CustomDatePicker required value={toDate} onChange={setToDate} />
              </div>
            </div>

            <div className="bg-gray-50 dark:bg-gray-950 border border-gray-200 dark:border-gray-800 rounded-lg p-3 flex justify-between items-center text-sm">
              <span className="text-gray-600 dark:text-gray-400 font-medium">Total Duration:</span>
              <span className="font-bold text-gray-900 dark:text-gray-100 text-lg">{duration} Day{duration === 1 ? "" : "s"}</span>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Reason</label>
              <textarea
                rows={4}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Please provide a brief reason for your leave..."
                className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-600 focus:border-transparent outline-none transition-shadow text-gray-700 dark:text-gray-300 resize-none"
              ></textarea>
            </div>

            <div className="pt-4 border-t border-gray-100 dark:border-gray-800 flex justify-end gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-6 py-3 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 transition-colors shadow-sm disabled:opacity-50"
              >
                {isSubmitting ? "Submitting…" : "Submit Request"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
}
