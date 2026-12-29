"use client";

// HR copy of Admin's report "Excel" button (Dec 2026). Exports every <table> shown in the report
// to one .xlsx (one sheet per table) with the xlsx library the HR portal already uses.
import { useRef, useState, type ComponentType } from "react";
import { FileSpreadsheet } from "lucide-react";

async function exportTables(el: HTMLElement, fileName: string): Promise<boolean> {
  const tables = Array.from(el.querySelectorAll("table"));
  if (!tables.length) return false;
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  tables.forEach((t, i) => XLSX.utils.book_append_sheet(wb, XLSX.utils.table_to_sheet(t, { raw: false }), `Sheet${i + 1}`));
  XLSX.writeFile(wb, `${fileName}.xlsx`);
  return true;
}

export function ExcelBar({ targetRef, fileName }: { targetRef: React.RefObject<HTMLElement | null>; fileName: string }) {
  const [busy, setBusy] = useState(false);
  async function run() {
    if (!targetRef.current) return;
    setBusy(true);
    try {
      const ok = await exportTables(targetRef.current, fileName);
      if (!ok) window.alert("Run the report first - there is no table to export yet.");
    } catch (err) {
      window.alert(`Excel export failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally { setBusy(false); }
  }
  return (
    <div className="flex justify-end">
      <button type="button" title="Download as .xlsx" disabled={busy} onClick={() => void run()} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-sm disabled:opacity-50">
        <FileSpreadsheet size={16} /> {busy ? "Preparing..." : "Excel"}
      </button>
    </div>
  );
}

export function withExcel<P extends object>(Inner: ComponentType<P>, fileName: string): ComponentType<P> {
  function Wrapped(props: P) {
    const ref = useRef<HTMLDivElement>(null);
    return (
      <div className="space-y-2">
        <ExcelBar targetRef={ref} fileName={fileName} />
        <div ref={ref}><Inner {...props} /></div>
      </div>
    );
  }
  Wrapped.displayName = `WithExcel(${Inner.displayName || Inner.name || "Report"})`;
  return Wrapped;
}
