"use client";

// Dec 2026 -- Team Leave (office staff managers, HR portal "Employee Login"): approve or decline the leave of the
// people who report to you. Leave goes to the reporting manager, not to HR.
import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type LeaveApplication } from "@/lib/api-client";

type Row = LeaveApplication & { designation?: string };
const STATUS: Record<string, string> = { PENDING: "bg-yellow-100 text-yellow-700", APPROVED: "bg-green-100 text-green-700", REJECTED: "bg-red-100 text-red-700", CANCELLED: "bg-gray-100 text-gray-600" };
const d = (v?: string | null) => { const x = String(v || "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(x) ? `${x.slice(8, 10)}-${x.slice(5, 7)}-${x.slice(0, 4)}` : "—"; };

export default function EssTeamLeavePage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [teamSize, setTeamSize] = useState(0);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"PENDING" | "ALL">("PENDING");
  const [busy, setBusy] = useState("");

  const load = () => {
    setLoading(true);
    apiClient.essTeamLeave().then((r) => { setRows(r.data.leaves); setTeamSize(r.data.teamSize); }).catch(() => setRows([])).finally(() => setLoading(false));
  };
  useEffect(load, []);

  async function decide(row: Row, approve: boolean) {
    let reason: string | undefined;
    if (!approve) { const r = window.prompt(`Reason for declining ${row.employeeName ?? row.employeeCode}'s leave (optional):`); if (r === null) return; reason = r.trim() || undefined; }
    setBusy(row.id);
    try {
      if (approve) await apiClient.essApproveTeamLeave(row.id); else await apiClient.essRejectTeamLeave(row.id, reason);
      toast.success(approve ? "Leave approved." : "Leave declined.");
      load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to save"); }
    finally { setBusy(""); }
  }

  const pending = rows.filter((r) => r.status === "PENDING");
  const list = tab === "PENDING" ? pending : rows;
  return (
    <main className="max-w-4xl mx-auto px-6 pt-8 pb-12 space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/ess" className="text-gray-500 hover:text-gray-800" title="Back">←</Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Team Leave</h1>
          <p className="text-sm text-gray-500">Approve or decline leave of the {teamSize} people who report to you.</p>
        </div>
      </div>
      <div className="flex gap-2">
        {(["PENDING", "ALL"] as const).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`px-4 py-1.5 rounded-full text-sm font-semibold ${tab === k ? "bg-orange-600 text-white" : "bg-white border border-gray-300 text-gray-700"}`}>
            {k === "PENDING" ? `Pending (${pending.length})` : `All (${rows.length})`}
          </button>
        ))}
      </div>
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm divide-y divide-gray-100 dark:divide-gray-800">
        {loading ? <p className="p-8 text-center text-gray-400">Loading…</p> : list.length === 0 ? (
          <p className="p-8 text-center text-gray-500">{tab === "PENDING" ? "No leave waiting for you." : teamSize ? "No leave applied by your team yet." : "Nobody reports to you."}</p>
        ) : list.map((r) => (
          <div key={r.id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-gray-900 dark:text-gray-100">{r.employeeName ?? r.employeeCode} <span className="text-xs text-gray-400">({r.employeeCode}{r.designation ? ` · ${r.designation}` : ""})</span></div>
              <div className="text-sm text-gray-600">{r.leaveType} · {r.days} day{r.days === 1 ? "" : "s"} · {d(r.fromDate)} to {d(r.toDate)}</div>
              {r.reason ? <div className="text-xs text-gray-500 mt-0.5">Reason: {r.reason}</div> : null}
              {r.status === "REJECTED" && r.rejectReason ? <div className="text-xs text-red-600 mt-0.5">Declined: {r.rejectReason}</div> : null}
            </div>
            {r.status === "PENDING" ? (
              <div className="flex gap-2 shrink-0">
                <button type="button" disabled={busy === r.id} onClick={() => void decide(r, false)} className="px-3 py-1.5 rounded-lg text-sm font-semibold bg-red-50 text-red-700 border border-red-200 disabled:opacity-50">Decline</button>
                <button type="button" disabled={busy === r.id} onClick={() => void decide(r, true)} className="px-4 py-1.5 rounded-lg text-sm font-semibold bg-green-600 text-white disabled:opacity-50">{busy === r.id ? "Saving…" : "Approve"}</button>
              </div>
            ) : (
              <span className={`self-start md:self-auto px-2.5 py-1 rounded-full text-xs font-bold ${STATUS[r.status] ?? STATUS.CANCELLED}`}>{r.status}</span>
            )}
          </div>
        ))}
      </div>
    </main>
  );
}
