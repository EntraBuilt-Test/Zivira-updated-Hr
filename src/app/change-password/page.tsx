"use client";

// Change Password (moved here from Admin -> Options -> Change Password).
// Pick the employee -> Employee Code and the old password fill in by
// themselves. Passwords are stored one-way, so the old password can only be
// shown while it is still the standard one; otherwise use Reset Login.

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiClient, type Employee } from "@/lib/api-client";

const ORANGE = "#ea580c";
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const lc = (v: unknown) => s(v).trim().toLowerCase();
type Status = { username: string; hasLogin: boolean; active: boolean; isStandardPassword: boolean; currentPassword: string | null };
const inputCls = "w-full h-11 px-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-orange-500";

function EmployeePicker({ employees, value, onChange }: { employees: Employee[]; value: string; onChange: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const label = (e: Employee) => `${e.name} - ${e.designation || "—"} - ${s(e.territory) || "—"} (${e.employeeCode})`;
  const list = useMemo(() => {
    const t = lc(q);
    return employees.filter((e) => !t || [e.name, e.employeeCode, e.designation, e.territory].some((v) => lc(v).includes(t))).slice(0, 200);
  }, [employees, q]);
  const current = employees.find((e) => e.employeeCode === value);
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className={`${inputCls} flex items-center justify-between text-left`} style={open ? { borderColor: "#f97316" } : undefined}>
        <span className={`truncate ${current ? "" : "text-gray-400"}`}>{current ? label(current) : "Select employee"}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700" style={{ borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
          <div className="p-2 border-b border-gray-100 dark:border-gray-800">
            <input autoFocus className="w-full h-9 px-3 rounded border border-gray-200 text-sm focus:outline-none focus:border-orange-500" placeholder="Search name or employee code..." value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="overflow-y-auto" style={{ maxHeight: 300, padding: "6px 0" }}>
            {list.length === 0 && <div className="px-4 py-2 text-sm text-gray-400">No employee found</div>}
            {list.map((e) => {
              const sel = e.employeeCode === value;
              return (
                <button
                  key={e.employeeCode}
                  type="button"
                  onClick={() => { onChange(e.employeeCode); setOpen(false); setQ(""); }}
                  className={`block w-full text-left ${sel ? "" : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-900 dark:text-gray-100"}`}
                  style={{ padding: "8px 16px", fontSize: 13, borderLeft: sel ? "3px solid #f97316" : "3px solid transparent", background: sel ? "rgba(249,115,22,0.1)" : undefined, color: sel ? "#f97316" : undefined, fontWeight: sel ? 600 : 400 }}
                >
                  {label(e)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChangePasswordPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, setChecking] = useState(false);
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [showOld, setShowOld] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    apiClient.employees().then((r) => setEmployees(r.data.filter((e) => e.status === "ACTIVE").sort((a, b) => s(a.name).localeCompare(s(b.name))))).catch((e) => setMsg({ ok: false, text: e instanceof Error ? e.message : "Unable to load employees" }));
    const fromUrl = new URLSearchParams(window.location.search).get("code");
    if (fromUrl) setCode(fromUrl.toUpperCase());
  }, []);

  useEffect(() => {
    setStatus(null); setOldPw(""); setNewPw(""); setConfirmPw(""); setMsg(null);
    if (!code) return;
    setChecking(true);
    apiClient.employeeLoginStatus(code)
      .then((r) => { setStatus(r.data); setOldPw(r.data.currentPassword ?? ""); })
      .catch((e) => setMsg({ ok: false, text: e instanceof Error ? e.message : "Unable to read the login" }))
      .finally(() => setChecking(false));
  }, [code]);

  async function save() {
    setMsg(null);
    if (!code) return setMsg({ ok: false, text: "Select the employee." });
    if (!oldPw) return setMsg({ ok: false, text: "Enter the old password." });
    if (newPw.length < 6) return setMsg({ ok: false, text: "New password must be at least 6 characters." });
    if (newPw !== confirmPw) return setMsg({ ok: false, text: "New password and Confirm password do not match." });
    setBusy(true);
    try {
      await apiClient.changeEmployeePassword(code, oldPw, newPw);
      setMsg({ ok: true, text: `Password changed. Username: ${code.toLowerCase()}  New password: ${newPw}` });
      setStatus((st) => (st ? { ...st, isStandardPassword: false, currentPassword: null } : st));
      setOldPw(""); setNewPw(""); setConfirmPw("");
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Unable to change the password" }); }
    finally { setBusy(false); }
  }
  async function resetLogin() {
    if (!code) return;
    setBusy(true); setMsg(null);
    try {
      const r = await apiClient.resetEmployeeLogin(code);
      setMsg({ ok: true, text: `Login ${r.data.created ? "created" : "reset"}. Username: ${r.data.username}  Password: ${r.data.password}` });
      const st = await apiClient.employeeLoginStatus(code);
      setStatus(st.data); setOldPw(st.data.currentPassword ?? "");
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : "Unable to reset the login" }); }
    finally { setBusy(false); }
  }
  function clear() { setCode(""); setStatus(null); setOldPw(""); setNewPw(""); setConfirmPw(""); setMsg(null); }

  return (
    <div className="flex flex-col w-full gap-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Change Password</h1>
        <Link href="/employees" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-gray-300 bg-white text-gray-700 font-medium hover:bg-gray-50">← Back</Link>
      </div>
      <div className="w-full max-w-2xl mx-auto rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6 flex flex-col gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: ORANGE }}>Password Maintenance</span>
          <p className="text-sm text-gray-500 mt-1">Select the employee. The Employee Code and the old password fill in automatically.</p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">Employee
          <EmployeePicker employees={employees} value={code} onChange={setCode} />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">Employee Code (Username)
          <input readOnly className={inputCls} style={{ background: "#f3f4f6", fontWeight: 600 }} value={code ? `${code}  (login: ${code.toLowerCase()})` : ""} placeholder="Fills in when you select the employee" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">Old Password
          <div className="relative">
            <input type={showOld ? "text" : "password"} className={inputCls} value={oldPw} onChange={(e) => setOldPw(e.target.value)} placeholder={checking ? "Checking..." : status && !status.isStandardPassword ? "Changed by the employee - type it if known" : ""} />
            <button type="button" onClick={() => setShowOld((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-500 hover:text-gray-800">{showOld ? "Hide" : "Show"}</button>
          </div>
          {status && (
            status.hasLogin ? (
              status.isStandardPassword ? (
                <span className="text-xs font-normal" style={{ color: "#067a06" }}>Standard password - filled in automatically.</span>
              ) : (
                <span className="text-xs font-normal" style={{ color: "#b45309" }}>
                  This password was changed earlier, so it cannot be shown (passwords are stored locked/encrypted).
                  {" "}<button type="button" className="underline font-semibold" disabled={busy} onClick={() => void resetLogin()}>Reset to standard password ("password")</button>
                </span>
              )
            ) : (
              <span className="text-xs font-normal" style={{ color: "#b91c1c" }}>
                This employee has no login yet. <button type="button" className="underline font-semibold" disabled={busy} onClick={() => void resetLogin()}>Create login</button>
              </span>
            )
          )}
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">New Password
          <input type="password" className={inputCls} value={newPw} onChange={(e) => setNewPw(e.target.value)} placeholder="At least 6 characters" />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">Confirm Password
          <input type="password" className={inputCls} value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} />
        </label>
        {msg && <div className="text-sm font-semibold" style={{ color: msg.ok ? "#067a06" : "#b91c1c" }}>{msg.text}</div>}
        <div className="flex gap-3">
          <button type="button" disabled={busy} onClick={() => void save()} className="px-6 h-10 rounded-md text-white text-sm font-semibold disabled:opacity-60" style={{ background: ORANGE }}>{busy ? "Saving..." : "Save"}</button>
          <button type="button" onClick={clear} className="px-6 h-10 rounded-md text-sm font-semibold border border-gray-300 text-gray-700 hover:bg-gray-50">Clear</button>
        </div>
      </div>
    </div>
  );
}
