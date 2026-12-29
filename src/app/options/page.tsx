"use client";

// Dec 2026 -- HR Options: one button per tool (copied from Admin > Options > Update/Delete + HR tools).
import Link from "next/link";
import { OPTION_TOOLS } from "@/components/OptionsNav";

export default function OptionsPage() {
  return (
    <div className="flex flex-col w-full font-body-md text-on-surface gap-space-md">
      <section>
        <span className="font-label-xs-caps text-label-xs-caps text-primary uppercase tracking-wider">Update / Delete</span>
        <h1 className="font-headline-lg text-headline-lg tracking-tight">Options</h1>
        <p className="text-on-surface-variant mt-0.5">Correction tools for HR. Every change is saved in the audit log.</p>
      </section>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-md">
        {OPTION_TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="group flex items-start gap-3 p-space-md rounded-xl border border-gray-200 bg-white shadow-sm hover:shadow-md hover:border-orange-300 transition-all">
            <span className="w-11 h-11 rounded-lg flex items-center justify-center shrink-0" style={{ background: "#fff7ed" }}><span className="material-symbols-outlined" style={{ color: "#ea580c" }}>{t.icon}</span></span>
            <span className="flex flex-col gap-1 min-w-0">
              <span className="font-semibold text-gray-900 group-hover:text-orange-600">{t.label}</span>
              <span className="text-sm text-on-surface-variant">{t.text}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
