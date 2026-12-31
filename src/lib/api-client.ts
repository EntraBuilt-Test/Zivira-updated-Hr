// Real backend API client for the HR portal, following the same pattern
// already used by the Manager/Field-Force apps in this platform (see
// Zivira-Manager-main/lib/api-client.ts). Previously this repo had no
// lib/ directory at all and every page used hardcoded mock data.
//
// The HR portal authenticates against the same backend as the Admin app,
// using portal "COMPANY_ADMIN" — the /company/* routes this client calls
// (employees, salary-structures, payroll/runs, holidays, onboarding,
// attendance, leave, loans, arrears, dashboard, reports) all require
// requireCompanyAdmin on the backend. The Employee Self-Service (ESS)
// screens use portal "EMPLOYEE" and the /ess/* routes, gated by
// requireEmployee — see Zivira_HR_Client_Requirement_1B.docx "Employee
// Login" flow.

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "https://zivira-backend-swagger-ui.onrender.com/api";
const TOKEN_KEY = "zivira.hr.token";
const USER_KEY = "zivira.hr.user";

export type Employee = {
  id: string;
  employeeCode: string;
  name: string;
  designation: string;
  division: string;
  reportingManager?: string;
  territory: string;
  role: "NBH" | "BH" | "RBM" | "ZBM" | "ABM" | "SR_MR" | "MR" | "OTHER";
  email?: string | null;
  // New request item 2 — separate personal/gmail address HR captures on
  // Add New Employee. Trigger Onboarding emails the portal link + employee
  // code + temp password here in addition to `email` above.
  personalEmail?: string | null;
  phone?: string | null;
  joinDate?: string | null;
  state?: string | null;
  drivingLicense?: string | null;
  status: "ACTIVE" | "INACTIVE";
  [key: string]: unknown;
  replacedByCode?: string | null;
  replacesEmployeeCode?: string | null;
  officeStaff?: boolean | null;
};

export type SalaryStructure = {
  id: string;
  employeeCode: string;
  ctc: number;
  basicPercent: number;
  hraPercent: number;
  allowancePercent: number;
  effectiveFrom: string;
  status: "ACTIVE" | "INACTIVE";
};

export type PayrollRun = {
  id: string;
  employeeCode: string;
  employeeName?: string | null;
  month: string;
  basic: number;
  hra: number;
  allowance: number;
  grossEarnings: number;
  workingDays: number;
  lwpDays: number;
  lwpDeduction: number;
  incentive: number;
  incentiveNote?: string | null;
  loanDeduction: number;
  arrears: number;
  estimatedTax: number;
  // Phase 2 "Advanced Statutory Calculations" + "OT" — see statutory-rule.model.ts.
  pfEmployee: number;
  pfEmployer: number;
  professionalTax: number;
  esiEmployee: number;
  esiEmployer: number;
  otHours: number;
  otAmount: number;
  netPay: number;
  reimbursement?: number;
  paidAt?: string | null;
  payMode?: "BANK" | "CASH" | null;
  status: "DRAFT" | "HR_APPROVED" | "LOCKED";
  approvedBy?: string | null;
  approvedAt?: string | null;
};

// Dec 2026 -- greytHR-style Payroll Overview (GET /company/payroll/overview)
export type PayrollMonthSettings = { cutoff?: { from: string; to: string; custom: boolean }; inputsLocked: boolean; employeeViewHeld: boolean; payrollLocked: boolean; stopSalary: { employeeCode: string; reason?: string; by?: string; at?: string }[]; lopOverrides?: { employeeCode: string; days: number; reason?: string }[] };
export type FfsLine = { label: string; amount: number; note?: string };
export type FfsRecord = { id: string; employeeCode: string; lastWorkingDay: string | null; settlementMonth: string; earnings: FfsLine[]; deductions: FfsLine[]; totalEarnings: number; totalDeductions: number; netPayable: number; notes: string; status: "DRAFT" | "SETTLED"; closeLoans: boolean; settledAt: string | null; settledBy: string | null; updatedBy: string | null; updatedAt?: string };
export type PayrollPersonBase = { employeeCode: string; name: string; designation: string; territory: string };
export type LopRow = PayrollPersonBase & { absent: number; lwpLeave: number; overBalance: number; auto: number; override: { days: number; reason: string; by: string } | null; final: number; stopped: boolean; run: { lwpDays: number; lwpDeduction: number; status: string; workingDays: number } | null };
export type Reimbursement = PayrollPersonBase & { id: string; month: string; category: string; amount: number; note?: string | null; status: "APPROVED" | "APPLIED"; createdBy?: string | null; createdAt?: string };
export type RevisionStruct = { id: string; ctc: number; basicPercent: number; hraPercent: number; allowancePercent: number; effectiveFrom: string };
export type RevisionRow = PayrollPersonBase & { joinDate: string | null; current: RevisionStruct | null; previous: RevisionStruct | null; upcoming: RevisionStruct[]; history: RevisionStruct[] };
export type IncomeTaxRow = PayrollPersonBase & { id: string; status: string; monthGross: number; monthTax: number; ytdGross: number; ytdTax: number; months: number };
export type RegisterRow = PayrollRun & PayrollPersonBase & { state: string; gross: number; reimbursement?: number; prevNet: number | null; prevGross: number | null; prevLwp: number | null };
export type PayoutRow = PayrollPersonBase & { id: string; netPay: number; status: string; paidAt: string | null; payMode: "BANK" | "CASH" | null; bank: { accountHolderName: string; accountNumber: string; ifsc: string; bankName: string } | null };
export type PayrollPerson = { employeeCode: string; name: string; designation: string; territory: string; reason?: string; netPay?: number };
export type PayrollOverview = {
  month: string; daysInMonth: number;
  strip: { month: string; rows: number; locked: boolean }[];
  settings: PayrollMonthSettings;
  status: "NOT_PROCESSED" | "IN_PROGRESS" | "APPROVED" | "LOCKED";
  rows: number; approved: number;
  payout: { netPay: number; grossPay: number; deductions: number; workDays: number };
  employees: { total: number; previous: number; activeEmployees: number; additions: PayrollPerson[]; separations: PayrollPerson[]; exclusions: PayrollPerson[]; settlements: PayrollPerson[] };
  negativeSalary: PayrollPerson[]; holdPayout: PayrollPerson[];
  payoutPending: { bank: number; cash: number };
  locationsWithoutPtState: string[];
};

export type ProfessionalTaxSlab = { minGross: number; maxGross: number | null; amount: number; februaryAmount?: number | null };

// Phase 2 "Advanced Statutory Calculations" + the old mock UI's "Payroll
// Rules Engine" — one editable ACTIVE rule set per tenant.
export type StatutoryRule = {
  id: string;
  pfEnabled: boolean;
  pfEmployeeRate: number;
  pfEmployerRate: number;
  pfWageCeiling: number;
  ptEnabled: boolean;
  ptSlabs: ProfessionalTaxSlab[];
  esiEnabled: boolean;
  esiEmployeeRate: number;
  esiEmployerRate: number;
  esiWageCeiling: number;
  otEnabled: boolean;
  standardShiftHours: number;
  otRatePerHour: number;
  status: "ACTIVE" | "INACTIVE";
};

// Phase 2 "Comp-Off" item.
export type CompOff = {
  id: string;
  employeeCode: string;
  employeeName?: string | null;
  earnedDate: string;
  reason: string;
  expiresOn?: string | null;
  status: "AVAILABLE" | "USED" | "EXPIRED";
  usedInLeaveId?: string | null;
};

