"use client";

// Dec 2026 -- shared pieces for the greytHR-style Payroll pages (Payroll Inputs / Verify / Payout):
// page frame (menu bar + breadcrumb + month picker + help box), employee picker, modal, money format, Excel export.
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiClient, type Employee } from "@/lib/api-client";
import { PayrollNav } from "@/components/PayrollNav";

export const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
export const monthLabel = (m: string) => { const [y, mm] = m.split("-").map(Number); return `${SHORT_MONTHS[mm - 1]} ${y}`; };
export const inr = (n: number) => `₹${(Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const dmy = (v: unknown) => { const d = String(v ?? "").slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)} ${SHORT_MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : "—"; };
export const errMsg = (e: unknown, f = "Something went wrong") => (e instanceof Error ? e.message : f);

export const cls = {
  card: "bg-surface-container-lowest rounded-xl shadow-sm",
  th: "py-3 px-3 whitespace-nowrap",
  thead: "bg-surface-container-low text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider sticky top-0 z-10",
  tr: "border-b border-surface-container-high last:border-b-0 hover:bg-surface-container-low/50",
  td: "py-2.5 px-3 text-sm",
  num: "py-2.5 px-3 text-sm text-right tabular-nums",
  input: "h-10 px-3 rounded-lg bg-surface-container-low text-sm focus:outline-none focus:ring-2 focus:ring-primary-container",
  btn: "flex items-center gap-1.5 h-10 px-4 rounded-lg bg-surface-container-low hover:bg-surface-container font-label-lg text-label-lg disabled:opacity-50",
  primary: "flex items-center gap-1.5 h-10 px-4 rounded-lg bg-gradient-to-br from-primary-container to-primary text-on-primary font-label-lg text-label-lg shadow-sm disabled:opacity-50",
};

export function PayrollFrame({ title, crumb, month, onMonth, help, actions, children }: {
  title: string; crumb?: string; month?: string; onMonth?: (m: string) => void; help?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode;
}) {
  const [showHelp, setShowHelp] = useState(true);
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <PayrollNav />
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-space-sm">
        <div>
          <div className="text-[14px]"><Link href="/dashboard" className="text-on-surface-variant hover:underline">Home</Link><span className="text-on-surface-variant"> › </span><Link href="/payroll" className="text-on-surface-variant hover:underline">Payroll</Link>{crumb ? <span className="text-on-surface-variant"> › {crumb}</span> : null}</div>
          <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          {month && onMonth && (
            <label className="flex items-center gap-2 h-11 px-3 rounded-lg bg-surface-container-lowest shadow-sm">
              <span className="material-symbols-outlined text-[20px] text-on-surface-variant">calendar_month</span>
              <span className="text-sm text-on-surface-variant">Payroll Month:</span>
              <input type="month" value={month} onChange={(e) => e.target.value && onMonth(e.target.value)} className="bg-transparent text-sm font-semibold focus:outline-none" />
            </label>
          )}
        </div>
      </section>
      {help && showHelp && (
        <section className="rounded-xl p-space-md text-sm flex justify-between gap-4" style={{ background: "#f0f9ff", border: "1px solid #bae6fd" }}>
          <div>{help}</div>
          <button type="button" onClick={() => setShowHelp(false)} className="font-semibold whitespace-nowrap" style={{ color: "#0369a1" }}>Hide Help</button>
        </section>
      )}
      {children}
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className={`bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full ${wide ? "max-w-2xl" : "max-w-lg"} p-6 flex flex-col gap-4 max-h-[90vh] overflow-y-auto`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{title}</h3><button type="button" onClick={onClose}><span className="material-symbols-outlined">close</span></button></div>
        {children}
        {footer && <div className="flex justify-end gap-2">{footer}</div>}
      </div>
    </div>
  );
}

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex flex-col gap-1"><span className="text-[12px] font-semibold text-on-surface-variant uppercase">{label}</span>{children}</label>;
}

let empCache: Employee[] | null = null;
export function useActiveEmployees() {
  const [emps, setEmps] = useState<Employee[]>(empCache ?? []);
  useEffect(() => {
    if (empCache) return;
    apiClient.employees().then((r) => { empCache = r.data.filter((e) => e.status === "ACTIVE" && !e.codePending).sort((a, b) => a.name.localeCompare(b.name)); setEmps(empCache); }).catch(() => {});
  }, []);
  return emps;
}

// search-and-pick one active employee
export function EmployeeSelect({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  const emps = useActiveEmployees();
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (ev: PointerEvent) => { if (ref.current && !ref.current.contains(ev.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", close); return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const cur = emps.find((e) => e.employeeCode === value);
  const list = useMemo(() => emps.filter((e) => !q || `${e.name} ${e.employeeCode} ${e.territory}`.toLowerCase().includes(q.toLowerCase())).slice(0, 40), [emps, q]);
  return (
    <div ref={ref} className="relative">
      <input value={open ? q : cur ? `${cur.name} (${cur.employeeCode})` : q} onFocus={() => { setOpen(true); setQ(""); }} onChange={(e) => setQ(e.target.value)} placeholder="Search employee name / code" className={`${cls.input} w-full`} />
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1 bg-white dark:bg-gray-900 border border-gray-200 rounded-lg max-h-60 overflow-y-auto py-1" style={{ boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
          {list.map((e) => (
            <button key={e.employeeCode} type="button" onClick={() => { onChange(e.employeeCode); setOpen(false); }} className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100">
              <strong>{e.name}</strong> <span className="text-on-surface-variant">#{e.employeeCode} · {e.territory}</span>
            </button>
          ))}
          {list.length === 0 && <div className="px-3 py-3 text-sm text-gray-400">{emps.length ? "Nothing found" : "Loading…"}</div>}
        </div>
      )}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = "Search name, code, HQ…" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="relative">
      <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-variant text-[18px]">search</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={`${cls.input} pl-9 w-64`} />
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, [string, string, string]> = {
    DRAFT: ["Draft", "#ffedd5", "#9a3412"], HR_APPROVED: ["HR Approved", "#dbeafe", "#1e40af"], LOCKED: ["Locked", "#dcfce7", "#166534"],
    ACTIVE: ["Active", "#dcfce7", "#166534"], CLOSED: ["Closed", "#f1f5f9", "#475569"], PENDING: ["Pending", "#ffedd5", "#9a3412"],
    APPLIED: ["Paid in payroll", "#dcfce7", "#166534"], APPROVED: ["Approved", "#dbeafe", "#1e40af"],
  };
  const [l, bg, fg] = map[status] ?? [status, "#f1f5f9", "#475569"];
  return <span className="text-[12px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap" style={{ background: bg, color: fg }}>{l}</span>;
}

export const matches = (q: string, ...v: unknown[]) => !q || v.map((x) => String(x ?? "")).join(" ").toLowerCase().includes(q.toLowerCase());

export async function exportSheet(file: string, title: string, header: string[], rows: (string | number | null)[][], sheet = "Sheet1") {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([[title], header, ...rows.map((r) => r.map((c) => (c === null ? "" : c)))]);
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, sheet);
  XLSX.writeFile(wb, `${file}.xlsx`);
}

export function Empty({ icon = "inbox", text }: { icon?: string; text: React.ReactNode }) {
  return <div className="p-10 text-center text-on-surface-variant"><span className="material-symbols-outlined text-[40px]" style={{ color: "#ea580c" }}>{icon}</span><p className="mt-2">{text}</p></div>;
}
