"use client";

// Employee Profile tabs like greytHR (Dec 2026): Personal, Job, Pay & Benefits, Statutory.
// Saved per employee in /company/employees/:code/profile/:section. Where HR has saved nothing yet,
// the value the employee filled in onboarding is shown (marked "from onboarding").
// Core fields (gender, DOB, mobile, personal email, joining date, employee status, department) are
// saved on the employee record itself.
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { apiClient, type Employee } from "@/lib/api-client";
import { Dropdown } from "@/components/Dropdown";

type Dict = Record<string, unknown>;
type Profile = Record<string, Dict | Dict[]>;
type FieldType = "text" | "date" | "number" | "yesno" | "select" | "textarea";
type F = { k: string; label: string; type?: FieldType; options?: string[]; secret?: boolean; emp?: string; readOnly?: boolean; full?: boolean };

const s = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const getPath = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((a, k) => (a && typeof a === "object" ? (a as Dict)[k] : undefined), o);
const setPath = (o: Dict, path: string, v: unknown): Dict => {
  const [h, ...rest] = path.split(".");
  if (!rest.length) return { ...o, [h]: v };
  return { ...o, [h]: setPath((o[h] as Dict) || {}, rest.join("."), v) };
};
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const showDate = (v: unknown) => { const d = s(v).slice(0, 10); return /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)} ${MON[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}` : s(v); };
const show = (f: F, v: unknown) => {
  if (v === null || v === undefined || v === "") return "-";
  if (f.type === "yesno") return v === true || s(v).toLowerCase() === "yes" ? "Yes" : "No";
  if (f.type === "date") return showDate(v);
  return s(v);
};
const mask = (v: string) => (v.length <= 4 ? "*".repeat(v.length) : `${"*".repeat(Math.max(4, v.length - 4))}${v.slice(-4)}`);
const yearsMonths = (months: number) => { if (months <= 0) return "-"; const y = Math.floor(months / 12), m = months % 12; return [y ? `${y} year${y > 1 ? "s" : ""}` : "", m ? `${m} month${m > 1 ? "s" : ""}` : ""].filter(Boolean).join(" ") || "0 months"; };
const monthsBetween = (a: unknown, b?: unknown) => {
  const d1 = new Date(s(a).slice(0, 10)), d2 = b ? new Date(s(b).slice(0, 10)) : new Date();
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  return Math.max(0, (d2.getFullYear() - d1.getFullYear()) * 12 + d2.getMonth() - d1.getMonth() - (d2.getDate() < d1.getDate() ? 1 : 0));
};
const inputCls = "w-full h-10 px-3 rounded-md border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:border-orange-500";

function Value({ f, v }: { f: F; v: unknown }) {
  const [open, setOpen] = useState(false);
  const txt = show(f, v);
  if (!f.secret || txt === "-") return <p className="font-medium text-gray-900 dark:text-gray-100 break-words">{txt}</p>;
  return (
    <p className="font-medium text-gray-900 dark:text-gray-100 flex items-center gap-2 break-all">
      {open ? txt : mask(txt)}
      <button type="button" onClick={() => setOpen((o) => !o)} className="text-gray-400 hover:text-orange-600" title={open ? "Hide" : "Show"}>
        <span className="material-symbols-outlined text-[18px]">{open ? "visibility" : "visibility_off"}</span>
      </button>
    </p>
  );
}
function Input({ f, value, onChange }: { f: F; value: unknown; onChange: (v: unknown) => void }) {
  if (f.readOnly) return <p className="h-10 flex items-center text-sm text-gray-500">{show(f, value)}</p>;
  if (f.type === "yesno") return (
    <Dropdown className={inputCls} value={value === true || s(value).toLowerCase() === "yes" ? "Yes" : value === "" || value === undefined || value === null ? "" : "No"} onChange={(e) => onChange(e.target.value)}>
      <option value="">-</option><option>Yes</option><option>No</option>
    </Dropdown>
  );
  if (f.type === "select") return (
    <Dropdown className={inputCls} value={s(value)} onChange={(e) => onChange(e.target.value)}>
      <option value="">-</option>{Array.from(new Set([...(f.options || []), s(value)].filter(Boolean))).map((o) => <option key={o}>{o}</option>)}
    </Dropdown>
  );
  if (f.type === "textarea") return <textarea className={`${inputCls} h-20 py-2`} value={s(value)} onChange={(e) => onChange(e.target.value)} />;
  return <input className={inputCls} type={f.type === "date" ? "date" : f.type === "number" ? "number" : "text"} value={f.type === "date" ? s(value).slice(0, 10) : s(value)} onChange={(e) => onChange(e.target.value)} />;
}

function Card({ title, icon, children, onEdit, action }: { title: string; icon: string; children: React.ReactNode; onEdit?: () => void; action?: React.ReactNode }) {
  return (
    <section className="mt-6">
      <div className="flex items-center justify-between mb-3">
        <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-800 dark:text-gray-200"><span className="material-symbols-outlined text-orange-600">{icon}</span>{title}</h3>
        {action}
      </div>
      <div className="relative bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
        {onEdit && <button type="button" onClick={onEdit} className="absolute right-4 top-4 text-gray-400 hover:text-orange-600" title="Edit"><span className="material-symbols-outlined text-[20px]">edit</span></button>}
        {children}
      </div>
    </section>
  );
}

export function EmployeeInfoTabs({ tab, employee, onEmployeeSaved }: { tab: "Personal" | "Job" | "Pay" | "Statutory"; employee: Employee; onEmployeeSaved: () => void }) {
  const code = s(employee.employeeCode);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [onb, setOnb] = useState<Dict>({});
  const [managerName, setManagerName] = useState("");
  const [edit, setEdit] = useState<{ id: string; section: string; fields: F[]; values: Dict; listIndex?: number } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    apiClient.employeeProfile(code).then((r) => { setProfile(r.data.profile as Profile); setOnb(r.data.onboarding as Dict); }).catch((e) => setError(e instanceof Error ? e.message : "Unable to load the profile"));
  };
  useEffect(() => { load(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const m = s(employee.reportingManager);
    if (!m) { setManagerName(""); return; }
    apiClient.employees().then((r) => { const e = r.data.find((x) => s(x.employeeCode).toUpperCase() === m.toUpperCase()); setManagerName(e ? `${e.name} (${s(e.employeeCode).toUpperCase()})` : m); }).catch(() => setManagerName(m));
  }, [employee.reportingManager]);

  // ---- what the employee filled in onboarding, mapped to our fields ----
  const fallback = useMemo(() => {
    const op = (onb.personal || {}) as Dict, oa = (onb.address || {}) as Dict, ob = (onb.bank || {}) as Dict, os = (onb.statutory || {}) as Dict;
    const addr = { address: oa.address ?? oa.line1, city: oa.city, state: oa.state, pincode: oa.pincode, country: oa.address ? "India" : undefined };
    // Dec 2026 -- onboarding now also asks for the present address (empty = same as permanent) and the emergency contact
    const present = oa.presentAddress ? { address: oa.presentAddress, city: oa.presentCity, state: oa.presentState, pincode: oa.presentPincode, country: "India" } : addr;
    const emergency = { contactName: oa.emergencyContactName ?? op.emergencyContactName, relationship: oa.emergencyRelationship ?? op.emergencyRelationship, contactNumber: oa.emergencyContact ?? op.emergencyContact };
    const list = (v: unknown) => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []) as Dict[];
    return {
      personal: {
        countryOfOrigin: "India", nationality: op.nationality || "Indian", fatherName: op.fatherName, bloodGroup: op.bloodGroup,
        title: op.title, placeOfBirth: op.placeOfBirth, religion: op.religion, physicallyChallenged: op.physicallyChallenged
      },
      marital: { maritalStatus: op.maritalStatus, spouseName: op.spouseName },
      address: { permanent: addr, present, emergency },
      family: list(onb.family).filter((r) => r.name),
      references: list(onb.references).filter((r) => r.name),
      education: list(onb.education).filter((e) => e.qualification || e.institution).map((e) => ({ qualification: e.qualification, institute: e.institution ?? e.institute, endYear: e.yearOfPassing ?? e.endYear, grade: e.grade })),
      previousEmployment: list(onb.experience).filter((e) => e.previousCompany || e.company).map((e) => ({ company: e.previousCompany ?? e.company, designation: e.designation, fromDate: e.fromDate, toDate: e.toDate, reason: e.reason })),
      bank: { accountHolderName: ob.accountHolderName ?? employee.name, bankName: ob.bankName, branch: ob.branch, accountNumber: ob.accountNumber, ifsc: ob.ifsc, accountType: ob.accountType, paymentType: ob.accountNumber ? "Bank Transfer" : undefined },
      statutory: { uan: os.pfUan ?? os.uan, pfCovered: os.pfUan ? "Yes" : undefined, esiNumber: os.esiNumber, esiCovered: os.esiNumber ? "Yes" : undefined, pan: os.panNumber ?? os.pan },
      job: { probationDays: "180", noticeDays: "30" }
    } as Record<string, Dict | Dict[]>;
  }, [onb, employee.name]);

  if (error) return <p className="mt-6 text-sm text-red-600">{error}</p>;
  if (!profile) return <p className="mt-6 text-gray-400">Loading...</p>;

  const empVal = (k: string): unknown => (k === "employmentStatus" ? ({ PROBATION: "Probation", TRAINEE: "Trainee", CONFIRMED: "Confirmed" } as Dict)[s(employee.employmentStatus)] ?? employee.employmentStatus : (employee as Dict)[k]);
  // saved value -> onboarding value
  // core fields on the Employee record: when empty there, what the employee typed in onboarding
  const onbEmp = (k: string): unknown => { const op = (onb.personal || {}) as Dict; return ({ dob: op.dob, gender: op.gender, phone: op.mobile, personalEmail: op.personalEmail } as Dict)[k]; };
  const val = (section: string, f: F): unknown => {
    if (f.emp) { const v = empVal(f.emp); return v === undefined || v === null || v === "" ? onbEmp(f.emp) : v; }
    const saved = getPath(profile[section], f.k);
    if (saved !== undefined && saved !== "") return saved;
    return getPath(fallback[section], f.k);
  };
  const fromOnb = (section: string, f: F) => f.emp ? (!f.readOnly && [undefined, null, ""].includes(empVal(f.emp) as never) && ![undefined, null, ""].includes(onbEmp(f.emp) as never)) :  (getPath(profile[section], f.k) === undefined || getPath(profile[section], f.k) === "") && ![undefined, null, ""].includes(getPath(fallback[section], f.k) as never) && section !== "job" && !(section === "personal" && ["countryOfOrigin", "nationality"].includes(f.k));

  const Grid = ({ section, fields, onEdit }: { section: string; fields: F[]; onEdit?: () => void }) => (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-10 pr-8">
      {fields.map((f) => (
        <div key={f.k} className={f.full ? "sm:col-span-2 lg:col-span-3" : ""}>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">{f.label}{fromOnb(section, f) ? <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">from onboarding</span> : null}</p>
          <Value f={f} v={val(section, f)} />
        </div>
      ))}
      {onEdit ? null : null}
    </div>
  );
  const openEdit = (id: string, section: string, fields: F[]) => {
    const values: Dict = {}; for (const f of fields) values[f.k] = val(section, f) ?? "";
    setEdit({ id, section, fields, values });
  };
  const openListEdit = (section: string, fields: F[], index: number | undefined, row?: Dict) => {
    const values: Dict = {}; for (const f of fields) values[f.k] = row?.[f.k] ?? "";
    setEdit({ id: section, section, fields, values, listIndex: index ?? -1 });
  };
  const listOf = (section: string): Dict[] => { const saved = (profile[section] as Dict[]) || []; return saved.length ? saved : ((fallback[section] as Dict[]) || []); };
  const listFromOnb = (section: string) => !((profile[section] as Dict[]) || []).length && ((fallback[section] as Dict[]) || []).length > 0;

  async function saveList(section: string, rows: Dict[]) {
    await apiClient.saveEmployeeProfile(code, section, rows);
  }
  async function save() {
    if (!edit) return;
    setSaving(true);
    try {
      const { section, fields, values } = edit;
      if (edit.listIndex !== undefined) {
        const rows = listOf(section).slice();
        if (edit.listIndex < 0) rows.push(values); else rows[edit.listIndex] = values;
        await saveList(section, rows);
      } else {
        const empPatch: Dict = {};
        let next: Dict = { ...((profile![section] as Dict) || {}) };
        for (const f of fields) {
          if (f.readOnly) continue;
          const v = values[f.k];
          if (f.emp) {
            const out = f.emp === "employmentStatus" ? s(v).toUpperCase() || null : v === "" ? null : v;
            if (s(out) !== s((employee as Dict)[f.emp])) empPatch[f.emp] = out;
          } else next = setPath(next, f.k, v);
        }
        if (Object.keys(empPatch).length) { await apiClient.updateEmployee(code, empPatch); onEmployeeSaved(); }
        if (fields.some((f) => !f.emp && !f.readOnly)) await apiClient.saveEmployeeProfile(code, section, next);
      }
      toast.success("Saved.");
      setEdit(null); load();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Unable to save"); }
    finally { setSaving(false); }
  }
  async function removeRow(section: string, i: number) {
    if (!window.confirm("Remove this entry?")) return;
    try { const rows = listOf(section).slice(); rows.splice(i, 1); await saveList(section, rows); toast.success("Removed."); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Unable to remove"); }
  }

  const ListCards = ({ section, fields, title, empty, icon }: { section: string; fields: F[]; title: (r: Dict) => string; empty: string; icon: string }) => {
    const rows = listOf(section);
    return (
      <Card title={{ education: "Education", family: "Family Details", references: "Referral Details", previousEmployment: "Previous Employment" }[section] || section} icon={icon}
        action={<button type="button" onClick={() => openListEdit(section, fields, undefined)} className="text-sm font-semibold text-orange-600 hover:underline">+ Add</button>}>
        {listFromOnb(section) && <p className="text-[11px] mb-3"><span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700">from onboarding</span> - edit or add to save it in the profile.</p>}
        {rows.length === 0 ? <p className="text-sm text-gray-400 text-center py-4">{empty}</p> : (
          <div className="flex flex-col divide-y divide-gray-100 dark:divide-gray-800">
            {rows.map((r, i) => (
              <div key={i} className="py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-semibold text-gray-900 dark:text-gray-100 border-l-4 border-orange-500 pl-2">{title(r) || "-"}</span>
                  <span className="flex gap-3 text-sm">
                    <button type="button" className="text-gray-500 hover:text-orange-600" onClick={() => openListEdit(section, fields, i, r)}>Edit</button>
                    <button type="button" className="text-gray-500 hover:text-red-600" onClick={() => void removeRow(section, i)}>Remove</button>
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-4 gap-x-10">
                  {fields.map((f) => <div key={f.k}><p className="text-sm text-gray-500 mb-1">{f.label}</p><Value f={f} v={r[f.k]} /></div>)}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    );
  };

  // ---------------- field lists ----------------
  const BASIC: F[] = [
    { k: "title", label: "Title", type: "select", options: ["Mr.", "Ms.", "Mrs.", "Dr."] },
    { k: "_name", label: "Name", emp: "name", readOnly: true },
    { k: "nickname", label: "Nickname" },
    { k: "_email", label: "Official Email", emp: "email", readOnly: true, secret: true },
    { k: "_personalEmail", label: "Personal Email", emp: "personalEmail", secret: true },
    { k: "_phone", label: "Contact Number", emp: "phone", secret: true },
    { k: "_gender", label: "Gender", emp: "gender", type: "select", options: ["Male", "Female", "Other"] },
    { k: "_dob", label: "Date Of Birth", emp: "dob", type: "date", secret: true },
    { k: "extension", label: "Extension" }
  ];
  const PINFO: F[] = [
    { k: "bloodGroup", label: "Blood Group", type: "select", options: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], secret: true },
    { k: "fatherName", label: "Father's Name" },
    { k: "residentialStatus", label: "Residential Status", type: "select", options: ["Resident", "Non-Resident"] },
    { k: "placeOfBirth", label: "Place of Birth" },
    { k: "countryOfOrigin", label: "Country Of Origin" },
    { k: "nationality", label: "Nationality" },
    { k: "religion", label: "Religion & Caste" },
    { k: "physicallyChallenged", label: "Physically Challenged?", type: "yesno" },
    { k: "disabilityType", label: "Disability Type" },
    { k: "internationalEmployee", label: "International Employee?", type: "yesno" },
    { k: "isDirector", label: "Is Director?", type: "yesno" },
    { k: "hobby", label: "Hobby" }
  ];
  const BIO: F[] = [{ k: "heightCm", label: "Height (cm)", type: "number", secret: true }, { k: "weightKg", label: "Weight (kg)", type: "number", secret: true }, { k: "identificationMark", label: "Identification Mark" }];
  const MARITAL: F[] = [{ k: "maritalStatus", label: "Marital Status", type: "select", options: ["Single", "Married", "Divorced", "Widowed"], secret: true }, { k: "spouseName", label: "Spouse Name" }, { k: "marriageDate", label: "Marriage Date", type: "date" }];
  const addr = (p: string): F[] => [
    { k: `${p}.address`, label: "Address", type: "textarea", secret: p !== "emergency", full: true },
    { k: `${p}.city`, label: "City" }, { k: `${p}.state`, label: "State" }, { k: `${p}.pincode`, label: "Pincode" },
    { k: `${p}.country`, label: "Country" }, { k: `${p}.contactNumber`, label: "Contact Number" },
    ...(p === "emergency" ? [{ k: `${p}.contactName`, label: "Contact Person" }, { k: `${p}.relationship`, label: "Relationship" }] : [])
  ];
  const EDU: F[] = [{ k: "qualification", label: "Qualification" }, { k: "institute", label: "Institute" }, { k: "startYear", label: "Start Year", type: "number" }, { k: "endYear", label: "End Year", type: "number" }, { k: "grade", label: "Grade" }, { k: "area", label: "Qualification Area" }, { k: "highest", label: "Highest qualification", type: "yesno" }];
  const FAMILY: F[] = [{ k: "name", label: "Full Name" }, { k: "relationship", label: "Relationship", type: "select", options: ["Father", "Mother", "Spouse", "Brother", "Sister", "Son", "Daughter", "Other"] }, { k: "dob", label: "Date of Birth", type: "date" }, { k: "contactNumber", label: "Contact Number" }, { k: "profession", label: "Profession" }, { k: "remarks", label: "Remarks" }];

  const prevMonths = listOf("previousEmployment").reduce((n, r) => n + monthsBetween(r.fromDate, r.toDate), 0);
  const curMonths = monthsBetween(employee.joinDate, employee.leftDate || undefined);
  const JOB: F[] = [
    { k: "firstHireDate", label: "First Hire Date", type: "date" },
    { k: "_joinDate", label: "Date Of Joining", emp: "joinDate", type: "date" },
    { k: "confirmationDate", label: "Confirmation Date", type: "date" },
    { k: "probationDays", label: "Probation Period (days)", type: "number" },
    { k: "noticeDays", label: "Notice Period (days)", type: "number" },
    { k: "_employmentStatus", label: "Employment Type", emp: "employmentStatus", type: "select", options: ["Probation", "Trainee", "Confirmed"] },
    { k: "referredBy", label: "Referred By" },
    { k: "_department", label: "Department", emp: "department" },
    { k: "_designation", label: "Designation", emp: "designation", readOnly: true },
    { k: "_territory", label: "Location (HQ)", emp: "territory", readOnly: true },
    { k: "_leftDate", label: "Separated On", emp: "leftDate", type: "date", readOnly: true }
  ];
  const REF: F[] = [{ k: "name", label: "Full Name" }, { k: "relationship", label: "How they know the employee", type: "select", options: ["Family member", "Relative", "Friend", "Former colleague", "Former manager", "Zivira employee", "Other"] }, { k: "contactNumber", label: "Contact Number" }, { k: "email", label: "Email" }, { k: "occupation", label: "Occupation / Company" }, { k: "address", label: "Address" }];
  const PREV: F[] = [{ k: "company", label: "Company" }, { k: "designation", label: "Designation" }, { k: "fromDate", label: "From", type: "date" }, { k: "toDate", label: "To", type: "date" }, { k: "reason", label: "Reason for leaving" }];
  const BG: F[] = [{ k: "verificationStatus", label: "Verification Status", type: "select", options: ["Pending", "In Progress", "Verified", "Failed"] }, { k: "completedOn", label: "Verification Completed On", type: "date" }, { k: "agencyName", label: "Agency Name" }, { k: "remarks", label: "Remarks", full: true }];
  const BANK: F[] = [
    { k: "accountHolderName", label: "Name" }, { k: "bankName", label: "Bank Name" }, { k: "branch", label: "Bank Branch" },
    { k: "accountNumber", label: "Bank Account No.", secret: true }, { k: "ifsc", label: "IFSC Code", secret: true },
    { k: "accountType", label: "Account Type", type: "select", options: ["Saving", "Current", "Salary"] },
    { k: "paymentType", label: "Payment Type", type: "select", options: ["Bank Transfer", "Cash", "Cheque", "DD"] }, { k: "ddPayableAt", label: "DD Payable At" }
  ];
  const ESI: F[] = [{ k: "esiCovered", label: "Covered Under ESI?", type: "yesno" }, { k: "esiNumber", label: "ESI Number" }];
  const PF: F[] = [
    { k: "pfCovered", label: "Covered Under PF?", type: "yesno" }, { k: "uan", label: "UAN" }, { k: "pfNumber", label: "PF No." },
    { k: "pfJoinDate", label: "PF Join Date", type: "date" }, { k: "familyPfNo", label: "Family PF No." }, { k: "epsMember", label: "Is Existing Member of EPS?", type: "yesno" },
    { k: "excessEpf", label: "Allow Excess EPF Contribution?", type: "yesno" }, { k: "excessEps", label: "Allow Excess EPS Contribution?", type: "yesno" }, { k: "pfNote", label: "Note" }
  ];
  const OTHER: F[] = [{ k: "lwfCovered", label: "Covered Under LWF?", type: "yesno" }, { k: "ptCovered", label: "Covered Under Professional Tax?", type: "yesno" }, { k: "pan", label: "PAN Number", secret: true }];

  const block = (id: string, section: string, title: string, icon: string, fields: F[]) => (
    <Card key={id} title={title} icon={icon} onEdit={() => openEdit(id, section, fields)}><Grid section={section} fields={fields} /></Card>
  );

  return (
    <div>
      {tab === "Personal" && (
        <>
          {block("basic", "personal", "Personal", "badge", BASIC)}
          {block("pinfo", "personal", "Personal Info", "id_card", PINFO)}
          {block("bio", "biometric", "Biometric Details", "fingerprint", BIO)}
          {block("marital", "marital", "Marital Info", "favorite", MARITAL)}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-6">
            {block("perm", "address", "Permanent Address", "home", addr("permanent"))}
            {block("pres", "address", "Present Address", "location_on", addr("present"))}
            {block("emer", "address", "Emergency Contact", "emergency", addr("emergency"))}
          </div>
          <ListCards section="education" fields={EDU} icon="school" title={(r) => s(r.qualification)} empty="No education added." />
          <ListCards section="family" fields={FAMILY} icon="family_restroom" title={(r) => `${s(r.name)}${r.relationship ? ` · ${s(r.relationship)}` : ""}`} empty="No family details added." />
          <ListCards section="references" fields={REF} icon="contacts" title={(r) => `${s(r.name)}${r.relationship ? ` · ${s(r.relationship)}` : ""}`} empty="No referral details added." />
        </>
      )}
      {tab === "Job" && (
        <>
          <Card title="Employment Details" icon="work" onEdit={() => openEdit("job", "job", JOB)}>
            <Grid section="job" fields={JOB} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-10 mt-6 pt-6 border-t border-gray-100 dark:border-gray-800">
              <div><p className="text-sm text-gray-500 mb-1">Total Experience</p><p className="font-medium">{yearsMonths(curMonths + prevMonths)}</p></div>
              <div><p className="text-sm text-gray-500 mb-1">Reporting Manager</p><p className="font-medium">{managerName || "-"}</p></div>
            </div>
            <p className="text-[11px] text-gray-400 mt-4">Designation, HQ and reporting manager are changed in Employee Directory (Edit details) or the Organogram.</p>
          </Card>
          <Card title="Experience Summary" icon="timeline">
            <div className="grid grid-cols-3 text-center">
              <div><p className="text-xl font-bold text-teal-600">{prevMonths ? yearsMonths(prevMonths) : "-"}</p><p className="text-sm text-gray-500">Previous Experience</p></div>
              <div><p className="text-xl font-bold text-teal-600">{yearsMonths(curMonths)}</p><p className="text-sm text-gray-500">In Zivira</p></div>
              <div><p className="text-xl font-bold text-teal-600">{yearsMonths(curMonths + prevMonths)}</p><p className="text-sm text-gray-500">Total Experience</p></div>
            </div>
          </Card>
          <ListCards section="previousEmployment" fields={PREV} icon="history" title={(r) => s(r.company)} empty="No previous employment added." />
          {block("bg", "background", "Background Check", "verified_user", BG)}
        </>
      )}
      {tab === "Pay" && (
        <>
          {block("bank", "bank", "Bank Details", "account_balance", BANK)}
          <p className="text-[11px] text-gray-400 mt-2">Salary breakup: see the Salary (CTC) tab. Payslips: Payslips tab.</p>
        </>
      )}
      {tab === "Statutory" && (
        <>
          {block("esi", "statutory", "ESI Account", "health_and_safety", ESI)}
          {block("pf", "statutory", "PF Account", "savings", PF)}
          {block("other", "statutory", "LWF / Professional Tax / PAN", "receipt_long", OTHER)}
          <p className="text-[11px] text-gray-400 mt-2">Payroll rule: ESI 0.75% when gross ≤ ₹20,999; PF 12% of Basic; PT by state slab.</p>
        </>
      )}

      {edit && (
        <div className="fixed inset-0 z-[120] bg-black/50 flex items-center justify-center p-4" onClick={() => setEdit(null)}>
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-lg font-bold text-gray-900 dark:text-white">{edit.listIndex === -1 ? "Add" : "Edit"} - {employee.name}</h2>
              <button type="button" onClick={() => setEdit(null)} className="text-gray-400 hover:text-gray-700 text-xl leading-none" aria-label="Close">×</button>
            </div>
            <div className="overflow-y-auto px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {edit.fields.map((f) => (
                <label key={f.k} className={`flex flex-col gap-1 text-sm font-medium text-gray-600 dark:text-gray-300 ${f.full ? "sm:col-span-2" : ""}`}>
                  {f.label}{f.readOnly ? <span className="text-[10px] text-gray-400 font-normal">(changed in Employee Directory)</span> : null}
                  <Input f={f} value={edit.values[f.k]} onChange={(v) => setEdit((x) => (x ? { ...x, values: { ...x.values, [f.k]: v } } : x))} />
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-200 dark:border-gray-800">
              <button type="button" onClick={() => setEdit(null)} className="h-10 px-4 rounded-md border border-gray-300 text-sm font-semibold">Cancel</button>
              <button type="button" disabled={saving} onClick={() => void save()} className="h-10 px-5 rounded-md text-sm font-semibold text-white disabled:opacity-60" style={{ background: "#ea580c" }}>{saving ? "Saving..." : "Save"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