export type Holiday = {
  id: string;
  stateName: string;
  weekendHoliday?: string | null;
  otherHolidayDate?: string | null;
  otherHolidayDescription?: string | null;
  status: "ACTIVE" | "INACTIVE";
};

export type OnboardingDocument = {
  name: string;
  fileName?: string | null;
  fileData?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
  status: "PENDING" | "UPLOADED" | "VERIFIED" | "REJECTED";
  rejectReason?: string | null;
};

export type Onboarding = {
  id: string;
  onboardingId: string;
  employeeCode: string;
  employeeName?: string | null;
  status: "NOT_STARTED" | "INITIATED" | "EMAIL_SENT" | "PASSWORD_CREATED" | "IN_PROGRESS" | "SUBMITTED" | "COMPLETED";
  personal?: Record<string, unknown> | null;
  address?: Record<string, unknown> | null;
  education?: Record<string, unknown>[];
  experience?: Record<string, unknown>[];
  bank?: Record<string, unknown> | null;
  statutory?: Record<string, unknown> | null;
  documents: OnboardingDocument[];
  submittedAt?: string | null;
  completedAt?: string | null;
};

export type Attendance = {
  id: string;
  employeeCode: string;
  attendanceDate: string;
  status: "PRESENT" | "ABSENT" | "LEAVE";
  checkInAt?: string | null;
  checkOutAt?: string | null;
};

export type LeaveApplication = {
  id: string;
  employeeCode: string;
  employeeName?: string | null;
  leaveType: string;
  fromDate: string;
  toDate: string;
  days: number;
  reason?: string | null;
  isLWP: boolean;
  isCompOff?: boolean;
  compOffId?: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  approvedBy?: string | null;
  approvedAt?: string | null;
  rejectReason?: string | null;
  // Dec 2026 -- who approves: the employee's active reporting manager (null = no manager, HR decides)
  approverCode?: string | null;
  approverName?: string | null;
  approverWhere?: string | null;
  employeeActive?: boolean;
  approvedByName?: string | null;
};

export type Loan = {
  id: string;
  employeeCode: string;
  principal: number;
  emiAmount: number;
  remainingBalance: number;
  reason?: string | null;
  startMonth: string;
  status: "ACTIVE" | "CLOSED";
};

export type Arrear = {
  id: string;
  employeeCode: string;
  month: string;
  amount: number;
  reason?: string | null;
  status: "PENDING" | "APPLIED";
};

export type HrDashboard = {
  totalEmployees: number;
  newJoiners: number;
  pendingOnboarding: number;
  completedOnboarding: number;
  presentToday: number;
  absentOrLeaveToday: number;
  pendingLeaveApprovals: number;
  payrollMonth: string;
  payrollRowsGenerated: number;
  payrollLocked: boolean;
};

// Zivira_Project_Basic.docx Topic 3 — Salary Integration Engine. This is a
// DIFFERENT payroll concept from PayrollRun above: PayrollRun is HR's own
// monthly payroll-run/lock/payslip workflow, while PayrollHoldRow is the
// SFA/CRM compliance hold — salary auto-held for chronic DCR defaulters,
// released once a manager approves the employee's explanation (or HR
// force-releases it here). Both read/write the same backend
// PayrollStatusModel that the Admin and Manager portals already use, so a
// release from any one of the three portals shows up in the other two
// immediately — this just gives HR its own view of the same shared queue.
// Field names copied verbatim from the backend's own row type so the UI
// renders exactly what the server computes.
export type PayrollHoldRow = {
  id: string; employeeCode: string; employeeName?: string; role?: string; month: string;
  status: "RELEASED" | "HOLD" | "EXPLANATION_SUBMITTED";
  holdReason?: string | null; missedDaysSnapshot?: number;
  employeeExplanation?: string | null; managerApprovedByName?: string | null; releasedAt?: string | null;
};
export type PayrollHoldSummary = { onHold: number; pendingApproval: number; released: number };

export type PayrollSummary = {
  month: string;
  headcount: number;
  grossEarnings: number;
  netPay: number;
  lwpDeduction: number;
  loanDeduction: number;
  incentive: number;
  arrears: number;
  estimatedTax: number;
  pfEmployee: number;
  pfEmployer: number;
  professionalTax: number;
  esiEmployee: number;
  esiEmployer: number;
  otHours: number;
  otAmount: number;
  draft: number;
  hrApproved: number;
  locked: number;
};

export type StatutorySummary = {
  month: string;
  rows: { employeeCode: string; employeeName: string | null; basic: number; pfEmployee: number; pfEmployer: number; professionalTax: number; esiEmployee: number; esiEmployer: number }[];
  totals: { pfEmployee: number; pfEmployer: number; professionalTax: number; esiEmployee: number; esiEmployer: number };
};

export type OtSummary = {
  month: string;
  rows: { employeeCode: string; employeeName: string | null; otHours: number; otAmount: number }[];
  totalHours: number;
  totalAmount: number;
};

export type CompOffSummary = {
  rows: CompOff[];
  available: number;
  used: number;
  expired: number;
};

type ApiEnvelope<T> = { data: T; [key: string]: unknown };
type Portal = "COMPANY_ADMIN" | "EMPLOYEE";

// Dec 2026 -- each browser TAB keeps its own login (HR admin in one tab, an employee in
// another). sessionStorage is per tab; localStorage only gives a NEW tab the last login
// to start with. Before this, logging in as an employee in one tab replaced the HR
// login in every open tab.
function tabGet(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const mine = window.sessionStorage.getItem(key);
    if (mine !== null) return mine;
    // new tab: start from the last login, then keep it for this tab only
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    window.sessionStorage.setItem(TOKEN_KEY, token);
    const user = window.localStorage.getItem(USER_KEY);
    if (user !== null) window.sessionStorage.setItem(USER_KEY, user);
    return window.sessionStorage.getItem(key);
  } catch {
    return window.localStorage.getItem(key);
  }
}
function tabSet(key: string, value: string) {
  try { window.sessionStorage.setItem(key, value); } catch { /* ignore */ }
  window.localStorage.setItem(key, value);
}

export function getToken() {
  return tabGet(TOKEN_KEY);
}

export function setToken(token: string) {
  tabSet(TOKEN_KEY, token);
}

export function clearToken() {
  let mine: string | null = null;
  try {
    mine = window.sessionStorage.getItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(USER_KEY);
  } catch { /* ignore */ }
  // only clear the shared copy when it is this tab's login (do not sign out the other tab's person)
  if (!mine || window.localStorage.getItem(TOKEN_KEY) === mine) {
    window.localStorage.removeItem(TOKEN_KEY);
    window.localStorage.removeItem(USER_KEY);
  }
}

