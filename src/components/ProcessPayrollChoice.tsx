"use client";

// Dec 2026 (HR): Process Payroll asks "with arrears" or "without arrears".
// With = pending arrears of the month (salary revision arrears, LOP reversal, manual) are added.
// Without = they stay pending (can be added later by processing again with arrears); arrears already in draft rows are taken back.
export function ProcessPayrollChoice({ title, onPick, onClose }: { title: string; onPick: (includeArrears: boolean) => void; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl w-full max-w-md p-6 flex flex-col gap-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold">{title}</h3>
        <p className="text-sm text-gray-600">New rows are made for employees without one; draft rows are updated. Approved / locked rows are not changed.</p>
        <div className="rounded-lg p-3 text-sm" style={{ background: "#fff7ed", color: "#9a3412" }}>
          <strong>With arrears</strong>: salary revision arrears, LOP reversals and other arrears of this month are added.<br />
          <strong>Without arrears</strong>: they are not paid now (they stay pending); arrears already added to draft rows are taken out.
        </div>
        <div className="flex flex-col sm:flex-row justify-end gap-2">
          <button type="button" onClick={onClose} className="h-10 px-4 rounded-lg border border-gray-300 text-sm font-semibold">Cancel</button>
          <button type="button" onClick={() => onPick(false)} className="h-10 px-4 rounded-lg border text-sm font-semibold" style={{ borderColor: "#ea580c", color: "#ea580c" }}>Process without arrears</button>
          <button type="button" onClick={() => onPick(true)} className="h-10 px-4 rounded-lg text-white text-sm font-semibold" style={{ background: "#ea580c" }}>Process with arrears</button>
        </div>
      </div>
    </div>
  );
}
