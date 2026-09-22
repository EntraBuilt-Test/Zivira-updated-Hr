"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Attendance, type Employee } from "@/lib/api-client";
import { CustomDatePicker } from "@/components/CustomDatePicker";

const STATUS_STYLES: Record<Attendance["status"], string> = {
  PRESENT: "bg-secondary-container/40 text-on-secondary-container",
  ABSENT: "bg-error-container text-on-error-container",
  LEAVE: "bg-surface-container-high text-tertiary"
};

function formatTime(iso?: string | null) {
  if (!iso) return null;
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

function isoToLocalHHMM(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function localDateTimeToISO(dateStr: string, timeStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !d || Number.isNaN(hh) || Number.isNaN(mm)) return undefined;
  return new Date(y, m - 1, d, hh, mm, 0).toISOString();
}

function workingHours(checkInAt?: string | null, checkOutAt?: string | null) {
  if (!checkInAt) return null;
  if (!checkOutAt) return "Currently Working";
  const ms = new Date(checkOutAt).getTime() - new Date(checkInAt).getTime();
  if (ms <= 0) return null;
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.round((ms % 3600000) / 60000);
  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}

function workingHoursPercentage(checkInAt?: string | null, checkOutAt?: string | null) {
  if (!checkInAt) return 0;
  let ms = 0;
  if (!checkOutAt) {
    ms = new Date().getTime() - new Date(checkInAt).getTime();
  } else {
    ms = new Date(checkOutAt).getTime() - new Date(checkInAt).getTime();
  }
  if (ms <= 0) return 0;
  const targetMs = 8 * 3600000;
  const pct = Math.min(100, Math.round((ms / targetMs) * 100));
  return pct;
}

export default function AttendanceRegisterPage() {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(today);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<Attendance[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ status: "PRESENT" as Attendance["status"], checkIn: "", checkOut: "" });
  const [isSavingRow, setIsSavingRow] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const month = selectedDate.slice(0, 7);

  const load = () => {
    setIsLoading(true);
    Promise.all([apiClient.employees(), apiClient.attendance({ month })])
      .then(([empRes, attRes]) => {
        setEmployees(empRes.data.filter((e) => e.status === "ACTIVE"));
        setRecords(attRes.data);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const recordsForDate = useMemo(
    () => records.filter((r) => r.attendanceDate?.slice(0, 10) === selectedDate),
    [records, selectedDate]
  );
  const byEmployee = useMemo(() => {
    const map: Record<string, Attendance> = {};
    recordsForDate.forEach((r) => { map[r.employeeCode] = r; });
    return map;
  }, [recordsForDate]);

  const counts = { PRESENT: 0, ABSENT: 0, LEAVE: 0 };
  recordsForDate.forEach((r) => { counts[r.status]++; });

  const openEditor = (employeeCode: string) => {
    const existing = byEmployee[employeeCode];
    setEditForm({
      status: existing?.status ?? "PRESENT",
      checkIn: existing?.checkInAt ? isoToLocalHHMM(existing.checkInAt) : "",
      checkOut: existing?.checkOutAt ? isoToLocalHHMM(existing.checkOutAt) : ""
    });
    setEditingCode(employeeCode);
  };

  const saveRow = async () => {
    if (!editingCode) return;
    setIsSavingRow(true);
    try {
      await apiClient.importAttendance([{
        employeeCode: editingCode,
        attendanceDate: selectedDate,
        status: editForm.status,
        checkInAt: editForm.checkIn ? localDateTimeToISO(selectedDate, editForm.checkIn) : undefined,
        checkOutAt: editForm.checkOut ? localDateTimeToISO(selectedDate, editForm.checkOut) : undefined
      }]);
      toast.success("Attendance saved.");
      setEditingCode(null);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save attendance");
    } finally {
      setIsSavingRow(false);
    }
  };

  const handleImportFile = async (file: File | null) => {
    if (!file) return;
    setIsImporting(true);
    try {
      const text = await file.text();
      const lines = text.trim().split(/\r?\n/);
      const header = lines[0].toLowerCase();
      const startIdx = header.includes("employeecode") ? 1 : 0;
      const rows = lines.slice(startIdx).filter(Boolean).map((line) => {
        const [employeeCode, date, status, checkIn, checkOut] = line.split(",").map((v) => v.trim());
        return {
          employeeCode,
          attendanceDate: date,
          status: (status?.toUpperCase() || "PRESENT") as Attendance["status"],
          checkInAt: checkIn ? `${date}T${checkIn}:00` : undefined,
          checkOutAt: checkOut ? `${date}T${checkOut}:00` : undefined
        };
      });
      if (rows.length === 0) {
        toast.error("No rows found in the file.");
        return;
      }
      const res = await apiClient.importAttendance(rows);
      toast.success(`Imported ${res.data.imported} row(s).${res.data.errors.length ? ` ${res.data.errors.length} error(s).` : ""}`);
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to import file");
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="flex flex-col w-full gap-space-lg font-body-md text-on-surface">
      {/* TOP HEADER & ACTION BAR */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-space-md">
        <div className="flex flex-col">
          <div className="flex items-center gap-space-sm">
            <h1 className="font-headline-lg text-headline-lg text-on-surface">Attendance Register</h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-md text-label-md font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse"></span> Live Stream
            </span>
          </div>
          <p className="font-body-md text-body-md text-on-surface-variant mt-0.5">
            Monitor daily employee attendance, working hours, and correct anomalies in real time.
          </p>
        </div>
        {/* Actions Group */}
        <div className="flex items-center flex-wrap gap-space-sm">
          <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={(e) => handleImportFile(e.target.files?.[0] ?? null)} />
          <button
            onClick={() => fileInputRef.current?.click()}
            disabled={isImporting}
            className="inline-flex items-center gap-space-xs px-3.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-label-lg text-label-lg shadow-sm hover:bg-surface-container transition-all disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">upload_file</span>
            <span>{isImporting ? "Importing..." : "Import Biometric/CSV"}</span>
          </button>
          <button
            disabled
            className="inline-flex items-center gap-space-xs px-3.5 py-2 rounded-lg bg-surface-container-lowest text-on-surface font-label-lg text-label-lg shadow-sm hover:bg-surface-container transition-all cursor-not-allowed opacity-50"
          >
            <span className="material-symbols-outlined text-[18px] text-tertiary">sync</span>
            <span>Sync Readers</span>
          </button>
        </div>
      </div>

      {/* ANOMALY ALERT CALLOUT BANNER */}
      {counts.ABSENT > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md p-space-md rounded-xl bg-error-container/40 shadow-sm">
          <div className="flex items-center gap-space-md">
            <div className="w-9 h-9 rounded-lg bg-error-container text-on-error-container flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-[20px]">warning</span>
            </div>
            <div className="flex flex-col">
              <span className="font-label-lg text-label-lg text-on-surface">{counts.ABSENT} Punch Anomalies Detected Today</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">Review missing punches and absent members for the selected date.</span>
            </div>
          </div>
          <div className="flex items-center gap-space-sm self-end sm:self-auto flex-shrink-0">
            <button className="px-3 py-1.5 rounded-lg bg-surface-container-lowest text-on-surface font-label-md text-label-md shadow-sm hover:bg-surface-container transition-all">
              Review Discrepancies
            </button>
          </div>
        </div>
      )}

      {/* DATE & SHIFT NAVIGATOR STRIP */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md bg-surface-container-lowest p-space-md rounded-xl shadow-sm">
        <div className="flex items-center gap-space-sm flex-wrap">
          <div className="flex items-center bg-surface-container-low rounded-lg p-1">
            <button
              onClick={() => {
                const d = new Date(selectedDate);
                d.setDate(d.getDate() - 1);
                setSelectedDate(d.toISOString().slice(0, 10));
              }}
              className="p-1.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <div className="flex items-center gap-space-xs px-3 py-1 rounded bg-surface-container-lowest text-on-surface shadow-sm font-label-lg text-label-lg">
              <span className="material-symbols-outlined text-[18px] text-primary-container">calendar_today</span>
              <CustomDatePicker value={selectedDate} onChange={setSelectedDate} className="bg-transparent border-none p-0 outline-none w-32" />
            </div>
            <button
              onClick={() => {
                const d = new Date(selectedDate);
                d.setDate(d.getDate() + 1);
                setSelectedDate(d.toISOString().slice(0, 10));
              }}
              className="p-1.5 rounded text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>
          <button 
            onClick={() => setSelectedDate(new Date().toISOString().slice(0,10))}
            className="px-3 py-1.5 rounded-lg bg-surface-container-high text-primary font-label-md text-label-md hover:bg-surface-container-highest transition-colors"
          >
            Today
          </button>
        </div>
        <div className="flex items-center gap-space-md flex-wrap text-on-surface-variant font-body-sm text-body-sm">
          <button onClick={load} className="p-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface transition-colors" title="Refresh Live Attendance">
            <span className="material-symbols-outlined text-[20px]">refresh</span>
          </button>
        </div>
      </div>

      {/* KPI SUMMARY WIDGETS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-space-md">
        <div className="flex flex-col justify-between p-space-md bg-surface-container-lowest rounded-xl shadow-sm relative overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-secondary"></div>
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Present Today</span>
            <span className="material-symbols-outlined text-[20px] text-secondary">check_circle</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-metric-xl text-metric-xl text-on-surface">{counts.PRESENT}</span>
          </div>
        </div>

        <div className="flex flex-col justify-between p-space-md bg-surface-container-lowest rounded-xl shadow-sm relative overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-error"></div>
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">Absent / Unmarked</span>
            <span className="material-symbols-outlined text-[20px] text-error">person_off</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-metric-xl text-metric-xl text-error">{counts.ABSENT}</span>
          </div>
        </div>

        <div className="flex flex-col justify-between p-space-md bg-surface-container-lowest rounded-xl shadow-sm relative overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-tertiary"></div>
          <div className="flex items-center justify-between mb-space-sm">
            <span className="font-label-xs-caps text-label-xs-caps text-on-surface-variant uppercase">On Leave</span>
            <span className="material-symbols-outlined text-[20px] text-tertiary">beach_access</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-metric-xl text-metric-xl text-on-surface">{counts.LEAVE}</span>
          </div>
        </div>
      </div>

      {/* TABLE CONTAINER & CONTROLS */}
      <div className="flex flex-col bg-surface-container-lowest rounded-xl shadow-sm overflow-hidden">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between p-space-md gap-space-md bg-surface-container-lowest">
          <div className="relative flex-1 max-w-md">
            <span className="material-symbols-outlined absolute left-3 top-2.5 text-on-surface-variant text-[20px]">search</span>
            <input className="w-full h-10 pl-10 pr-4 rounded-lg bg-surface-container-low text-on-surface font-body-md text-body-md placeholder-on-surface-variant focus:outline-none focus:bg-surface-container transition-all" placeholder="Search by name, employee code, or department..." type="text"/>
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <table className="w-full text-left font-body-md text-body-md">
            <thead className="bg-surface-container-low/80 text-on-surface-variant font-label-xs-caps text-label-xs-caps uppercase tracking-wider select-none">
              <tr>
                <th className="py-3.5 px-3 pl-gutter" scope="col">Employee</th>
                <th className="py-3.5 px-3" scope="col">Shift & Policy</th>
                <th className="py-3.5 px-3" scope="col">Status</th>
                <th className="py-3.5 px-3" scope="col">In-Punch</th>
                <th className="py-3.5 px-3" scope="col">Out-Punch</th>
                <th className="py-3.5 px-3" scope="col">Logged Duration</th>
                <th className="py-3.5 px-3 pr-gutter text-right" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y-0">
              {isLoading && (
                <tr><td colSpan={7} className="px-6 py-8 text-center text-on-surface-variant">Loading…</td></tr>
              )}
              {!isLoading && employees.length === 0 && (
                <tr><td colSpan={7} className="px-6 py-8 text-center text-on-surface-variant">No active employees found.</td></tr>
              )}
              {employees.map((emp) => {
                const record = byEmployee[emp.employeeCode];
                const hours = workingHours(record?.checkInAt, record?.checkOutAt);
                const pct = workingHoursPercentage(record?.checkInAt, record?.checkOutAt);
                const isEditingRow = editingCode === emp.employeeCode;
                
                return (
                  <tr key={emp.employeeCode} className={`hover:bg-surface-container-low/50 transition-colors group ${!record ? "bg-error-container/20" : ""}`}>
                    <td className="py-3.5 px-3 pl-gutter align-middle">
                      <div className="flex items-center gap-space-sm">
                        <div className="w-9 h-9 rounded-full bg-surface-container-high text-primary font-label-md text-label-md flex items-center justify-center font-bold flex-shrink-0">
                          {emp.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-headline-sm text-headline-sm text-on-surface group-hover:text-primary transition-colors truncate">{emp.name}</span>
                          <div className="flex items-center gap-1.5 text-on-surface-variant font-body-sm text-body-sm">
                            <span>#{emp.employeeCode}</span>
                            <span>•</span>
                            <span className="truncate">{emp.designation || "N/A"}</span>
                          </div>
                        </div>
                      </div>
                    </td>

                    {isEditingRow ? (
                      <>
                        <td className="py-3.5 px-3 align-middle" colSpan={5}>
                          <div className="flex items-center gap-4">
                            <select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as Attendance["status"] }))} className="border border-surface-container-high rounded-lg px-3 py-1.5 bg-surface text-on-surface">
                              <option value="PRESENT">PRESENT</option>
                              <option value="ABSENT">ABSENT</option>
                              <option value="LEAVE">LEAVE</option>
                            </select>
                            <input type="time" value={editForm.checkIn} onChange={(e) => setEditForm((f) => ({ ...f, checkIn: e.target.value }))} className="border border-surface-container-high rounded-lg px-3 py-1.5 bg-surface text-on-surface" />
                            <input type="time" value={editForm.checkOut} onChange={(e) => setEditForm((f) => ({ ...f, checkOut: e.target.value }))} className="border border-surface-container-high rounded-lg px-3 py-1.5 bg-surface text-on-surface" />
                            <button onClick={saveRow} disabled={isSavingRow} className="px-3 py-1.5 rounded-lg bg-primary-container text-on-primary font-label-md text-label-md shadow-sm hover:bg-primary transition-all disabled:opacity-50">Save</button>
                            <button onClick={() => setEditingCode(null)} className="text-on-surface-variant hover:text-on-surface font-label-md">Cancel</button>
                          </div>
                        </td>
                        <td className="py-3.5 pr-gutter pl-3 align-middle text-right"></td>
                      </>
                    ) : (
                      <>
                        <td className="py-3.5 px-3 align-middle">
                          <div className="flex flex-col">
                            <span className="font-label-md text-label-md text-on-surface">General Shift</span>
                            <span className="font-body-sm text-body-sm text-on-surface-variant">09:30 - 18:30</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 align-middle">
                          {record ? (
                            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label-md text-label-md font-medium ${STATUS_STYLES[record.status]}`}>
                              {record.status}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-error-container text-on-error-container font-label-md text-label-md font-semibold">
                              <span className="material-symbols-outlined text-[14px]">error</span>
                              Missed
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 align-middle">
                          <div className="flex flex-col">
                            <span className="font-label-lg text-label-lg text-on-surface">{formatTime(record?.checkInAt) ?? "Missing"}</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 align-middle">
                          <div className="flex flex-col">
                            <span className="font-label-lg text-label-lg text-on-surface">{formatTime(record?.checkOutAt) ?? "Missing"}</span>
                            {!record?.checkOutAt && record?.checkInAt && (
                              <div className="flex items-center gap-1.5 text-on-surface-variant font-body-sm text-body-sm mt-0.5">
                                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse"></span>
                                <span className="font-label-md text-label-md text-on-surface">Active Shift</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-3 align-middle">
                          {record?.checkInAt ? (
                            <div className="flex flex-col gap-1 w-28">
                              <div className="flex justify-between items-baseline">
                                <span className="font-label-lg text-label-lg text-on-surface font-semibold">{hours ?? "0h 0m"}</span>
                              </div>
                              <div className="w-full bg-surface-container-high h-1 rounded-full overflow-hidden">
                                <div className="bg-secondary h-full rounded-full" style={{ width: `${pct}%` }}></div>
                              </div>
                            </div>
                          ) : (
                            <span className="font-body-md text-body-md text-error font-medium">Missing record</span>
                          )}
                        </td>
                        <td className="py-3.5 pr-gutter pl-3 align-middle text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => openEditor(emp.employeeCode)} className="px-2.5 py-1.5 rounded-lg text-primary font-label-md text-label-md hover:bg-surface-container transition-colors">
                              {record ? "Regularize" : "Add Punch"}
                            </button>
                            <button className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors">
                              <span className="material-symbols-outlined text-[18px]">more_vert</span>
                            </button>
                          </div>
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