export function getStoredUser(): Record<string, unknown> | null {
  const raw = tabGet(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setStoredUser(user: Record<string, unknown>) {
  const raw = JSON.stringify(user);
  try { window.sessionStorage.setItem(USER_KEY, raw); } catch { /* ignore */ }
  // keep the shared copy in step only when it belongs to the same login as this tab
  try { if (window.localStorage.getItem(TOKEN_KEY) === window.sessionStorage.getItem(TOKEN_KEY)) window.localStorage.setItem(USER_KEY, raw); } catch { window.localStorage.setItem(USER_KEY, raw); }
}

// Saved credentials — item 12/11 of the client's requirement list: when HR
// generates a new employee's login credentials, the display must not
// auto-disappear. HR chooses "Save" (persisted here so it keeps showing up
// under the Header notification bell until HR clears it) or "Dismiss"
// (never stored). Mirrors the getToken/setToken localStorage pattern above.
const CREDENTIALS_KEY = "zivira_saved_credentials";

export type SavedCredential = {
  id: string;
  employeeCode: string;
  employeeName: string;
  username: string;
  tempPassword: string;
  savedAt: string;
};

export function getSavedCredentials(): SavedCredential[] {
  if (typeof window === "undefined") return [];
  const raw = window.localStorage.getItem(CREDENTIALS_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addSavedCredential(cred: { employeeCode: string; employeeName: string; username: string; tempPassword: string }): SavedCredential {
  const list = getSavedCredentials();
  const id = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${cred.employeeCode}-${Date.now()}`;
  const entry: SavedCredential = { ...cred, id, savedAt: new Date().toISOString() };
  window.localStorage.setItem(CREDENTIALS_KEY, JSON.stringify([entry, ...list]));
  return entry;
}

export function removeSavedCredential(id: string) {
  const list = getSavedCredentials().filter((c) => c.id !== id);
  window.localStorage.setItem(CREDENTIALS_KEY, JSON.stringify(list));
}

// Opening a base64 "data:" URL directly via <a href target="_blank"> is
// unreliable in Chrome — a top-level navigation to a data: URL is
// sometimes silently blocked, landing on a blank tab instead of showing
// the file (the exact "Preview goes to an empty page" bug reported
// against the document-review screens). Converting to a real Blob and
// opening THAT as an object URL avoids the restriction and works for
// both images and PDFs.
export function openDataUrlInNewTab(dataUrl: string) {
  try {
    const commaIndex = dataUrl.indexOf(",");
    const meta = dataUrl.slice(5, commaIndex); // strip "data:"
    const base64 = dataUrl.slice(commaIndex + 1);
    const mime = meta.split(";")[0] || "application/octet-stream";
    const byteString = window.atob(base64);
    const bytes = new Uint8Array(byteString.length);
    for (let i = 0; i < byteString.length; i++) bytes[i] = byteString.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    const blobUrl = URL.createObjectURL(blob);
    const opened = window.open(blobUrl, "_blank", "noopener,noreferrer");
    if (!opened) throw new Error("Popup blocked");
    // Give the new tab time to actually load the blob before releasing it.
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
  } catch {
    // Last-resort fallback — still better than nothing if the browser
    // blocks the Blob approach for some reason.
    window.open(dataUrl, "_blank", "noopener,noreferrer");
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<ApiEnvelope<T>> {
  const token = getToken();
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      // Marks the call as coming from the HR app: the backend only lets the
      // HR app add / edit / resign employees (Admin is view-only).
      "X-Zivira-App": "hr",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers
    }
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error?.message ?? "API request failed");
  }
  return payload as ApiEnvelope<T>;
}

// Dec 2026 -- returned by Add Employee: app login + onboarding + welcome mail result.
export type AppOnboarding = {
  skipped?: string; username?: string; tempPassword?: string; appName?: string; appUrl?: string; onboardingId?: string;
  mail?: { ok: boolean; error?: string; to?: string };
};
// Dec 2026 -- Exit profile summary (GET /company/employees/:code/exit-summary).
export type ExitSummary = {
  employeeCode: string; name: string; territory?: string | null; joinDate?: string | null; leftDate?: string | null; status?: string;
  payroll: {
    lastMonth: { month: string; gross: number; netPay: number; incentive: number; status: string; workingDays?: number; lwpDays?: number } | null;
    bonusMonthly: number | null; bonusAnnual: number | null; ltaMonthly: number | null; ltaAnnual: number | null; grossMonthly: number | null;
    pending: { total: number; items: { month: string; amount: number | null; status: string; estimated: boolean; days?: number }[]; hasEstimate: boolean; noCtcForEstimate: boolean };
  };
  leave: { year: number | null; rows: { type: string; label: string; quota: number; taken: number; balance: number }[] } | null;
  deductions: { loans: { id: string; reason: string | null; principal: number; emiAmount: number; remainingBalance: number; startMonth: string; status: string }[]; outstanding: number };
  pfEsi: {
    uan: string | null; esiNumber: string | null; months: number; pfEmployee: number; pfEmployer: number; esiEmployee: number; esiEmployer: number;
    lastMonth: { month: string; pfEmployee: number; pfEmployer: number; esiEmployee: number; esiEmployer: number } | null; ctcPfAnnual: number | null;
  };
};
// Dec 2026 -- Leave Entitlement rebuild
export type LeaveQ = { cl: number; pl: number; sl: number; lop: number };
export type LeaveEntRow = {
  employeeCode: string; name: string; territory: string; designation: string; role: string; joinDate: string | null; reportingManager: string | null;
  eligibility: LeaveQ; eligibilitySet: boolean; taken: LeaveQ; balance: LeaveQ; updatedAt?: string | null;
};
export type OrgVacancy = { id: string; designation: string; division: string; hq: string; state: string; managerCode: string | null; note: string; postId?: string; parentVacancyId?: string | null };

export type SalaryRevisionEntry = {
  id: string; createdAt: string; updatedAt: string; updatedBy: string | null; effectiveFrom: string; payoutMonth: string;
  previous: Record<string, number>; revised: Record<string, number>; remarks: string; notes: string;
  arrearAmount: number; arrearMonths: { month: string; amount: number }[]; arrearStatus: "PENDING" | "APPLIED" | null; latest: boolean;
};
export type HrUploadResult = {
  fileName: string; total: number; ok: number; failed: number; inserted: number; updated: number; skipped: number; deactivated: number;
  uploaded: boolean; outcome: string; fileErrors: string[]; warnings?: { row: number; reason: string }[];
  autoCreatedManagers?: { code: string; name: string; role: string }[]; mergedManagers?: { code: string; name: string }[];
};
export type HrUploadLogRow = {
  id: string; fileName: string; uploadedAt: string; uploadedBy: string; read: number; inserted: number; updated: number;
  success: number; rejected: number; note: string; topReason: string; topReasonRows: number;
};

// Multipart upload (no JSON Content-Type) with the same token + HR app header.
async function uploadForm<T>(path: string, file: File, fields: Record<string, string>): Promise<ApiEnvelope<T>> {
  const token = getToken();
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append("file", file);
  const res = await fetch(`${API_BASE_URL}${path}`, { method: "POST", headers: { "X-Zivira-App": "hr", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: form });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload?.error?.message ?? "Upload failed");
  return payload as ApiEnvelope<T>;
}

// Downloads a file (Excel template / not-uploaded list) and saves it in the browser.
async function downloadFile(path: string, query: Record<string, string>, fileName: string) {
  const token = getToken();
  const qs = new URLSearchParams(query).toString();
  const res = await fetch(`${API_BASE_URL}${path}${qs ? `?${qs}` : ""}`, { headers: { "X-Zivira-App": "hr", ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (!res.ok) {
    let message = "Download failed";
    try { message = (await res.json())?.error?.message ?? message; } catch { /* not JSON */ }
    throw new Error(message);
  }
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export const apiClient = {
  login: (username: string, password: string, portal: Portal = "COMPANY_ADMIN") =>
    request<{ token: string; user: Record<string, unknown> }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password, portal })
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ success: boolean }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword })
    }),

  // No single-employee GET exists on the backend — pages that need one
  // employee fetch the full list and find() by employeeCode client-side
  // (same pattern already used by employees/[id]/payroll/page.tsx).
  employees: () => request<Employee[]>("/company/employees"),
  createEmployee: (input: Omit<Employee, "id" | "status"> & { status?: "ACTIVE" | "INACTIVE" }) =>
    request<Employee>("/company/employees", { method: "POST", body: JSON.stringify(input) }) as Promise<{ data: Employee; onboarding?: AppOnboarding; replacement?: { replacedCode: string; replacedName: string; teamMoved: number; vacanciesMoved: number; chemistsMoved: number; sfcCopied: number } | null }>,
  // Field Force Employees tab (moved from Admin).
  updateEmployee: (employeeCode: string, body: Record<string, unknown>) =>
    request<Employee & { relinked?: number }>(`/company/employees/${encodeURIComponent(employeeCode)}`, { method: "PATCH", body: JSON.stringify(body) }),
  exitSummary: (employeeCode: string) => request<ExitSummary>(`/company/employees/${encodeURIComponent(employeeCode)}/exit-summary`),
  // Dec 2026 -- office staff: HR portal "Employee Login" on / off.
  setOfficeStaff: (employeeCode: string, enabled: boolean, sendMail = false) =>
    request<{ employeeCode: string; officeStaff: boolean; username: string; password: string; app: string; appUrl: string | null; mail: { ok: boolean; error?: string; to?: string } | null }>(
      `/company/employees/${encodeURIComponent(employeeCode)}/office-staff`, { method: "POST", body: JSON.stringify({ enabled, sendMail }) }),
  leaveEntitlement: (year: number, root?: string) => request<{ year: number; rows: LeaveEntRow[] }>(`/company/leave-entitlement?year=${year}${root ? `&root=${encodeURIComponent(root)}` : ""}`),
  saveLeaveEntitlement: (year: number, rows: ({ employeeCode: string } & Partial<LeaveQ>)[]) =>
    request<{ saved: number; errors: { employeeCode: string; reason: string }[] }>("/company/leave-entitlement", { method: "PUT", body: JSON.stringify({ year, rows }) }),
  leaveStatus: (year: number, fromMonth: number, toMonth: number, root?: string) =>
    request<{ year: number; fromMonth: number; toMonth: number; rows: LeaveEntRow[] }>(`/company/leave-status?year=${year}&fromMonth=${fromMonth}&toMonth=${toMonth}${root ? `&root=${encodeURIComponent(root)}` : ""}`),
  resignEmployee: (employeeCode: string, leftDate: string) =>
    request<Employee>(`/company/employees/${encodeURIComponent(employeeCode)}/resign`, { method: "POST", body: JSON.stringify({ leftDate }) }),
  resetEmployeeLogin: (employeeCode: string) =>
    request<{ username: string; password: string; created: boolean }>(`/company/employees/${encodeURIComponent(employeeCode)}/reset-login`, { method: "POST" }),
  // CTC breakup loaded by the CTC / Salary upload (CURRENT + REVISION).
  employeeCtc: (employeeCode: string) =>
    request<Array<{ id: string; version: "CURRENT" | "REVISION"; label: string; effectiveFrom: string | null; region: string } & Record<string, number | string | null>>>(`/company/employees/${encodeURIComponent(employeeCode)}/ctc`),
  // Dec 2026 -- HR profile "Add / Edit CTC": values keyed by the CTC upload's column names (Basic, HRA, ... Total CTC)
  saveEmployeeCtc: (employeeCode: string, body: { current: Record<string, number>; salaryFrom?: string; revision?: Record<string, number> | null; revisionFrom?: string; region?: string; removeRevision?: boolean }) =>
    request<Array<Record<string, unknown>>>(`/company/employees/${encodeURIComponent(employeeCode)}/ctc`, { method: "PUT", body: JSON.stringify(body) }),
  // Organogram: active employees (who reports to whom) + VACANT posts.
  orgChart: () => request<{ employees: Employee[]; vacancies: OrgVacancy[] }>("/company/org-chart"),
  setManager: (employeeCode: string, managerCode: string | null) =>
    request<Employee>(`/company/employees/${encodeURIComponent(employeeCode)}`, { method: "PATCH", body: JSON.stringify({ reportingManager: managerCode ?? "" }) }),
  massTransfer: (fromCode: string, toCode: string) =>
    request<{ moved: number; vacanciesMoved: number }>("/company/org-chart/mass-transfer", { method: "POST", body: JSON.stringify({ fromCode, toCode }) }),
  addVacancy: (input: { designation: string; division?: string; hq?: string; managerCode?: string | null; parentVacancyId?: string | null }) =>
    request<OrgVacancy>("/company/org-vacancies", { method: "POST", body: JSON.stringify(input) }),
  updateVacancy: (id: string, input: Partial<{ designation: string; division: string; hq: string; managerCode: string | null; parentVacancyId: string | null }>) =>
    request<OrgVacancy>(`/company/org-vacancies/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) }),
  deleteVacancy: (id: string) => request<{ ok: boolean }>(`/company/org-vacancies/${encodeURIComponent(id)}`, { method: "DELETE" }),
  // Payroll > Verify > Salary Statement (greytHR Quick Statement) + this month vs previous summary
  payrollStatement: (month: string) => request<{ summary: SalaryStatementSummary; rows: SalaryStatementRow[] }>(`/company/payroll/statement?month=${encodeURIComponent(month)}`),
  // codes with a salary (CTC) loaded - Employee Directory "No CTC" chip
  employeesWithCtc: () => request<{ codes: string[] }>("/company/employees-with-ctc"),
  // HR Options > Remove Dummy Data
  dummyData: () => request<{ employees: DummyEmployee[]; countsPartial?: boolean; realEmployeesUnderThem: { employeeCode: string; name: string; reportingManager: string }[] }>("/company/dummy-data"),
  removeDummyData: (codes: string[]) =>
    request<{ codes: string[]; removed: { collection: string; records: number }[]; total: number; realEmployeesUnlinked: number }>("/company/dummy-data/remove", { method: "POST", body: JSON.stringify({ codes, confirm: "REMOVE" }) }),
  // DCR reports (same as Admin > Activity Reports > DCR)
  dcrView(params: { employeeCode: string; month?: string; mode: DcrViewMode; date?: string; onlyVacantManagers?: boolean }) {
    const qs = new URLSearchParams({ employeeCode: params.employeeCode, mode: params.mode });
    if (params.month) qs.set("month", params.month);
    if (params.date) qs.set("date", params.date);
    if (params.onlyVacantManagers) qs.set("onlyVacantManagers", "true");
    return request<DcrViewResult | null>(`/company/reports/dcr-view?${qs.toString()}`);
  },
  dcrStatus(params: { employeeCode: string; month?: string; fromDate?: string; toDate?: string; periodwise?: boolean; detailed?: boolean; withVacants?: boolean; onlyManagers?: boolean }) {
    const qs = new URLSearchParams({ employeeCode: params.employeeCode });
    if (params.month) qs.set("month", params.month);
    if (params.fromDate) qs.set("fromDate", params.fromDate);
    if (params.toDate) qs.set("toDate", params.toDate);
    if (params.periodwise) qs.set("periodwise", "true");
    if (params.detailed) qs.set("detailed", "true");
    if (params.withVacants) qs.set("withVacants", "true");
    if (params.onlyManagers) qs.set("onlyManagers", "true");
    return request<DcrStatusResult | null>(`/company/reports/dcr-status?${qs.toString()}`);
  },

  // Round 35 -- 7 more DCR legacy-parity reports.
  dcrNotApproved(params: { month: string }) {
    const qs = new URLSearchParams({ month: params.month });
    return request<DcrNotApprovedRow[]>(`/company/reports/dcr-not-approved?${qs.toString()}`);
  },
  dcrNotSubmitted(params: { employeeCode: string; month: string }) {
    const qs = new URLSearchParams({ employeeCode: params.employeeCode, month: params.month });
    return request<DcrNotSubmittedRow[]>(`/company/reports/dcr-not-submitted?${qs.toString()}`);
  },
  dcrCountModewise(params: { employeeCode: string; month: string; mode: "countwise" | "datewise" }) {
    const qs = new URLSearchParams({ employeeCode: params.employeeCode, month: params.month, mode: params.mode });
    return request<{ mode: string; rows: DcrCountModewiseRow[]; channelDataUnsupported?: boolean }>(`/company/reports/dcr-count-modewise?${qs.toString()}`);
  },
  dcrRejectApprove(params: { month: string }) {
    const qs = new URLSearchParams({ month: params.month });
    return request<DcrRejectApproveRow[]>(`/company/reports/dcr-reject-approve?${qs.toString()}`);
  },
  dcrTimeStatus(params: { employeeCode: string; month: string }) {
    const qs = new URLSearchParams({ employeeCode: params.employeeCode, month: params.month });
    return request<DcrTimeStatusRow[]>(`/company/reports/dcr-time-status?${qs.toString()}`);
  },
  dcrCheckinCheckout(params: { employeeCode: string; month: string; mode: string }) {
    const qs = new URLSearchParams({ employeeCode: params.employeeCode, month: params.month, mode: params.mode });
    return request<{ mode: string; rows: DcrCheckinCheckoutRow[]; unsupported?: boolean; reason?: string }>(`/company/reports/dcr-checkin-checkout?${qs.toString()}`);
  },
  // Employee Profile tabs (Personal / Job / Pay & Benefits / Statutory)
  employeeProfile: (employeeCode: string) =>
    request<{ profile: Record<string, unknown>; updatedAt: string | null; onboarding: Record<string, unknown> }>(`/company/employees/${encodeURIComponent(employeeCode)}/profile`),
  saveEmployeeProfile: (employeeCode: string, section: string, data: Record<string, unknown> | Record<string, unknown>[]) =>
    request<{ ok: boolean }>(`/company/employees/${encodeURIComponent(employeeCode)}/profile/${encodeURIComponent(section)}`, { method: "PUT", body: JSON.stringify({ data }) }),
  // People who sit under a VACANT post (they report to the post's manager until it is filled).
  setVacancyMembers: (id: string, codes: string[]) =>
    request<{ members: number; changed: number }>(`/company/org-vacancies/${encodeURIComponent(id)}/members`, { method: "PUT", body: JSON.stringify({ codes }) }),
  // Fill a VACANT post: the person takes it and everyone under it now reports to them.
  fillVacancy: (id: string, employeeCode: string) =>
    request<{ employeeCode: string; name: string; moved: number; postsMoved: number }>(`/company/org-vacancies/${encodeURIComponent(id)}/fill`, { method: "POST", body: JSON.stringify({ employeeCode }) }),
  employeeLoginStatus: (employeeCode: string) =>
    request<{ employeeCode: string; username: string; hasLogin: boolean; active: boolean; isStandardPassword: boolean; currentPassword: string | null }>(`/company/employees/${encodeURIComponent(employeeCode)}/login-status`),
  // Change Password (moved from Admin -> Options). Old password must match.
  changeEmployeePassword: (employeeCode: string, oldPassword: string, newPassword: string) =>
    request<{ success?: boolean }>("/company/masters/optionsChangePassword/action/reset", { method: "POST", body: JSON.stringify({ employeeCode, oldPassword, newPassword }) }),
  // Bulk uploads moved from Admin: field-force (employees), leave-bulk-upload, holiday-fixation.
  uploadToolImport: (key: string, file: File, fields: Record<string, string> = {}) => uploadForm<HrUploadResult>(`/company/upload-tools/${key}/import`, file, fields),
  uploadToolTemplate: (key: string, query: Record<string, string>, fileName: string) => downloadFile(`/company/upload-tools/${key}/template`, query, fileName),
  uploadLog: (key: string) => request<HrUploadLogRow[]>(`/company/upload-tools/${key}/uploads`),
  uploadLogNotUploaded: (key: string, id: string, fileName: string) =>
    downloadFile(`/company/upload-tools/${key}/uploads/${id}/not-uploaded`, {}, `Not_Uploaded_List_${fileName.replace(/\.[^.]+$/, "")}.xlsx`),
  masterRecords: (key: string) =>
    request<Array<{ id: string } & Record<string, unknown>>>(`/company/masters/${encodeURIComponent(key)}`),

  salaryStructures: (employeeCode?: string) =>
    request<SalaryStructure[]>(`/company/salary-structures${employeeCode ? `?employeeCode=${employeeCode}` : ""}`),
  createSalaryStructure: (input: Omit<SalaryStructure, "id" | "status"> & { status?: "ACTIVE" | "INACTIVE" }) =>
    request<SalaryStructure>("/company/salary-structures", { method: "POST", body: JSON.stringify(input) }),

  // includeArrears false = "Process without arrears" (pending arrears wait; arrears already in draft rows are taken back)
  generatePayrollRun: (month: string, employeeCode?: string, includeArrears = true) =>
    request<PayrollRun[]>("/company/payroll/runs", { method: "POST", body: JSON.stringify({ month, employeeCode, includeArrears }) }),
  // Dec 2026 -- greytHR-style Payroll Overview
  payrollOverview: (month: string) => request<PayrollOverview>(`/company/payroll/overview?month=${month}`),
  setPayrollMonth: (month: string, input: Partial<Pick<PayrollMonthSettings, "inputsLocked" | "employeeViewHeld" | "payrollLocked">> & { cutoffFrom?: string | null; cutoffTo?: string | null }) =>
    request<PayrollMonthSettings>(`/company/payroll/month/${month}`, { method: "PUT", body: JSON.stringify(input) }),
  stopSalary: (month: string, employeeCode: string, reason?: string) =>
    request<PayrollMonthSettings>(`/company/payroll/month/${month}/stop-salary`, { method: "POST", body: JSON.stringify({ employeeCode, reason }) }),
  // Dec 2026 -- Payroll Inputs / Verify / Payout pages
  payrollLopDays: (month: string) => request<{ month: string; locked: boolean; rows: LopRow[] }>(`/company/payroll/lop-days?month=${month}`),
  setPayrollLopDays: (month: string, employeeCode: string, days: number | null, reason?: string) =>
    request<{ ok: boolean }>(`/company/payroll/lop-days/${month}`, { method: "PUT", body: JSON.stringify({ employeeCode, days, reason }) }),
  // Dec 2026 -- greytHR-style Salary Revision (Update Salary page)
  salaryRevisionsOf: (code: string) =>
    request<{ employee: { name: string; designation?: string; territory?: string; joinDate?: string } | null; current: (Record<string, number> & { effectiveFrom: string | null }) | null; revisions: SalaryRevisionEntry[] }>(`/company/payroll/salary-revisions/${encodeURIComponent(code)}`),
  saveSalaryRevision: (code: string, body: { id?: string; effectiveFrom: string; payoutMonth: string; revised: Record<string, number>; remarks?: string; notes?: string }) =>
    request<{ id: string; arrearAmount: number; arrearMonths: { month: string; amount: number }[] }>(`/company/payroll/salary-revisions/${encodeURIComponent(code)}`, { method: "POST", body: JSON.stringify(body) }),
  deleteSalaryRevision: (code: string, id: string) =>
    request<{ ok: boolean }>(`/company/payroll/salary-revisions/${encodeURIComponent(code)}/${encodeURIComponent(id)}`, { method: "DELETE" }),
  // Dec 2026 -- LOP Reversal (Arrears): earlier months' LOP of one employee + this month's reversals; set / change / remove
  lopReversal: (month: string, employeeCode: string) =>
    request<{ month: string; sources: { month: string; lopDays: number; perDay: number; reversedEarlier: number; thisMonthDays: number; available: number }[]; current: { id: string; sourceMonth: string; days: number; perDay: number; amount: number; reason: string; status: string }[] }>(`/company/payroll/lop-reversal?month=${month}&employeeCode=${encodeURIComponent(employeeCode)}`),
  setLopReversal: (month: string, body: { employeeCode: string; sourceMonth: string; days: number; reason?: string }) =>
    request<{ ok: boolean; amount: number; days: number }>(`/company/payroll/lop-reversal?month=${month}`, { method: "PUT", body: JSON.stringify(body) }),
  payrollLoans: () => request<(Loan & PayrollPersonBase & { emisPaid: number; amountPaid: number; createdAt?: string })[]>("/company/payroll/loans"),
  updateLoan: (id: string, input: { emiAmount?: number; status?: "ACTIVE" | "CLOSED"; reason?: string }) =>
    request<Loan>(`/company/payroll/loans/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  payrollArrears: (month?: string) => request<(Arrear & PayrollPersonBase & { createdAt?: string })[]>(`/company/payroll/arrears${month ? `?month=${month}` : ""}`),
  deleteArrear: (id: string) => request<{ ok: boolean }>(`/company/payroll/arrears/${id}`, { method: "DELETE" }),
  reimbursements: (month?: string) => request<Reimbursement[]>(`/company/payroll/reimbursements${month ? `?month=${month}` : ""}`),
  createReimbursement: (input: { employeeCode: string; month: string; category: string; amount: number; note?: string }) =>
    request<Reimbursement>("/company/payroll/reimbursements", { method: "POST", body: JSON.stringify(input) }),
  deleteReimbursement: (id: string) => request<{ ok: boolean }>(`/company/payroll/reimbursements/${id}`, { method: "DELETE" }),
  salaryRevisions: () => request<RevisionRow[]>("/company/payroll/revisions"),
  payrollIncomeTax: (month: string) => request<{ month: string; fyStart: string; rows: IncomeTaxRow[] }>(`/company/payroll/income-tax?month=${month}`),
  payrollStopped: () => request<(PayrollPersonBase & { month: string; monthLocked: boolean; reason: string; by: string; at: string | null })[]>("/company/payroll/stopped"),
  payrollRegister: (month: string) => request<{ month: string; previousMonth: string; rows: RegisterRow[]; droppedOut: (PayrollPersonBase & { prevNet: number })[] }>(`/company/payroll/register?month=${month}`),
  payrollPayout: (month: string) => request<{ month: string; rows: PayoutRow[] }>(`/company/payroll/payout?month=${month}`),
  markPayout: (month: string, ids: string[], paid: boolean, mode?: "BANK" | "CASH") =>
    request<{ ok: boolean }>(`/company/payroll/payout/${month}/mark`, { method: "POST", body: JSON.stringify({ ids, paid, mode }) }),
  ffsList: () => request<{ employeeCode: string; status: "DRAFT" | "SETTLED"; netPayable: number; settlementMonth: string; settledAt: string | null }[]>("/company/payroll/ffs"),
  ffs: (employeeCode: string) => request<FfsRecord | null>(`/company/payroll/ffs/${encodeURIComponent(employeeCode)}`),
  saveFfs: (employeeCode: string, input: { settlementMonth: string; earnings: FfsLine[]; deductions: FfsLine[]; notes?: string; closeLoans?: boolean }) =>
    request<FfsRecord>(`/company/payroll/ffs/${encodeURIComponent(employeeCode)}`, { method: "PUT", body: JSON.stringify(input) }),
  settleFfs: (employeeCode: string, settle: boolean) =>
    request<FfsRecord>(`/company/payroll/ffs/${encodeURIComponent(employeeCode)}/settle`, { method: "POST", body: JSON.stringify({ settle }) }),
  // Dec 2026 -- HR Options (Update / Delete), same backend as Admin > Options > Update/Delete
  hrDcrs: (params: { employeeCode?: string; month?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]).toString();
    return request<Record<string, unknown>[]>(`/company/dcrs${qs ? `?${qs}` : ""}`);
  },
  hrUpdateDcr: (id: string, input: Record<string, unknown>) =>
    request<Record<string, unknown>>(`/company/dcrs/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(input) }),
  changeEmployeeCode: (employeeCode: string, newCode: string, dryRun: boolean) =>
    request<{ employee: { name: string; oldCode: string; newCode: string }; dryRun: boolean; total: number; counts: { collection: string; field: string; records: number }[] }>(`/company/employees/${encodeURIComponent(employeeCode)}/change-code`, { method: "POST", body: JSON.stringify({ newCode, dryRun }) }),
  leaveCancellationRows: () => request<({ id: string } & Record<string, unknown>)[]>("/company/masters/leaveCancellation"),
  cancelLeaveRow: (id: string, reason: string) =>
    request<Record<string, unknown>>(`/company/masters/leaveCancellation/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ status: "Cancelled", reason }) }),
  // TEMPORARY payroll testing
  testAttendance: (month: string) => request<{ month: string; batch: string; people: (PayrollPersonBase & { days: number; absent: number; leave: number })[] }>(`/company/payroll/test-attendance?month=${month}`),
  createTestAttendance: (month: string) => request<{ month: string; people: string[]; rows: number; refreshedDraftRows: number }>("/company/payroll/test-attendance", { method: "POST", body: JSON.stringify({ month }) }),
  removeTestAttendance: (month: string) => request<{ month: string; removed: number; people: number; refreshedDraftRows: number }>(`/company/payroll/test-attendance/${month}`, { method: "DELETE" }),
  removeStopSalary: (month: string, employeeCode: string) =>
    request<PayrollMonthSettings>(`/company/payroll/month/${month}/stop-salary/${encodeURIComponent(employeeCode)}`, { method: "DELETE" }),
  payrollRuns: (month?: string) =>
    request<PayrollRun[]>(`/company/payroll/runs${month ? `?month=${month}` : ""}`),
  updatePayrollRun: (id: string, input: { incentive?: number; incentiveNote?: string; estimatedTax?: number }) =>
    request<PayrollRun>(`/company/payroll/runs/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  approvePayrollRun: (id: string) =>
    request<PayrollRun>(`/company/payroll/runs/${id}/approve`, { method: "PATCH" }),
  lockPayrollRun: (id: string) =>
    request<PayrollRun>(`/company/payroll/runs/${id}/lock`, { method: "PATCH" }),
  payslip: (id: string) =>
    request<PayrollRun & { employeeName?: string; designation?: string; division?: string }>(`/company/payroll/runs/${id}/payslip`),

  // Zivira_Project_Basic.docx Topic 3 — Salary Integration Engine
  // (compliance hold queue, shared with Admin and Manager — see
  // PayrollHoldRow above).
  payrollHoldQueue: (month?: string) =>
    request<PayrollHoldRow[]>(`/company/analytics/payroll${month ? `?month=${month}` : ""}`) as Promise<ApiEnvelope<PayrollHoldRow[]> & { summary: PayrollHoldSummary }>,
  releasePayrollHold: (id: string) =>
    request<PayrollHoldRow>(`/company/analytics/payroll/${id}/release`, { method: "PATCH" }),

  holidays: () => request<Holiday[]>("/company/holidays"),

  // Payroll Rules Engine (Phase 2 "Advanced Statutory Calculations" + the
  // old mock UI's editable PF/Professional-Tax screen).
  payrollRules: () => request<StatutoryRule>("/company/payroll/rules"),
  updatePayrollRules: (input: Omit<StatutoryRule, "id" | "status">) =>
    request<StatutoryRule>("/company/payroll/rules", { method: "PUT", body: JSON.stringify(input) }),

  // Comp-Off (Phase 2 item) — HR grant + list.
  compOffs: (employeeCode?: string) => request<CompOff[]>(`/company/comp-offs${employeeCode ? `?employeeCode=${employeeCode}` : ""}`),
  grantCompOff: (input: { employeeCode: string; earnedDate: string; reason: string; expiresOn?: string }) =>
    request<CompOff>("/company/comp-offs", { method: "POST", body: JSON.stringify(input) }),

  // Onboarding — Zivira_HR_Client_Requirement_1B.docx "complete employee
  // journey" (HR side).
  onboardingList: () => request<Onboarding[]>("/company/onboarding"),
  onboarding: (employeeCode: string) => request<Onboarding>(`/company/onboarding/${employeeCode}`),
  generateOnboarding: (employeeCode: string) =>
    request<Onboarding>(`/company/onboarding/${employeeCode}/generate`, { method: "POST" }),
  triggerOnboardingMail: (employeeCode: string) =>
    request<Onboarding>(`/company/onboarding/${employeeCode}/trigger-mail`, { method: "POST" }),
  verifyOnboardingDocument: (employeeCode: string, docName: string) =>
    request<Onboarding>(`/company/onboarding/${employeeCode}/documents/${encodeURIComponent(docName)}/verify`, { method: "PATCH" }),
  rejectOnboardingDocument: (employeeCode: string, docName: string, reason: string) =>
    request<Onboarding>(`/company/onboarding/${employeeCode}/documents/${encodeURIComponent(docName)}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ reason })
    }),
  completeOnboarding: (employeeCode: string) =>
    request<Onboarding>(`/company/onboarding/${employeeCode}/complete`, { method: "PATCH" }),

  // Attendance Import (bulk) + list
  importAttendance: (rows: { employeeCode: string; attendanceDate: string; status: "PRESENT" | "ABSENT" | "LEAVE"; checkInAt?: string; checkOutAt?: string; workTypeCode?: string }[]) =>
    request<{ imported: number; errors: { row: number; error: string }[] }>("/company/attendance/import", {
      method: "POST",
      body: JSON.stringify({ rows })
    }),
  attendance: (params?: { employeeCode?: string; month?: string }) => {
    const qs = new URLSearchParams();
    if (params?.employeeCode) qs.set("employeeCode", params.employeeCode);
    if (params?.month) qs.set("month", params.month);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<Attendance[]>(`/company/attendance${suffix}`);
  },

  // Leave (HR side)
  leaveApplications: (status?: string) =>
    request<LeaveApplication[]>(`/company/leave${status ? `?status=${status}` : ""}`),
  // Dec 2026 -- office staff manager: team leave approval (HR portal Employee Login)
  essTeamLeave: () => request<{ teamSize: number; leaves: (LeaveApplication & { designation?: string })[] }>("/ess/team-leave"),
  essApproveTeamLeave: (id: string) => request<LeaveApplication>(`/ess/team-leave/${id}/approve`, { method: "POST", body: "{}" }),
  essRejectTeamLeave: (id: string, reason?: string) => request<LeaveApplication>(`/ess/team-leave/${id}/reject`, { method: "POST", body: JSON.stringify({ reason }) }),
  approveLeave: (id: string) => request<LeaveApplication>(`/company/leave/${id}/approve`, { method: "PATCH" }),
  rejectLeave: (id: string, reason?: string) =>
    request<LeaveApplication>(`/company/leave/${id}/reject`, { method: "PATCH", body: JSON.stringify({ reason }) }),

  // Loans
  loans: (employeeCode?: string) => request<Loan[]>(`/company/loans${employeeCode ? `?employeeCode=${employeeCode}` : ""}`),
  createLoan: (input: { employeeCode: string; principal: number; emiAmount: number; reason?: string; startMonth: string }) =>
    request<Loan>("/company/loans", { method: "POST", body: JSON.stringify(input) }),

  // Arrears
  arrears: (employeeCode?: string) => request<Arrear[]>(`/company/arrears${employeeCode ? `?employeeCode=${employeeCode}` : ""}`),
  createArrear: (input: { employeeCode: string; month: string; amount: number; reason?: string }) =>
    request<Arrear>("/company/arrears", { method: "POST", body: JSON.stringify(input) }),

  // Dashboard + Reports
  hrDashboard: () => request<HrDashboard>("/company/hr-dashboard"),
  payrollSummary: (month: string) => request<PayrollSummary>(`/company/reports/payroll-summary?month=${month}`),
  payrollExportUrl: (month: string) => `${API_BASE_URL}/company/reports/payroll-export?month=${month}`,
  // The Export button used to be a plain <a href=payrollExportUrl target="_blank">
  // link — a bare browser navigation to an authenticated API route sends no
  // Authorization header at all, which is exactly why it landed on
  // {"error":{"message":"Missing bearer token"}} instead of a file. This
  // fetches the same CSV data through an authenticated request instead, and
  // parses it into a header/rows matrix so the Reports page can build a real
  // Excel/PDF download from it client-side (the report route itself only
  // ever returns CSV text, not JSON, so this can't go through `request<T>`).
  payrollExportRows: async (month: string): Promise<{ headers: string[]; rows: string[][] }> => {
    const token = getToken();
    const res = await fetch(`${API_BASE_URL}/company/reports/payroll-export?month=${month}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(payload?.error?.message ?? "Failed to fetch payroll export");
    }
    const csv = await res.text();
    const lines = csv.split(/\r?\n/).filter((l) => l.length > 0);
    const parseLine = (line: string): string[] => {
      const cells: string[] = [];
      let cur = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inQuotes) {
          if (ch === '"' && line[i + 1] === '"') {
            cur += '"';
            i++;
          } else if (ch === '"') {
            inQuotes = false;
          } else {
            cur += ch;
          }
        } else if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          cells.push(cur);
          cur = "";
        } else {
          cur += ch;
        }
      }
      cells.push(cur);
      return cells;
    };
    const parsed = lines.map(parseLine);
    return { headers: parsed[0] ?? [], rows: parsed.slice(1) };
  },
  // Phase 2 "Advanced Reports"
  statutorySummary: (month: string) => request<StatutorySummary>(`/company/reports/statutory-summary?month=${month}`),
  otSummary: (month: string) => request<OtSummary>(`/company/reports/ot-summary?month=${month}`),
  compOffSummary: () => request<CompOffSummary>("/company/reports/comp-off-summary"),

  // Employee Self-Service (ESS) — Zivira_HR_Client_Requirement_1B.docx
  // Employee Login portal. Every call here is scoped to the logged-in
  // employee's own records by the backend (requireEmployee).
  essProfile: () => request<Employee & { onboardingStatus: string; resignation?: { required: boolean; pending: boolean; deadline: string | null; daysLeft: number | null; overdue: boolean } }>("/ess/profile"),
  essOnboarding: () => request<Onboarding>("/ess/onboarding"),
  essSaveOnboarding: (input: Partial<Pick<Onboarding, "personal" | "address" | "education" | "experience" | "bank" | "statutory">>) =>
    request<Onboarding>("/ess/onboarding", { method: "PUT", body: JSON.stringify(input) }),
  essUploadOnboardingDocument: (docName: string, fileName: string, fileData: string, fileType: string, fileSize: number) =>
    request<Onboarding>(`/ess/onboarding/documents/${encodeURIComponent(docName)}`, {
      method: "POST",
      body: JSON.stringify({ fileName, fileData, fileType, fileSize })
    }),
  essSubmitOnboarding: () => request<Onboarding>("/ess/onboarding/submit", { method: "POST" }),
  // New request item 3 — called after client-side OCR reads a license
  // number off the uploaded Driving License photo. Writes straight onto
  // EmployeeModel.drivingLicense, the same field HR's Employee Profile
  // and FieldRepo already show.
  updateDrivingLicense: (drivingLicense: string) =>
    request<Employee>("/ess/profile/driving-license", { method: "PATCH", body: JSON.stringify({ drivingLicense }) }),
  essAttendance: (month?: string) => request<Attendance[]>(`/ess/attendance${month ? `?month=${month}` : ""}`),
  essPunchAttendance: (action: "IN" | "OUT") =>
    request<Attendance>("/ess/attendance/punch", { method: "POST", body: JSON.stringify({ action }) }),
  essLeave: () => request<LeaveApplication[]>("/ess/leave"),
  essLeaveBalance: (year?: number) => request<{ year: number; eligibility: LeaveQ; eligibilitySet: boolean; taken: LeaveQ; pending: LeaveQ; balance: LeaveQ }>(`/ess/leave/balance${year ? `?year=${year}` : ""}`),
  essLeaveTypes: () => request<{ id: string; leaveTypeDesc: string }[]>("/ess/leave/types"),
  essApplyLeave: (input: { leaveType: string; fromDate: string; toDate: string; reason?: string; compOffId?: string }) =>
    request<LeaveApplication>("/ess/leave", { method: "POST", body: JSON.stringify(input) }),
  essPayslips: () => request<PayrollRun[]>("/ess/payslips"),
  essPayslip: (id: string) => request<PayrollRun>(`/ess/payslips/${id}`),
  essLoans: () => request<Loan[]>("/ess/loans"),
  // Phase 2 "Comp-Off" item — own balance only.
  essCompOffs: () => request<CompOff[]>("/ess/comp-offs")
};

