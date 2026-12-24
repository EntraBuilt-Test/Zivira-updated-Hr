"use client";

// Dec 2026 (test, HR Employee Directory only) -- a manager's DIRECT team as overlapping round initials.
// Closed: 3 circles + "+N". Click: opens out (springy) to show up to 8, with "+N more" linking to the Organogram.
// Circle colour = designation level (same family as the Organogram). Hover = name + code, click a circle = profile.
import Link from "next/link";
import { useState } from "react";

export type TeamMember = { employeeCode: string; name: string; designation?: string };

function colourOf(d?: string) {
  const u = String(d ?? "").toUpperCase();
  if (/BUSINESS HEAD|DIRECTOR|GENERAL MANAGER|NATIONAL/.test(u)) return "#0f172a";
  if (/ZONAL|ZBM|SALES MANAGER/.test(u)) return "#7c3aed";
  if (/REGIONAL|RBM/.test(u)) return "#2563eb";
  if (/AREA|ABM/.test(u)) return "#059669";
  if (/BUSINESS EXECUTIVE|\bBE\b/.test(u)) return "#ea580c";
  return "#64748b";
}
const initial = (n: string) => n.trim().charAt(0).toUpperCase() || "?";

const SHOW_CLOSED = 3;
const SHOW_OPEN = 8;
const SIZE = 32;

export function TeamStack({ members }: { members: TeamMember[] }) {
  const [open, setOpen] = useState(false);
  if (!members.length) return <span className="text-on-surface-variant">—</span>;
  const shown = members.slice(0, SHOW_OPEN);
  const hiddenWhenClosed = Math.max(0, members.length - SHOW_CLOSED);
  const moreWhenOpen = Math.max(0, members.length - SHOW_OPEN);
  const ease = "all .3s cubic-bezier(.34,1.56,.64,1)";

  return (
    <div className="inline-flex items-center gap-2">
      {/* a div (not <button>): links inside a button are not valid HTML */}
      <div role="button" tabIndex={0} onClick={() => setOpen((v) => !v)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setOpen((v) => !v); } }} aria-expanded={open}
        title={open ? "Close" : `Show team (${members.length})`}
        className="inline-flex items-center cursor-pointer">
        {shown.map((m, i) => {
          const extra = i >= SHOW_CLOSED;
          const visible = open || !extra;
          return (
            <Link key={m.employeeCode} href={`/employees/${encodeURIComponent(m.employeeCode)}`}
              onClick={(e) => { if (!open) { e.preventDefault(); } else e.stopPropagation(); }}
              title={`${m.name} (${m.employeeCode})${m.designation ? ` · ${m.designation}` : ""}`}
              className="rounded-full text-white font-semibold flex items-center justify-center overflow-hidden shrink-0"
              style={{
                width: visible ? SIZE : 0, height: SIZE, opacity: visible ? 1 : 0,
                marginLeft: i === 0 ? 0 : visible ? (open ? 4 : -10) : 0,
                border: visible ? "2px solid #fff" : "0 solid #fff",
                background: colourOf(m.designation), fontSize: 12, transition: ease,
                boxShadow: visible ? "0 1px 3px rgba(0,0,0,.15)" : "none",
              }}>
              {initial(m.name)}
            </Link>
          );
        })}
        {(!open ? hiddenWhenClosed : moreWhenOpen) > 0 && (
          <span className="rounded-full bg-white flex items-center justify-center font-bold text-on-surface shrink-0"
            style={{ width: 30, height: 30, marginLeft: open ? 4 : -8, fontSize: 11, boxShadow: "0 4px 12px rgba(0,0,0,.1)", transition: ease }}>
            +{!open ? hiddenWhenClosed : moreWhenOpen}
          </span>
        )}
      </div>
      {open && moreWhenOpen > 0 && <Link href="/organogram" className="text-[12px] font-semibold whitespace-nowrap" style={{ color: "#ea580c" }}>View all</Link>}
      {!open && <span className="text-[12px] text-on-surface-variant whitespace-nowrap">{members.length}</span>}
    </div>
  );
}
