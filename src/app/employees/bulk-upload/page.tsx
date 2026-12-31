"use client";

// Bulk Upload -- moved here from the Admin app (Upload menu). HR uploads the
// employee (Salesforce), leave and holiday Excel files. Same backend upload
// tools as before; the backend now accepts these three only from HR.

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient, type HrUploadLogRow, type HrUploadResult } from "@/lib/api-client";
import { Dropdown } from "@/components/Dropdown";

type ToolKey = "hr-employee-master" | "hr-ctc-revision" | "hr-reporting" | "hr-leave-entitlement" | "field-force" | "leave-bulk-upload" | "holiday-fixation";
const TOOLS: { key: ToolKey; title: string; tab: string; sheet: string; notes: string[] }[] = [
  {
    key: "hr-employee-master", tab: "Employee Master (HR sheet)", title: "Employee Master - HR master sheet (all details)", sheet: "HR_Employee_Master",
    notes: [
      "Upload the HR master sheet as it is. Title rows and the empty first column are fine.",
      "Its CTC tab is read too: each salary row is matched to the employee by code, else by name; the 'Appraisal / Market Correction' columns are saved as the revision from that date. Names that do not match are listed after the upload.",
      "One new joiner's salary: open the employee > Salary (CTC) tab > + Add CTC.",
      "Key = Employeecode. Existing employees are updated, new ones are added and get a login (username = code, password = 'password').",
      "Empty cells never delete existing data.",
      "Reporting managers are NOT set here - use the Reporting Managers tab (or the Organogram). A manager column in this file is ignored.",
      "Last column = Confirmed / Probation / Trainee (Employee Status).",
      "If a code already belongs to a different person in the system, that row is rejected - check the code."
    ]
  },
  {
    key: "hr-ctc-revision", tab: "CTC Revision", title: "CTC Revision - salary card (CURRENT and REVISED)", sheet: "CTC_Revision",
    notes: [
      "One card per employee, one under the other: EMP Code, EMP Name, Revision From, then HEADS / CURRENT / REVISED from BASIC down to TOTAL CTC.",
      "Revision From = date the revised salary starts (dd/mm/yyyy). Payroll uses the revised salary from that date, the current one before it.",
      "The employee must already exist. Uploading again replaces both salaries of the employees in the file.",
      "HR's own card layout works too (the second 'GROSS MONTHLY' line is read as the annual gross)."
    ]
  },
  {
    key: "hr-reporting", tab: "Reporting Managers", title: "Reporting Managers - who reports to whom (Organogram)", sheet: "HR_Reporting",
    notes: [
      "Upload Organogram_Reporting_Check.xlsx (sheet 'Reporting') after checking it. Only 'Employee Code' and 'Manager Code' are used.",
      "Manager Code = the employee code of the manager. NONE = top of the chart (no manager). Empty = leave the manager as it is.",
      "Rows with Employee Code = VACANT are open posts (Designation, Division, HQ, Manager Code). They replace all saved VACANT posts.",
      "A row that would make a loop (A reports to B and B reports to A) is rejected.",
      "The Manager app uses the same reporting lines (teams, DCR and leave approvals).",
      "Optional 'Effective Date' column (dd/mm/yyyy) = date the manager took effect (Organogram export)."
    ]
  },
  {
    key: "hr-leave-entitlement", tab: "Leave Entitlement", title: "Leave Entitlement - yearly CL / PL / SL / LOP per employee", sheet: "Leave_Entitlement",
    notes: [
      "One row per employee and year: Employee Code, Year, CL, PL, SL, LOP (days the employee is eligible for).",
      "Employee Name is only for checking. An empty CL / PL / SL / LOP cell leaves that number as it is.",
      "Uploading again replaces the numbers. Balance = eligibility minus APPROVED leave of that year (calculated automatically).",
      "The same numbers show in HR > Leave Entitlement, and as the balance in the Field / Manager apps."
    ]
  },
  {
    key: "field-force", tab: "Employees (Salesforce)", title: "Salesforce Upload - add / update employees", sheet: "UPL_SalesForce",
    notes: [
      "Sheet name must be 'UPL_SalesForce' (download the format below).",
      "New employees get a login automatically: username = employee code (small letters), password = 'password'.",
      "Reporting Manager can be the manager's employee code or exact name.",
      "Don't use special formats (colours, merged cells) in the Excel file."
    ]
  },
  {
    key: "leave-bulk-upload", tab: "Leave Upload", title: "Leave Upload - opening leave balances", sheet: "Leave_Upload",
    notes: ["Sheet name must be 'Leave_Upload'.", "Choose the Financial Year before uploading."]
  },
  {
    key: "holiday-fixation", tab: "Holiday Upload", title: "Holiday Fixation Bulk Upload", sheet: "UPL_Holiday_Fixation",
    notes: ["Sheet name must be 'UPL_Holiday_Fixation'.", "Date format must be YYYY-MM-DD.", "Don't use special formats in the Excel file."]
  }
];

