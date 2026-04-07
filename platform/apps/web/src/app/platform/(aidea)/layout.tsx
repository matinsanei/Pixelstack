"use client";

import { useState } from "react";
import { ReactNode } from "react";
import { GlobalNav, Sidebar } from "@/shared/navigation";

export default function AideaLayout({ children }: { children: ReactNode }) {
  // پیش‌فرض: بسته (مثل GitHub)
  const [isMinimized, setIsMinimized] = useState(true);

  const toggleSidebar = () => setIsMinimized((prev) => !prev);

  return (
    <div
      dir="ltr"
      className="font-sans antialiased text-gray-300 bg-[#0c0c0e] min-h-screen"
    >
      <GlobalNav
        isSidebarMinimized={isMinimized}
        onSidebarToggle={toggleSidebar}
      />

      <Sidebar isMinimized={isMinimized} onToggle={toggleSidebar} />

      <main
        className={`
          pt-16 min-h-screen
          transition-[padding] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
          ${isMinimized ? "md:pl-[72px]" : "md:pl-64"}
        `}
      >
        <div className="p-0">
          {children}
        </div>
      </main>
    </div>
  );
}
