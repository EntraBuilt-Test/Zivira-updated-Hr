"use client";

import { useState } from "react";

// Mock Data
const STATES = [
  "Tamil Nadu",
  "Karnataka",
  "Maharashtra",
  "Delhi",
  "Kerala",
  "Telangana",
  "Gujarat",
  "West Bengal",
];

const MOCK_HOLIDAYS: Record<string, { id: string; name: string; date: string; type: "Mandatory" | "Optional" }[]> = {
  "Tamil Nadu": [
    { id: "tn-1", name: "New Year's Day", date: "2026-01-01", type: "Mandatory" },
    { id: "tn-2", name: "Pongal", date: "2026-01-14", type: "Mandatory" },
    { id: "tn-3", name: "Thiruvalluvar Day", date: "2026-01-15", type: "Mandatory" },
    { id: "tn-4", name: "Republic Day", date: "2026-01-26", type: "Mandatory" },
    { id: "tn-5", name: "Tamil New Year", date: "2026-04-14", type: "Mandatory" },
    { id: "tn-6", name: "May Day", date: "2026-05-01", type: "Mandatory" },
    { id: "tn-7", name: "Independence Day", date: "2026-08-15", type: "Mandatory" },
    { id: "tn-8", name: "Ganesh Chaturthi", date: "2026-09-14", type: "Optional" },
    { id: "tn-9", name: "Gandhi Jayanti", date: "2026-10-02", type: "Mandatory" },
    { id: "tn-10", name: "Ayudha Pooja", date: "2026-10-18", type: "Optional" },
    { id: "tn-11", name: "Deepavali", date: "2026-11-08", type: "Mandatory" },
    { id: "tn-12", name: "Christmas", date: "2026-12-25", type: "Mandatory" },
  ],
  "Karnataka": [
    { id: "ka-1", name: "New Year's Day", date: "2026-01-01", type: "Optional" },
    { id: "ka-2", name: "Makara Sankranti", date: "2026-01-14", type: "Mandatory" },
    { id: "ka-3", name: "Republic Day", date: "2026-01-26", type: "Mandatory" },
    { id: "ka-4", name: "Ugadi", date: "2026-03-20", type: "Mandatory" },
    { id: "ka-5", name: "May Day", date: "2026-05-01", type: "Mandatory" },
    { id: "ka-6", name: "Independence Day", date: "2026-08-15", type: "Mandatory" },
    { id: "ka-7", name: "Ganesh Chaturthi", date: "2026-09-14", type: "Mandatory" },
    { id: "ka-8", name: "Gandhi Jayanti", date: "2026-10-02", type: "Mandatory" },
    { id: "ka-9", name: "Ayudha Pooja", date: "2026-10-18", type: "Mandatory" },
    { id: "ka-10", name: "Kannada Rajyotsava", date: "2026-11-01", type: "Mandatory" },
    { id: "ka-11", name: "Deepavali", date: "2026-11-08", type: "Mandatory" },
    { id: "ka-12", name: "Christmas", date: "2026-12-25", type: "Mandatory" },
  ],
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const options: Intl.DateTimeFormatOptions = { weekday: 'long', month: 'long', day: 'numeric' };
  return date.toLocaleDateString('en-US', options);
};

const getMonthName = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'long' });
};

