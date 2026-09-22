"use client";

import { useState } from "react";

export default function LeaveEntitlementPage() {
  const [activeTab, setActiveTab] = useState<"Entry" | "View">("Entry");

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-200">Leave Entitlement</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Manage employee leave entitlements.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-4 border-b border-gray-200 dark:border-gray-800 pb-6">
        <button
          onClick={() => setActiveTab("Entry")}
          className={`px-5 py-2.5 rounded-lg font-semibold transition-colors ${activeTab === 'Entry' ? 'bg-orange-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'}`}
        >
          Entry
        </button>
        <button
          onClick={() => setActiveTab("View")}
          className={`px-5 py-2.5 rounded-lg font-semibold transition-colors ${activeTab === 'View' ? 'bg-orange-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'}`}
        >
          View
        </button>
      </div>

      {/* Content */}
      <div className="pt-4">
        {activeTab === "Entry" && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
            <h2 className="text-lg font-bold mb-4">Leave Entitlement Entry</h2>
            <p className="text-gray-500">Leave entitlement entry form will go here.</p>
          </div>
        )}

        {activeTab === "View" && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
            <h2 className="text-lg font-bold mb-4">Leave Entitlement View</h2>
            <p className="text-gray-500">Leave entitlement view list will go here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
