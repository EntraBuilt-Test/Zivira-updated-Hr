"use client";

import { usePathname } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";
import { useEffect, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import { getStoredUser } from "@/lib/api-client";

// Pages an employee (office staff, "Employee Login") may use: login, their own ESS pages and their own onboarding.
// These never show the HR menu.
export const isEmployeeArea = (p: string) => p === "/" || p.startsWith("/ess") || p === "/onboarding/me" || p.startsWith("/onboarding/me/");

export default function ClientLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isNoSidebar = isEmployeeArea(pathname);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // An employee login must never see HR screens: send them to their own dashboard.
  useEffect(() => {
    const u = getStoredUser();
    if (u?.portal === "EMPLOYEE" && !isEmployeeArea(pathname)) window.location.replace("/ess");
  }, [pathname]);

  return (
    <>
      <Toaster position="top-right" toastOptions={{ className: 'dark:bg-gray-800 dark:text-white border border-gray-200 dark:border-gray-700' }} />
      <Sidebar isCollapsed={isCollapsed} setIsCollapsed={setIsCollapsed} />
      <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${!isNoSidebar ? (isCollapsed ? 'ml-16' : 'ml-64') : ''}`}>
        {!isNoSidebar && <Header />}
        <main className={`flex-1 overflow-auto bg-gray-50 dark:bg-gray-950 ${isNoSidebar ? 'p-0' : 'p-6'}`}>
          {children}
        </main>
      </div>
    </>
  );
}
