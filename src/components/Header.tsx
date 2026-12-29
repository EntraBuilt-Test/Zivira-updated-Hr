"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { getStoredUser, getSavedCredentials, removeSavedCredential, type SavedCredential } from "@/lib/api-client";
import { apiClient, type LeaveApplication } from "@/lib/api-client";

export default function Header() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [displayName, setDisplayName] = useState("Admin");
  // Dec 2026 -- HR is told only when a manager APPROVES a leave (declines are not shown).
  const [approvedLeave, setApprovedLeave] = useState<LeaveApplication[]>([]);
  const [lastSeen, setLastSeen] = useState("");
  const [savedCredentials, setSavedCredentials] = useState<SavedCredential[]>([]);
  const bellRef = useRef<HTMLDivElement>(null);
  // close the bell dropdown on a click outside it or on Esc
  useEffect(() => {
    if (!isNotificationsOpen) return;
    const onDown = (ev: PointerEvent) => { if (bellRef.current && !bellRef.current.contains(ev.target as Node)) setIsNotificationsOpen(false); };
    const onKey = (ev: KeyboardEvent) => { if (ev.key === "Escape") setIsNotificationsOpen(false); };
    document.addEventListener("pointerdown", onDown); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onDown); document.removeEventListener("keydown", onKey); };
  }, [isNotificationsOpen]);

  useEffect(() => {
    setMounted(true);
    const user = getStoredUser();
    if (user?.displayName) setDisplayName(String(user.displayName));
    try { setLastSeen(window.localStorage.getItem("zivira.hr.leaveApprovedSeen") || ""); } catch { /* ignore */ }
    apiClient
      .leaveApplications("APPROVED")
      .then((res) => setApprovedLeave(res.data.filter((l) => l.approvedBy && l.approvedAt).sort((a, b) => String(b.approvedAt).localeCompare(String(a.approvedAt))).slice(0, 15)))
      .catch(() => setApprovedLeave([]));
    setSavedCredentials(getSavedCredentials());
  }, []);

  // Re-read whenever the dropdown is opened, so a credential just Saved
  // from the employee profile page shows up without needing a full reload.
  useEffect(() => {
    if (isNotificationsOpen) setSavedCredentials(getSavedCredentials());
    // opening the bell marks the approvals as seen (the red dot goes away until a new one comes)
    if (isNotificationsOpen && approvedLeave[0]?.approvedAt) {
      try { window.localStorage.setItem("zivira.hr.leaveApprovedSeen", String(approvedLeave[0].approvedAt)); } catch { /* ignore */ }
    }
  }, [isNotificationsOpen]); // eslint-disable-line react-hooks/exhaustive-deps
  const newApproved = approvedLeave.filter((l) => String(l.approvedAt) > lastSeen).length;

  const handleRemoveCredential = (id: string) => {
    removeSavedCredential(id);
    setSavedCredentials(getSavedCredentials());
  };

  return (
    <header className="h-16 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between px-6 sticky top-0 z-40 w-full transition-colors">
      <div className="flex items-center gap-4">
        {/* Search or Breadcrumbs can go here */}
        <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Welcome, {displayName}</h2>
      </div>
      <div className="flex items-center gap-4 relative">
        {mounted && (
          <button 
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors text-gray-600 dark:text-gray-300"
            title="Toggle theme"
          >
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
        )}
        <div className="relative" ref={bellRef}>
          <button 
            onClick={() => setIsNotificationsOpen(!isNotificationsOpen)}
            className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors relative"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-gray-600 dark:text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            {(newApproved > 0 || savedCredentials.length > 0) && <span className="absolute top-1 right-2 w-2 h-2 bg-red-500 rounded-full"></span>}
          </button>

          {/* Notifications Dropdown — real pending leave requests, plus any
              employee login credentials HR chose to Save (see the Save /
              Disappear prompt on the employee profile page) rather than
              share immediately and let vanish. */}
          {isNotificationsOpen && (
            <div className="absolute right-0 mt-2 w-96 bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden z-[200] flex flex-col" style={{ maxHeight: "calc(100vh - 90px)" }}>
              {savedCredentials.length > 0 && (
                <>
                  <div className="p-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">Saved Login Credentials</h3>
                  </div>
                  <div className="max-h-44 overflow-y-auto shrink-0 border-b border-gray-100 dark:border-gray-800">
                    {savedCredentials.map((cred) => (
                      <div key={cred.id} className="p-4 border-b border-gray-50 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/50">
                        <div className="flex justify-between items-start mb-1">
                          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{cred.employeeName}</p>
                          <button onClick={() => handleRemoveCredential(cred.id)} className="text-xs text-gray-400 hover:text-red-500">Remove</button>
                        </div>
                        <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">ID: {cred.username} · Pass: {cred.tempPassword}</p>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="p-4 border-b border-gray-100 dark:border-gray-800 flex justify-between items-center shrink-0">
                <h3 className="font-bold text-gray-900 dark:text-gray-100">Leave Approved by Managers</h3>
                {newApproved > 0 ? <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-700">{newApproved} new</span> : null}
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto">
                {approvedLeave.length === 0 && (
                  <p className="p-4 text-sm text-gray-500 dark:text-gray-400">No leave approved yet.</p>
                )}
                {approvedLeave.map((leave) => (
                  <div key={leave.id} className="p-4 border-b border-gray-50 dark:border-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/50" style={String(leave.approvedAt) > lastSeen ? { background: "rgba(249,115,22,0.06)" } : undefined}>
                    <div className="flex justify-between items-start mb-1">
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{leave.employeeName ?? leave.employeeCode}</p>
                      <span className="text-xs text-gray-400">{leave.days} day{leave.days === 1 ? "" : "s"}</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">{leave.leaveType} — {leave.fromDate?.slice(0, 10)} to {leave.toDate?.slice(0, 10)}</p>
                    <p className="text-xs mt-0.5" style={{ color: "#047857" }}>Approved by {leave.approvedByName ?? leave.approvedBy}{leave.approvedAt ? ` on ${String(leave.approvedAt).slice(0, 10)}` : ""}</p>
                  </div>
                ))}
              </div>
              <div className="p-3 text-center border-t border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-950 shrink-0">
                <a href="/leave" className="text-sm font-medium text-orange-600 hover:underline">View all leave</a>
              </div>
            </div>
          )}
        </div>
        <div className="h-8 w-8 rounded-full bg-orange-500 flex items-center justify-center text-white font-semibold cursor-pointer" title={displayName}>
          {displayName.slice(0, 1).toUpperCase()}
        </div>
      </div>
    </header>
  );
}