const pad2 = (n: number) => String(n).padStart(2, "0");
const fmtTime = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? "" : `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const curFy = () => { const n = new Date(); return n.getMonth() >= 3 ? n.getFullYear() : n.getFullYear() - 1; };
const ORANGE = "#ea580c";

function ToolPanel({ tool }: { tool: (typeof TOOLS)[number] }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<HrUploadResult | null>(null);
  const [err, setErr] = useState("");
  const [deactivate, setDeactivate] = useState(false);
  const [fy, setFy] = useState(curFy());
  const [history, setHistory] = useState<HrUploadLogRow[] | null>(null);
  const [histErr, setHistErr] = useState("");

  async function loadHistory() {
    try { const r = await apiClient.uploadLog(tool.key); setHistory(r.data); setHistErr(""); }
    catch (e) { setHistErr(e instanceof Error ? e.message : "Could not load the upload history"); }
  }
  useEffect(() => { void loadHistory(); }, [tool.key]); // eslint-disable-line react-hooks/exhaustive-deps

  async function upload() {
    if (!file) { setErr("Choose the Excel file first"); return; }
    if (deactivate && !window.confirm("'Switch off all employees who are NOT in this file' is ticked.\n\nEvery employee NOT in this file will become Inactive and their login will stop working.\nRows of this file that are rejected will also be switched off.\n\nContinue?")) return;
    setBusy(true); setErr(""); setResult(null);
    const fields: Record<string, string> = {};
    if (deactivate) fields.deactivate = "true";
    if (tool.key === "leave-bulk-upload") fields.fy = String(fy);
    try {
      const r = await apiClient.uploadToolImport(tool.key, file, fields);
      setResult(r.data);
      if (r.data.uploaded) { setFile(null); setFileKey((k) => k + 1); setDeactivate(false); }
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed"); }
    finally { setBusy(false); void loadHistory(); }
  }
  const dl = (p: Promise<unknown>) => p.catch((e) => setErr(e instanceof Error ? e.message : "Download failed"));
  const good = result && !err && result.uploaded && result.failed === 0 && !result.fileErrors.length;
  const statusText = err || (result ? (result.fileErrors.length ? `Upload failed - ${result.fileErrors[0]}` : result.outcome) : "");
  const years = [curFy() - 2, curFy() - 1, curFy(), curFy() + 1];

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-6">
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">{tool.title}</h2>
        <div className="grid md:grid-cols-2 gap-6">
          <div className="flex flex-col gap-4">
            {tool.key === "leave-bulk-upload" && (
              <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">
                Financial Year
                <Dropdown className="h-10 px-3 rounded-md border border-gray-300 bg-white text-sm w-48" value={fy} onChange={(e) => setFy(Number(e.target.value))}>
                  {years.map((y) => <option key={y} value={y}>{y}-{String(y + 1).slice(2)}</option>)}
                </Dropdown>
              </label>
            )}
            <label className="flex flex-col gap-1 text-sm font-medium text-gray-600">
              Excel file
              <input
                key={fileKey}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); setErr(""); }}
                className="text-sm file:mr-3 file:px-4 file:py-1.5 file:rounded-md file:border file:border-orange-500 file:bg-orange-50 file:text-orange-700 file:font-semibold file:cursor-pointer"
              />
            </label>
            {(tool.key === "field-force" || tool.key === "hr-employee-master") && (
              <label className="flex items-start gap-2 text-sm rounded-lg p-2.5" style={{ color: "#b91c1c", background: "#fef2f2", border: "1px solid #fecaca" }}>
                <input type="checkbox" className="mt-0.5" checked={deactivate} onChange={(e) => setDeactivate(e.target.checked)} />
                <span>
                  <strong>Switch off all employees who are NOT in this file</strong>
                  <span className="block text-xs mt-0.5" style={{ color: "#7f1d1d" }}>They become Inactive and their login stops working. Their old DCRs / reports stay. Use only with the full master file.</span>
                </span>
              </label>
            )}
            <div className="flex gap-3 items-center">
              <button type="button" disabled={busy} onClick={() => void upload()} className="px-6 h-10 rounded-md text-white text-sm font-semibold disabled:opacity-60" style={{ background: ORANGE }}>
                {busy ? "Uploading..." : "Upload"}
              </button>
              <button type="button" onClick={() => dl(apiClient.uploadToolTemplate(tool.key, {}, `${tool.sheet}.xlsx`))} className="px-4 h-10 rounded-md border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50">
                Download Excel format
              </button>
            </div>
          </div>
          <div className="rounded-lg border p-4 text-sm" style={{ borderColor: "#fdba74", background: "#fff7ed", color: "#431407" }}>
            <div className="font-semibold mb-1" style={{ color: "#9a3412" }}>Note</div>
            <ol className="list-decimal pl-5 space-y-1">{tool.notes.map((n) => <li key={n}>{n}</li>)}</ol>
          </div>
        </div>
        {statusText && (
          <div className="mt-4 text-center font-bold" style={{ color: good ? "#067a06" : "#e00000" }}>
            {statusText}
            {result && result.deactivated > 0 ? (
              <div className="text-xs font-normal mt-1" style={{ color: "#b45309" }}>
                {result.deactivated} employee(s) were switched off first; the {result.ok} employee(s) in this file are active again. Old employees not in the file stay Inactive.
              </div>
            ) : null}
            {result?.autoCreatedManagers?.length ? (
              <div className="text-xs font-normal text-gray-500 mt-1">
                {result.autoCreatedManagers.length} manager(s) auto-created with code pending ({result.autoCreatedManagers.map((m) => `${m.code} ${m.name}`).join("; ")}). Complete them from Employee Directory → ⋮ → Complete details.
              </div>
            ) : null}
            {result?.warnings?.length ? (
              <div className="mt-3 text-left text-xs font-normal rounded-lg p-3 max-h-60 overflow-auto" style={{ background: "#fffbeb", color: "#78350f", border: "1px solid #fde68a" }}>
                <div className="font-semibold mb-1">Notes ({result.warnings.length})</div>
                <ul className="list-disc pl-5 space-y-0.5">{result.warnings.slice(0, 200).map((w, i) => <li key={i}>{w.row ? `Row ${w.row}: ` : ""}{w.reason}</li>)}</ul>
              </div>
            ) : null}
            {result?.mergedManagers?.length ? (
              <div className="text-xs font-normal text-gray-500 mt-1">{result.mergedManagers.length} pending manager(s) completed by this file.</div>
            ) : null}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 overflow-hidden">
        <div className="px-5 py-3 font-semibold text-gray-900 dark:text-white border-b border-gray-200 dark:border-gray-800">Upload History</div>
        {histErr && <div className="px-5 py-2 text-sm" style={{ color: "#e00000" }}>{histErr}</div>}
        <div className="overflow-auto" style={{ maxHeight: 420 }}>
          <table className="w-full border-collapse text-sm">
            <thead className="sticky top-0">
              <tr>{["S.No", "Uploaded Time", "File Name", "Records", "Reason", "Uploaded by", "Not Uploaded List"].map((h) => <th key={h} className="text-left px-3 py-2 bg-gray-50 border-b border-gray-200 whitespace-nowrap font-semibold text-gray-700">{h}</th>)}</tr>
            </thead>
            <tbody>
              {history && history.length === 0 && <tr><td colSpan={7} className="text-center text-gray-400 py-6">No uploads yet</td></tr>}
              {(history ?? []).map((h, i) => (
                <tr key={h.id} className="border-b border-gray-100 hover:bg-gray-50">
                  <td className="px-3 py-2 text-center">{i + 1}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{fmtTime(h.uploadedAt)}</td>
                  <td className="px-3 py-2 break-all">{h.fileName}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    <span className="inline-block px-2 rounded-full text-xs font-semibold" style={{ background: "#dcfce7", color: "#166534" }}>Success: {h.success}</span>{" "}
                    <span className="inline-block px-2 rounded-full text-xs font-semibold" style={{ background: "#fee2e2", color: "#991b1b" }}>Rejected: {h.rejected}</span>
                  </td>
                  <td className="px-3 py-2" style={{ color: h.topReason ? "#991b1b" : undefined }}>{h.topReason || "-"}</td>
                  <td className="px-3 py-2 whitespace-nowrap">{h.uploadedBy}</td>
                  <td className="px-3 py-2 whitespace-nowrap">
                    {h.rejected > 0 ? <button type="button" className="underline text-blue-600" onClick={() => dl(apiClient.uploadLogNotUploaded(tool.key, h.id, h.fileName))}>Not Uploaded List</button> : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function BulkUploadPage() {
  const [active, setActive] = useState<ToolKey>("hr-employee-master");
  const tool = TOOLS.find((t) => t.key === active)!;
  return (
    <div className="flex flex-col w-full gap-5">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-3">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: ORANGE }}>Moved from Admin</span>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Bulk Upload</h1>
          <p className="text-sm text-gray-500">Upload employees, leave balances and holidays from Excel. Admin can no longer do these uploads.</p>
        </div>
        <Link href="/employees" className="px-4 h-10 inline-flex items-center rounded-md border border-gray-300 text-sm font-semibold text-gray-700 hover:bg-gray-50">← Back to Employee Directory</Link>
      </div>
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-800">
        {TOOLS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setActive(t.key)}
            className="px-4 py-2.5 text-sm font-semibold -mb-px"
            style={active === t.key ? { color: ORANGE, borderBottom: `2px solid ${ORANGE}` } : { color: "#6b7280", borderBottom: "2px solid transparent" }}
          >
            {t.tab}
          </button>
        ))}
      </div>
      <ToolPanel key={tool.key} tool={tool} />
    </div>
  );
}