// ---- DCR reports (copied from Admin > Activity Reports > DCR, Dec 2026) ----
export type DcrViewMode =
  | "all-doctors" | "dcr-dates" | "all-remarks" | "detailed"
  | "listed-doctor-remarks" | "not-approved-dates" | "tp-my-day-plan"
  | "rcpa-view" | "reminder-calls";

export type DcrViewDatePickerRow = {
  employeeCode: string;
  doctorName: string;
  visitDate: string;
  callSession: string;
  status: string;
  notes: string;
};
export type DcrViewRcpaRow = { employeeCode: string; fieldForceName: string; doctorName: string; chemistName: string; ourProduct: string; ourQty: number; competitorProduct: string; competitorQty: number; visitDate: string };
export type DcrViewReminderRow = { employeeCode: string; fieldForceName: string; doctorName: string; visitDate: string; followUpDate: string; callSession: string; status: string; notes: string };
export type DcrViewRemarkRow = { date: string; remarks: string };
export type DcrViewDetailedDay = {
  date: string;
  submitted: boolean;
  territory?: string;
  startTime?: string;
  endTime?: string;
  workType?: string;
  listedDrMet?: number;
  listedDrPob?: number;
  chemistMet?: number;
  chemistPob?: number;
  stockistMet?: number;
  nonListedDrMet?: number;
};
export type DcrViewDoctorRow = { employeeCode: string; doctorName: string; count: number };
export type DcrViewResult = {
  mode: DcrViewMode;
  needsDate?: boolean;
  rows?: (DcrViewDatePickerRow | DcrViewRemarkRow | DcrViewDoctorRow | DcrViewRcpaRow | DcrViewReminderRow)[];
  days?: DcrViewDetailedDay[];
  employee?: { name: string; designation: string; hq: string } | null;
  pobIsApproximated?: boolean;
  nonListedUnsupported?: boolean;
  stockistUnsupported?: boolean;
  totals?: { submittedDays: number; listedDrMet: number; chemistMet: number; avgListedDrMetPerSubmittedDay: number };
};

