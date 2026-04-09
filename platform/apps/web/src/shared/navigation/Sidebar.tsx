"use client";

import SidebarNav from "./SidebarNav";
import SidebarBottomSection from "./SidebarBottomSection";
import SidebarFooter from "./SidebarFooter";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface SidebarProps {
  isMinimized: boolean;
  onToggle: () => void;
}

export default function Sidebar({ isMinimized, onToggle }: SidebarProps) {
  return (
    <aside
      className={`
        fixed top-16 left-0 z-40
        h-[calc(100dvh-4rem)]
        flex flex-col
        bg-[#141419]/90 backdrop-blur-2xl
        border-r border-white/5
        shadow-[4px_0_24px_rgba(0,0,0,0.5)]
        transition-[width] duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${isMinimized ? "w-[72px]" : "w-64"}
      `}
    >
      {/* بخش بالا: لوگو و دکمه Toggle (ثابت) */}
      <div className="flex items-center justify-between h-16 px-4 border-b border-white/5 shrink-0">
        <div
          className={`
            font-semibold text-[1.35rem]
            bg-gradient-to-r from-indigo-400 to-indigo-300
            text-transparent bg-clip-text tracking-tight
            whitespace-nowrap overflow-hidden
            transition-all duration-300
            ${isMinimized ? "w-0 opacity-0" : "w-auto opacity-100"}
          `}
        >
          Aidea
        </div>
        <button
          onClick={onToggle}
          className="p-2 rounded-lg text-gray-400 hover:bg-gray-700/50 hover:text-white transition-colors"
          title={isMinimized ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isMinimized ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      {/* بخش میانی با قابلیت اسکرول و اسکرول‌بار مخفی */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-hide pt-4">
        {/*
          خطا رفع شد: پراپ onToggle از اینجا حذف شده است
        */}
        <SidebarNav isMinimized={isMinimized} />
      </div>

      {/* بخش پایین: همیشه چسبیده به کف سایدبار (ثابت) */}
      <div className="border-t border-white/5 bg-[#141419]/50 shrink-0">
        <SidebarBottomSection isMinimized={isMinimized} />
        <SidebarFooter isMinimized={isMinimized} />
      </div>

      {/* استایل برای مخفی کردن اسکرول‌بار */}
      <style jsx global>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </aside>
  );
}
