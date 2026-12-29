"use client";

// One dropdown design for the whole HR portal (Dec 2026) - the same look as the Employee Directory /
// Dashboard dropdowns: white rounded list, selected row light orange with an orange left bar.
// Drop-in for a native <select>: same props (value, onChange(e) with e.target.value, disabled,
// className) and the same <option> children, so `<select ...>` can simply become `<Dropdown ...>`.
import { Children, Fragment, isValidElement, useEffect, useRef, useState, type ReactNode } from "react";

type Opt = { value: string; label: ReactNode; text: string; disabled?: boolean };
const textOf = (n: ReactNode): string => {
  if (n === null || n === undefined || typeof n === "boolean") return "";
  if (typeof n === "string" || typeof n === "number") return String(n);
  if (Array.isArray(n)) return n.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(n)) return textOf(n.props.children);
  return "";
};
function collect(children: ReactNode, out: Opt[] = []): Opt[] {
  Children.forEach(children, (c) => {
    if (!isValidElement<{ children?: ReactNode; value?: unknown; disabled?: boolean; label?: string }>(c)) return;
    if (c.type === Fragment || c.type === "optgroup") { collect(c.props.children, out); return; }
    if (c.type === "option") {
      const text = textOf(c.props.children) || s(c.props.label);
      out.push({ value: c.props.value === undefined ? text : s(c.props.value), label: c.props.children ?? text, text, disabled: c.props.disabled });
    }
  });
  return out;
}
const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
// keep only layout classes (width / flex / grid) from the old <Dropdown> className
const layoutOnly = (cls?: string) => s(cls).split(/\s+/).filter((c) => /^((sm|md|lg|xl):)?(w-|min-w-|max-w-|flex-|grow|shrink|basis-|col-span|self-|m[trblxy]?-|order-)/.test(c)).join(" ");

export function Dropdown({ value, onChange, children, disabled, className, placeholder, title, id, name }: {
  value?: string | number | readonly string[]; onChange?: (e: { target: { value: string; name?: string } }) => void; children?: ReactNode;
  disabled?: boolean; className?: string; placeholder?: string; title?: string; id?: string; name?: string; required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const [up, setUp] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", close); document.removeEventListener("keydown", esc); };
  }, [open]);
  const options = collect(children);
  const cur = options.find((o) => o.value === s(value));
  const many = options.length > 12;
  const shown = many && q ? options.filter((o) => o.text.toLowerCase().includes(q.toLowerCase())) : options;
  const toggle = () => {
    if (disabled) return;
    if (!open && btn.current) { const r = btn.current.getBoundingClientRect(); setUp(window.innerHeight - r.bottom < 300 && r.top > 300); }
    setOpen((o) => !o); setQ("");
  };
  return (
    <div ref={ref} className={`relative ${layoutOnly(className) || "w-full"}`} id={id} title={title}>
      <button ref={btn} type="button" disabled={disabled} onClick={toggle}
        className="w-full h-10 px-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-left flex items-center justify-between gap-2 focus:outline-none disabled:opacity-60"
        style={open ? { borderColor: "#f97316", boxShadow: "0 0 0 2px rgba(249,115,22,0.15)" } : undefined}>
        <span className={`truncate ${cur && cur.text ? "text-gray-900 dark:text-gray-100" : "text-gray-400"}`}>{cur && cur.text ? cur.label : placeholder || cur?.label || "Select"}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" className="shrink-0" style={{ transform: open ? "rotate(180deg)" : undefined }}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className={`absolute left-0 z-[130] min-w-full w-max max-w-[420px] bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 ${up ? "bottom-full mb-1" : "mt-1"}`}
          style={{ borderRadius: 6, boxShadow: "0 10px 25px rgba(0,0,0,0.1)", padding: "6px 0" }}>
          {many && <div className="px-2 pb-1.5"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search..." className="w-full h-9 px-3 rounded border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none focus:border-orange-500" /></div>}
          <div className="overflow-y-auto" style={{ maxHeight: 280 }}>
            {shown.length === 0 && <div className="px-4 py-2 text-sm text-gray-400">No options</div>}
            {shown.map((o, i) => {
              const sel = o.value === s(value);
              return (
                <button key={`${o.value}-${i}`} type="button" disabled={o.disabled}
                  onClick={() => { onChange?.({ target: { value: o.value, name } }); setOpen(false); }}
                  className={`block w-full text-left disabled:opacity-40 ${sel ? "" : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-900 dark:text-gray-100"}`}
                  style={{ padding: "8px 16px", fontSize: 13, borderLeft: sel ? "3px solid #f97316" : "3px solid transparent", background: sel ? "rgba(249,115,22,0.1)" : undefined, color: sel ? "#f97316" : undefined, fontWeight: sel ? 600 : 400 }}>
                  {o.label || <span className="text-gray-400">-</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
