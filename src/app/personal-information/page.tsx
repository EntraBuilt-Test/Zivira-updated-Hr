"use client";

import { useState } from "react";

export default function PersonalInformationPage() {
  const [activeTab, setActiveTab] = useState<"Personal - Entry">("Personal - Entry");

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-800 dark:text-gray-200">Personal Information</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-2">Manage personal information and entries.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-4 border-b border-gray-200 dark:border-gray-800 pb-6">
        <button
          onClick={() => setActiveTab("Personal - Entry")}
          className={`px-5 py-2.5 rounded-lg font-semibold transition-colors ${activeTab === 'Personal - Entry' ? 'bg-orange-600 text-white shadow-sm' : 'bg-gray-100 text-gray-700 hover:bg-gray-200 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700'}`}
        >
          Personal - Entry
        </button>
      </div>

      {/* Content */}
      <div className="pt-4">
        {activeTab === "Personal - Entry" && (
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 shadow-sm p-6">
            <h2 className="text-lg font-bold mb-4">Personal Information Entry</h2>
            <p className="text-gray-500">Personal information entry form will go here.</p>
          </div>
        )}
      </div>
    </div>
  );
}
