"use client";

// Dec 2026 -- greytHR-style Payroll menu bar shown on every payroll page:
// Overview | Payroll Inputs | Process | Verify | Payout | Setup.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Item = { label: string; href?: string };
const MENUS: { label: string; href?: string; items?: Item[] }[] = [
  { label: "Overview", href: "/payroll" },
  {
    label: "Payroll Inputs",
    items: [
      { label: "Salary", href: "/payroll/salary" },
      { label: "Stop Salary Processing", href: "/payroll#stop-salary" },
      { label: "Loan", href: "/payroll/loans" }, { label: "Salary Revisions", href: "/payroll/revisions" },
      { label: "Income Tax", href: "/payroll/income-tax" }, { label: "Reimbursement", href: "/payroll/reimbursement" },
      { label: "Employee LOP Days", href: "/payroll/lop-days" }, { label: "Arrears", href: "/payroll/arrears" },
      { label: "Release Salary", href: "/payroll/release-salary" },
      { label: "Final Settlement", href: "/exit" },
    ],
  },
  { label: "Process", items: [{ label: "Run Payroll", href: "/payroll/run" }, { label: "Payroll Hold Queue", href: "/payroll/hold-queue" }] },
  { label: "Verify", items: [{ label: "Salary Statement", href: "/payroll/statement" }, { label: "Salary Register", href: "/payroll/register" }, { label: "Payroll Difference", href: "/payroll/register?tab=difference" }] },
  { label: "Payout", items: [{ label: "Bank Transfer", href: "/payroll/payout" }, { label: "Cash Payout", href: "/payroll/payout?tab=cash" }] },
  { label: "Setup", items: [{ label: "Payroll Settings", href: "/settings/payroll" }] },
];

export function PayrollNav() {
  const path = usePathname() || "";
  const [open, setOpen] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(null); };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const activeMenu = (m: (typeof MENUS)[number]) => (m.href ? path === m.href : (m.items || []).some((i) => i.href && path === i.href.split(/[#?]/)[0] && i.href !== "/payroll#stop-salary"));

  return (
    <div ref={ref} className="flex flex-wrap items-center gap-1 bg-surface-container-lowest rounded-xl shadow-sm px-2 py-1.5">
      <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-label-lg text-label-lg" style={{ background: "rgba(249,115,22,0.1)", color: "#ea580c" }}>
        <span className="material-symbols-outlined text-[18px]">payments</span>Payroll
      </span>
      {MENUS.map((m) => {
        const act = activeMenu(m);
        if (m.href) return (
          <Link key={m.label} href={m.href} className={`px-3 py-1.5 rounded-lg font-label-lg text-label-lg transition-colors ${act ? "text-primary" : "text-on-surface hover:bg-surface-container-low"}`} style={act ? { color: "#ea580c" } : undefined}>{m.label}</Link>
        );
        return (
          <div key={m.label} className="relative">
            <button type="button" onClick={() => setOpen(open === m.label ? null : m.label)}
              className={`flex items-center gap-0.5 px-3 py-1.5 rounded-lg font-label-lg text-label-lg transition-colors ${open === m.label ? "bg-surface-container-low" : "hover:bg-surface-container-low"}`} style={act ? { color: "#ea580c" } : undefined}>
              {m.label}<span className="material-symbols-outlined text-[18px]">{open === m.label ? "expand_less" : "expand_more"}</span>
            </button>
            {open === m.label && (
              <div className="absolute left-0 z-50 mt-1 min-w-[230px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg py-1.5" style={{ boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }}>
                {(m.items || []).map((i) => i.href ? (
                  <Link key={i.label} href={i.href} onClick={() => setOpen(null)} className="flex items-center gap-2 px-4 py-2 text-[14px] hover:bg-gray-100 dark:hover:bg-gray-800">
                    <span className="w-1.5 h-1.5 rounded-full" style={{ background: "#ea580c" }} />{i.label}
                  </Link>
                ) : (
                  <div key={i.label} className="flex items-center gap-2 px-4 py-2 text-[14px] text-gray-400 cursor-not-allowed">
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-300" />{i.label}<span className="ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">Soon</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
