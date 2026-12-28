"use client";

// Dec 2026 -- HR Options: Update / Delete tools (copied from Admin > Options > Update/Delete).
import Link from "next/link";
import { OptionsNav } from "@/components/OptionsNav";

const TOOLS = [
  { href: "/options/dcr-edit", title: "DCR Edit", icon: "edit_note", text: "Find a field rep's DCR by month and correct it (date, work type, hospital, notes, times, follow-up). The rep and their manager are told what changed." },
  { href: "/options/leave-cancellation", title: "Leave Cancellation (After Approval)", icon: "event_busy", text: "Cancel leave that the reporting manager already approved. The leave becomes Cancelled everywhere, with the reason, and stops counting in balance and payroll." },
  { href: "/options/change-code", title: "Change Employee Code", icon: "badge", text: "Correct a wrong employee code. The login, team and every record of the employee move to the new code. Check first, then change." },
];

export default function OptionsPage() {
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Update / Delete</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">Options</h1>
        <p className="text-on-surface-variant mt-0.5">Correction tools for HR. Every change is saved in the audit log.</p>
      </section>
      <OptionsNav />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="bg-surface-container-lowest rounded-xl shadow-sm p-space-md flex flex-col gap-3 hover:shadow-md transition-shadow border border-transparent hover:border-orange-200">
            <span className="w-11 h-11 rounded-lg flex items-center justify-center" style={{ background: "#fff7ed" }}><span className="material-symbols-outlined" style={{ color: "#ea580c" }}>{t.icon}</span></span>
            <div className="font-headline-sm text-headline-sm font-semibold">{t.title}</div>
            <p className="text-sm text-on-surface-variant">{t.text}</p>
            <span className="text-sm font-semibold flex items-center gap-1" style={{ color: "#ea580c" }}>Open<span className="material-symbols-outlined text-[16px]">arrow_forward</span></span>
          </Link>
        ))}
      </div>
    </div>
  );
}
