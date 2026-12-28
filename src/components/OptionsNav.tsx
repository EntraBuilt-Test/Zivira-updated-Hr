"use client";

// Dec 2026 -- HR "Options" tab (same tools as Admin > Options > Update/Delete): DCR Edit, Leave Cancellation.
import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/options/dcr-edit", label: "DCR Edit", icon: "edit_note" },
  { href: "/options/leave-cancellation", label: "Leave Cancellation (After Approval)", icon: "event_busy" },
  { href: "/options/change-code", label: "Change Employee Code", icon: "badge" },
];

export function OptionsNav() {
  const path = usePathname() || "";
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link href="/options" className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg ${path === "/options" ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant"}`}>
        <span className="material-symbols-outlined text-[18px]">tune</span>Options
      </Link>
      {ITEMS.map((i) => (
        <Link key={i.href} href={i.href} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-label-lg text-label-lg ${path === i.href ? "bg-primary-container text-on-primary" : "bg-surface-container-lowest hover:bg-surface-container text-on-surface-variant"}`}>
          <span className="material-symbols-outlined text-[18px]">{i.icon}</span>{i.label}
        </Link>
      ))}
    </div>
  );
}