export default function HolidaysPage() {
  const [activeTab, setActiveTab] = useState<"State Master" | "Holiday Calendar">("Holiday Calendar");
  const [selectedState, setSelectedState] = useState<string>("Tamil Nadu");
  const [searchStateQuery, setSearchStateQuery] = useState("");

  const filteredStates = STATES.filter(s => s.toLowerCase().includes(searchStateQuery.toLowerCase()));
  const holidays = MOCK_HOLIDAYS[selectedState] || [];

  // Group holidays by month
  const groupedHolidays = holidays.reduce((acc, holiday) => {
    const month = getMonthName(holiday.date);
    if (!acc[month]) acc[month] = [];
    acc[month].push(holiday);
    return acc;
  }, {} as Record<string, typeof holidays>);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between pb-4">
        <div>
          <h1 className="text-3xl font-headline-lg font-bold text-on-surface">Statewise Holiday Fixation</h1>
          <p className="text-on-surface-variant font-body-lg mt-1">Manage state masters and holiday calendars for all branches.</p>
        </div>
        <div className="flex items-center gap-3">
          <button className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg font-label-lg font-semibold border border-surface-container-high bg-surface-container-lowest text-on-surface hover:bg-surface-container-low transition-colors shadow-sm">
            <span className="material-symbols-outlined text-[20px]">download</span>
            Export Policy
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-surface-container rounded-xl w-fit">
        <button
          onClick={() => setActiveTab("State Master")}
          className={`px-5 py-2.5 rounded-lg font-label-lg font-semibold transition-all duration-200 ${
            activeTab === "State Master"
              ? "bg-surface-container-lowest text-primary shadow-sm ring-1 ring-black/5 dark:ring-white/10"
              : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-hover"
          }`}
        >
          State Master
        </button>
        <button
          onClick={() => setActiveTab("Holiday Calendar")}
          className={`px-5 py-2.5 rounded-lg font-label-lg font-semibold transition-all duration-200 ${
            activeTab === "Holiday Calendar"
              ? "bg-surface-container-lowest text-primary shadow-sm ring-1 ring-black/5 dark:ring-white/10"
              : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container-hover"
          }`}
        >
          Holiday Calendar
        </button>
      </div>

      {/* Content */}
      <div className="mt-6">
        {activeTab === "State Master" && (
          <div className="bg-surface-container-lowest rounded-xl border border-surface-container-high shadow-sm p-12 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant mb-4">
              <span className="material-symbols-outlined text-3xl">map</span>
            </div>
            <h2 className="font-headline-md font-bold text-on-surface mb-2">State Master Configuration</h2>
            <p className="text-on-surface-variant font-body-md max-w-md mx-auto mb-6">
              Configure the list of active states where your organization has offices. You can map these states to specific holiday calendars.
            </p>
            <button className="h-10 px-6 bg-primary text-on-primary rounded-lg font-label-lg font-semibold hover:bg-primary/90 transition-colors shadow-sm">
              Add New State
            </button>
          </div>
        )}

        {activeTab === "Holiday Calendar" && (
          <div className="flex gap-6 h-[75vh] min-h-[600px]">
            {/* Left Panel: State Selector */}
            <div className="w-[30%] flex flex-col bg-surface-container-lowest rounded-xl border border-surface-container-high shadow-sm overflow-hidden">
              <div className="p-4 border-b border-surface-container-high">
                <h3 className="font-headline-sm font-bold text-on-surface mb-4">Select State</h3>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">search</span>
                  <input
                    type="text"
                    placeholder="Search states..."
                    value={searchStateQuery}
                    onChange={(e) => setSearchStateQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 bg-surface-container rounded-lg border-none focus:ring-2 focus:ring-primary focus:bg-surface-container-lowest transition-colors font-body-md text-on-surface placeholder:text-on-surface-variant/50"
                  />
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-3 space-y-1 scrollbar-thin scrollbar-thumb-surface-container-high">
                {filteredStates.map((state) => (
                  <button
                    key={state}
                    onClick={() => setSelectedState(state)}
                    className={`w-full text-left px-4 py-3 rounded-lg flex items-center justify-between transition-all duration-200 ${
                      selectedState === state
                        ? "bg-primary-container/20 text-primary font-semibold ring-1 ring-primary/20"
                        : "text-on-surface hover:bg-surface-container-low font-medium"
                    }`}
                  >
                    <span className="font-label-lg">{state}</span>
                    <span className={`material-symbols-outlined text-[20px] transition-transform duration-300 ${selectedState === state ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-2'}`}>
                      chevron_right
                    </span>
                  </button>
                ))}
                {filteredStates.length === 0 && (
                  <div className="text-center py-8 text-on-surface-variant font-body-md">
                    No states match your search.
                  </div>
                )}
              </div>
            </div>

            {/* Right Panel: Holiday Calendar */}
            <div className="w-[70%] flex flex-col bg-surface-container-lowest rounded-xl border border-surface-container-high shadow-sm overflow-hidden">
              <div className="p-6 border-b border-surface-container-high flex items-center justify-between bg-surface-container-low/30 backdrop-blur-md">
                <div>
                  <h2 className="font-headline-md font-bold text-on-surface flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary">calendar_month</span>
                    {selectedState} - Holiday Calendar 2026
                  </h2>
                  <p className="text-on-surface-variant font-body-sm mt-1">{holidays.length} holidays configured for this region.</p>
                </div>
                <button className="h-10 px-5 bg-primary text-on-primary rounded-lg font-label-lg font-semibold hover:bg-primary/90 transition-colors shadow-sm inline-flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px]">add</span>
                  Add Holiday
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-surface-container-high bg-gray-50/50 dark:bg-gray-950/50">
                {holidays.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center">
                    <div className="w-20 h-20 rounded-full bg-surface-container-high/50 flex items-center justify-center text-on-surface-variant mb-6">
                      <span className="material-symbols-outlined text-4xl">event_busy</span>
                    </div>
                    <h3 className="font-headline-sm font-bold text-on-surface mb-2">No Holidays Configured</h3>
                    <p className="text-on-surface-variant font-body-md max-w-sm mb-6">
                      There are currently no holidays configured for {selectedState}. Start by adding the regional holidays.
                    </p>
                    <button className="h-10 px-6 border border-primary text-primary rounded-lg font-label-lg font-semibold hover:bg-primary-container/20 transition-colors">
                      Add First Holiday
                    </button>
                  </div>
                ) : (
                  <div className="space-y-8">
                    {Object.entries(groupedHolidays).map(([month, monthHolidays]) => (
                      <div key={month}>
                        <h3 className="font-label-md-caps uppercase tracking-wider text-on-surface-variant mb-4 pl-2 sticky top-0 bg-gray-50/90 dark:bg-gray-950/90 backdrop-blur-sm py-2 z-10">
                          {month} 2026
                        </h3>
                        <div className="space-y-3">
                          {monthHolidays.map((holiday) => (
                            <div
                              key={holiday.id}
                              className="group flex items-center justify-between p-4 bg-surface-container-lowest rounded-xl border border-surface-container-high hover:border-primary/30 hover:shadow-sm transition-all duration-200"
                            >
                              <div className="flex items-center gap-5">
                                <div className="w-14 h-14 rounded-lg bg-primary-container/30 text-primary flex flex-col items-center justify-center ring-1 ring-primary/10">
                                  <span className="font-label-sm font-semibold uppercase">{new Date(holiday.date).toLocaleDateString('en-US', { month: 'short' })}</span>
                                  <span className="font-headline-md font-bold leading-none mt-0.5">{new Date(holiday.date).getDate()}</span>
                                </div>
                                <div>
                                  <h4 className="font-label-lg font-bold text-on-surface">{holiday.name}</h4>
                                  <p className="text-on-surface-variant font-body-sm mt-0.5">{formatDate(holiday.date)}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-6">
                                <span className={`px-3 py-1 rounded-full font-label-sm font-semibold inline-flex items-center gap-1.5 ${
                                  holiday.type === 'Mandatory' 
                                    ? 'bg-secondary-container/50 text-secondary-dark dark:text-secondary-light ring-1 ring-secondary/20' 
                                    : 'bg-surface-container-high text-on-surface-variant ring-1 ring-black/5 dark:ring-white/5'
                                }`}>
                                  {holiday.type === 'Mandatory' && <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>}
                                  {holiday.type}
                                </span>
                                <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                                  <button className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container transition-colors" title="Edit">
                                    <span className="material-symbols-outlined text-[20px]">edit</span>
                                  </button>
                                  <button className="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/20 transition-colors" title="Delete">
                                    <span className="material-symbols-outlined text-[20px]">delete</span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