export type DcrStatusDay = { day: number; code: string; sd?: number | null; drs?: number | null };
export type DcrStatusRow = {
  employeeCode: string;
  name: string;
  designation: string;
  hq: string;
  joinDate: string | null;
  perDay: DcrStatusDay[];
  noOfDaysPresent: number;
};
export type DcrStatusResult = {
  rows: DcrStatusRow[];
  days: number[];
  detailed: boolean;
  periodwise: boolean;
  rangeStart: string;
  rangeEnd: string;
  unsupportedCodes: string[];
  legend?: { code: string; name: string; category?: string }[];
};
export type DcrNotApprovedRow = { fieldForceName: string; region: string; pendingDates: string; approvalBy: string };

export type DcrNotSubmittedRow = { day: number; expected: string };
export type DcrCountModewiseChannel = { date: string; count: number };
export type DcrCountModewiseRow = {
  employeeCode: string; name: string; hq: string; designation: string;
  desktop: DcrCountModewiseChannel; mobile: DcrCountModewiseChannel; apps: DcrCountModewiseChannel;
  edetailing: DcrCountModewiseChannel; others: DcrCountModewiseChannel; iosEdet: DcrCountModewiseChannel;
};

export type DcrRejectApproveRow = {
  fieldForceName: string; hq: string; designation: string; mode: "Approve" | "Reject";
  actionDate: string | null; workType: string; reason: string; actedAt: string | null; actedBy?: string; actedByRole?: string; label?: string;
};

