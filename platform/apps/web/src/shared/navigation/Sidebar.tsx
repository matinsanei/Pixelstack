"use client";

import SidebarHeader from "./SidebarHeader";
import SidebarNav from "./SidebarNav";
import SidebarBottomSection from "./SidebarBottomSection";
import SidebarFooter from "./SidebarFooter";

interface SidebarProps {
  isMinimized: boolean;
  onToggle: () => void;
}

export default function Sidebar({ isMinimized, onToggle }: SidebarProps) {
  return (
    <aside
      className={`
        fixed top-16 left-0 z-40
        h-[calc(100vh-4rem)] /* 4rem = 64px, یعنی همون ارتفاع هدر */
        flex flex-col
        bg-[#141419] /* خاکستری بسیار تیره */
        border-r border-white/10 /* حاشیه نازک و روشن */
        backdrop-blur-xl shadow-[0_0_40px_rgba(0,0,0,0.35)] /* افکت بلور و سایه */
        transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${isMinimized ? "w-[72px]" : "w-64"} /* عرض کم در حالت بسته، عرض کامل در حالت باز */
      `}
    >
      <SidebarHeader isMinimized={isMinimized} onToggle={onToggle} />
      
      <SidebarNav isMinimized={isMinimized} />
      
      {/* بخش پایینی - مثل Discord */}
      <div className="mt-auto">
        <SidebarBottomSection isMinimized={isMinimized} />
        <SidebarFooter isMinimized={isMinimized} />
      </div>
    </aside>
  );
}
