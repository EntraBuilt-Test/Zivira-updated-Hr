"use client";

// Dec 2026 -- Payroll Inputs > Release Salary (greytHR style): everyone whose salary processing was stopped,
// in any month. Release = take them off "Stop Salary" for that month and process their payroll.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { apiClient } from "@/lib/api-client";
import { PayrollFrame, SearchBox, Empty, cls, monthLabel, errMsg, matches, dmy } from "@/components/payroll-ui";

type Row = Awaited<ReturnType<typeof apiClient.payrollStopped>>["data"][number];

export default function ReleaseSalaryPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    try { setRows((await apiClient.payrollStopped()).data); } catch (e) { toast.error(errMsg(e)); } finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const list = useMemo(() => rows.filter((r) => matches(q, r.name, r.employeeCode, r.territory, r.reason, monthLabel(r.month))), [rows, q]);

  async function release(r: Row) {
    if (!confirm(`Release ${r.name}'s salary for ${monthLabel(r.month)}? Their payroll for that month is processed now.`)) return;
    const key = `${r.month}:${r.employeeCode}`; setBusy(key);
    try {
      await apiClient.removeStopSalary(r.month, r.employeeCode);
      try {
        const g = await apiClient.generatePayrollRun(r.month, r.employeeCode);
        toast.success(g.data.length ? `Released and processed for ${monthLabel(r.month)}.` : "Released. Payroll row not made - check the employee has a salary (Salary Revisions).");
      } catch (e) { toast(`Released. Not processed yet: ${errMsg(e)}`, { icon: "ℹ️" }); }
      await load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(null); }
  }

  return (
    <PayrollFrame title="Release Salary" crumb="Release Salary"
      help={<>Employees whose salary was <strong>stopped</strong> (Overview → Stop Salary Processing). <strong>Release</strong> processes their payroll for that month. To stop someone&apos;s salary, use the <Link href="/payroll#stop-salary" className="underline" style={{ color: "#ea580c" }}>Overview</Link>.</>}>
      <section className={`${cls.card} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-space-md border-b border-surface-container-high">
          <SearchBox value={q} onChange={setQ} /><div className="text-sm text-on-surface-variant">{rows.length} stopped</div>
        </div>
        {loading ? <Empty icon="hourglass_empty" text="Loading…" /> : list.length === 0 ? <Empty icon="task_alt" text="No stopped salaries." /> : (
          <table className="w-full text-left">
            <thead className={cls.thead}><tr><th className={cls.th}>Month</th><th className={cls.th}>Employee</th><th className={cls.th}>HQ</th><th className={cls.th}>Reason</th><th className={cls.th}>Stopped by</th><th className={cls.th}></th></tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={`${r.month}:${r.employeeCode}`} className={cls.tr}>
                  <td className={cls.td}><strong>{monthLabel(r.month)}</strong></td>
                  <td className={cls.td}><div className="font-semibold">{r.name}</div><div className="text-[12px] text-on-surface-variant">#{r.employeeCode} · {r.designation}</div></td>
                  <td className={cls.td}>{r.territory || "—"}</td><td className={cls.td}>{r.reason || "—"}</td>
                  <td className={cls.td}>{r.by || "—"}{r.at ? ` · ${dmy(r.at)}` : ""}</td>
                  <td className={cls.td}>{r.monthLocked ? <span className="text-[12px] text-on-surface-variant">Month locked</span> : <button type="button" disabled={busy === `${r.month}:${r.employeeCode}`} onClick={() => void release(r)} className={cls.primary}>{busy === `${r.month}:${r.employeeCode}` ? "Releasing…" : "Release"}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </PayrollFrame>
  );
}