export type DcrTimeStatusDay = {
  day: number; workType: string; startTime: string; closeTime: string; duration: string;
  drCall: string; chemistCall: string; filledDate: string;
};
export type DcrTimeStatusRow = {
  employeeCode: string; name: string; designation: string; hq: string; joinDate: string | null;
  perDay: DcrTimeStatusDay[];
};

export type DcrCheckinCheckoutRow = { date: string; name: string; checkIn: string; checkOut: string };

export type DummyEmployee = { employeeCode: string; name: string; designation: string; territory: string; division: string; status: string; codePending: boolean; reportingManager: string | null; records: number };

export type SalaryStatementTotals = { employees: number; gross: number; deductions: number; net: number };
export type SalaryStatementSummary = { month: string; previousMonth: string; current: SalaryStatementTotals; previous: SalaryStatementTotals };
export type SalaryStatementRow = {
  employeeCode: string; name: string; designation: string; territory: string; division: string; employmentStatus: string; joinDate: string | null;
  workingDays: number; lopDays: number; effectiveDays: number;
  basic: number; hra: number; edu: number; medical: number; uniform: number; bonus: number; lta: number; supplementary: number; otherAllowance: number;
  arrears: number; incentive: number; ot: number; lopAmount: number; gross: number;
  pf: number; esi: number; profTax: number; incomeTax: number; loan: number; totalDeductions: number; reimbursement: number; netPay: number;
  status: string; prevNetPay: number | null;
};
