"use client";

// Dec 2026 -- HR "Options" tools. One row of real buttons (no tab bar + cards twice).
import Link from "next/link";
import { usePathname } from "next/navigation";

export const OPTION_TOOLS = [
  { href: "/options/dcr-edit", label: "DCR Edit", icon: "edit_note", text: "Find a field rep's DCR by month and correct it. The rep and their manager are told what changed." },
  { href: "/options/leave-cancellation", label: "Leave Cancellation (After Approval)", icon: "event_busy", text: "Cancel leave the reporting manager already approved. It stops counting in balance and payroll." },
  { href: "/options/change-code", label: "Change Employee Code", icon: "badge", text: "Correct a wrong employee code. Login, team and every record move to the new code." },
  { href: "/options/dcr-report", label: "DCR Report", icon: "summarize", text: "Daily Call Report - View, Status, Not Approved, Not Submitted and more (same as Admin)." },
  { href: "/options/remove-dummy-data", label: "Remove Dummy Data", icon: "delete_sweep", text: "Find the demo / test employees (codes that are not E0001 style) and remove them and their records." }
];

export function OptionsNav() {
  const path = usePathname() || "";
  return (
    <div className="flex flex-wrap items-center gap-2">
      {OPTION_TOOLS.map((i) => {
        const on = path === i.href;
        return (
          <Link key={i.href} href={i.href}
            className="flex items-center gap-2 h-10 px-4 rounded-lg border text-sm font-semibold shadow-sm transition-colors"
            style={on ? { background: "#ea580c", borderColor: "#ea580c", color: "#fff" } : { background: "#fff", borderColor: "#e5e7eb", color: "#374151" }}>
            <span className="material-symbols-outlined text-[18px]">{i.icon}</span>{i.label}
          </Link>
        );
      })}
    </div>
  );
}
