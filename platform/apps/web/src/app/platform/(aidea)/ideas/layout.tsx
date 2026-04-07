"use client";

import { useState } from "react";
import { ReactNode } from "react";
import { GlobalNav, Sidebar } from "@/shared/navigation";

export default function AideaLayout({ children }: { children: ReactNode }) {
  const [isMinimized, setIsMinimized] = useState(false);

  const toggleSidebar = () => setIsMinimized((prev) => !prev);

  return (
    <div
      dir="ltr"
      className="font-sans antialiased text-gray-800 dark:text-gray-200 bg-gray-50 dark:bg-gray-900 min-h-screen"
    >
      {/* هدر */}
      <GlobalNav onMobileMenuToggle={toggleSidebar} />

      {/* سایدبار */}
      <Sidebar isMinimized={isMinimized} onToggle={toggleSidebar} />

      {/* محتوای اصلی */}
      <main
        className={`
          pt-16 min-h-screen
          transition-all duration-300 ease-in-out
          ${isMinimized ? "md:pl-[72px]" : "md:pl-64"}
        `}
      >
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
