"use client";

// Dec 2026 -- HR Options > Change Employee Code. Pick the employee, type the correct code, click Check to see
// every record that will move (login, team, attendance, DCRs, leave, payroll ...), then Change Code.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Employee } from "@/lib/api-client";
import { OptionsNav } from "@/components/OptionsNav";
import { Field, Empty, cls, errMsg } from "@/components/payroll-ui";

type Result = Awaited<ReturnType<typeof apiClient.changeEmployeeCode>>["data"];

export default function ChangeCodePage() {
  const [emps, setEmps] = useState<Employee[]>([]);
  const [q, setQ] = useState("");
  const [pick, setPick] = useState<Employee | null>(null);
  const [newCode, setNewCode] = useState("");
  const [preview, setPreview] = useState<Result | null>(null);
  const [done, setDone] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);

  const load = () => apiClient.employees().then((r) => setEmps(r.data)).catch(() => setEmps([]));
  useEffect(() => { void load(); }, []);
  const list = useMemo(() => (q ? emps.filter((e) => `${e.name} ${e.employeeCode} ${e.territory}`.toLowerCase().includes(q.toLowerCase())).slice(0, 30) : []), [emps, q]);
  const clean = newCode.trim().toUpperCase();
  const taken = clean && emps.find((e) => String(e.employeeCode).toUpperCase() === clean);

  async function check() {
    if (!pick || !clean) return;
    setBusy(true); setPreview(null); setDone(null);
    try { setPreview((await apiClient.changeEmployeeCode(pick.employeeCode, clean, true)).data); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  }
  async function apply() {
    if (!pick || !preview) return;
    if (!confirm(`Change ${pick.name}'s code from ${pick.employeeCode} to ${clean}?\n\n${preview.total} record(s) will move to the new code, including the login (username becomes ${clean.toLowerCase()}; the password stays the same).`)) return;
    setBusy(true);
    try {
      const r = (await apiClient.changeEmployeeCode(pick.employeeCode, clean, false)).data;
      setDone(r); setPreview(null); toast.success(`Code changed to ${clean}.`);
      setPick(null); setNewCode(""); setQ(""); await load();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  }

  const table = (r: Result) => (
    <div className="overflow-auto max-h-[50vh]">
      <table className="w-full text-left">
        <thead className={cls.thead}><tr><th className={cls.th}>Where</th><th className={cls.th}>Field</th><th className={`${cls.th} text-right`}>Records</th></tr></thead>
        <tbody>{r.counts.map((c, i) => <tr key={i} className={cls.tr}><td className={cls.td}>{c.collection}</td><td className={cls.td}>{c.field}</td><td className={cls.num}>{c.records}</td></tr>)}</tbody>
      </table>
    </div>
  );

  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Options · Update / Delete</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">Change Employee Code</h1>
        <p className="text-on-surface-variant mt-0.5">Correct a wrong employee code. Everything of that employee moves to the new code: login, team, attendance, DCRs, leave, payroll, salary, chemists and all other records. The password does not change.</p>
      </section>
      <OptionsNav />

      <section className={`${cls.card} p-space-md flex flex-col gap-space-md max-w-3xl`}>
        <Field label="Employee">
          {pick ? (
            <div className="flex items-center justify-between h-10 px-3 rounded-lg bg-surface-container-low text-sm">
              <span><strong>{pick.name}</strong> · #{pick.employeeCode} · {pick.designation} · {pick.territory} {pick.status !== "ACTIVE" ? "(inactive)" : ""}</span>
              <button type="button" className="underline text-on-surface-variant" onClick={() => { setPick(null); setPreview(null); }}>Change</button>
            </div>
          ) : (
            <div className="relative">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or code…" className={`${cls.input} w-full`} />
              {list.length > 0 && (
                <div className="absolute left-0 right-0 z-50 mt-1 bg-white border border-gray-200 rounded-lg max-h-64 overflow-y-auto py-1" style={{ boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
                  {list.map((e) => <button key={e.employeeCode} type="button" onClick={() => { setPick(e); setQ(""); setPreview(null); }} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100"><strong>{e.name}</strong> <span className="text-on-surface-variant">#{e.employeeCode} · {e.designation} · {e.territory}</span></button>)}
                </div>
              )}
            </div>
          )}
        </Field>
        <Field label="Correct (new) employee code">
          <input value={newCode} onChange={(e) => { setNewCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, "")); setPreview(null); }} placeholder="e.g. E0422" className={`${cls.input} w-48 font-mono`} />
        </Field>
        {taken && <div className="text-sm font-semibold" style={{ color: "#b91c1c" }}>{clean} is already used by {taken.name}. Change that employee first, or choose another code.</div>}
        <div className="flex gap-2">
          <button type="button" disabled={!pick || !clean || Boolean(taken) || busy} onClick={() => void check()} className={cls.btn}><span className="material-symbols-outlined text-[18px]">fact_check</span>{busy && !preview ? "Checking…" : "Check"}</button>
          <button type="button" disabled={!preview || busy} onClick={() => void apply()} className={cls.primary}><span className="material-symbols-outlined text-[18px]">sync_alt</span>{busy && preview ? "Changing…" : "Change Code"}</button>
        </div>
      </section>

      {preview && (
        <section className={`${cls.card} overflow-hidden max-w-3xl`}>
          <div className="p-space-md border-b border-surface-container-high text-sm"><strong>Check only - nothing changed yet.</strong> {preview.total} record(s) of {preview.employee.name} will move from <strong>{preview.employee.oldCode}</strong> to <strong>{preview.employee.newCode}</strong>:</div>
          {preview.counts.length ? table(preview) : <Empty text="No records found." />}
        </section>
      )}
      {done && (
        <section className="rounded-xl p-space-md max-w-3xl text-sm" style={{ background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46" }}>
          <strong>Done.</strong> {done.employee.name} is now <strong>{done.employee.newCode}</strong> ({done.total} record(s) moved). Their login username is now <strong>{done.employee.newCode.toLowerCase()}</strong>, same password.
        </section>
      )}
    </div>
  );
}
