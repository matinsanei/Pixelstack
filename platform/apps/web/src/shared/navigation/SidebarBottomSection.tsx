"use client";

import { useState } from "react";
import { ChevronDown, Plus, User, Volume2, Headphones } from "lucide-react"; // Headphones را اضافه کردیم

// داده‌های ماکاپ غنی‌تر، شامل کاربران متصل به هر کانال
const mockVoiceChannels = [
  { 
    id: 1, 
    name: "General", 
    users: [
      { id: 101, name: "Aria" },
      { id: 102, name: "Bahar" },
      { id: 103, name: "Kian" },
    ] 
  },
  { id: 2, name: "Brainstorming", users: [] },
  { id: 3, name: "Focus Session", users: [{ id: 104, name: "Sara" }] },
  {
    id: 4,
    name: "Gaming Room",
    users: [
      { id: 105, name: "Nima" },
      { id: 106, name: "Reza" },
    ]
  }
];

// کامپوننت آواتار کاربر (بدون تغییر)
const UserAvatar = ({ name }: { name: string }) => {
  const colors = ["bg-red-500", "bg-blue-500", "bg-green-500", "bg-yellow-500", "bg-purple-500", "bg-pink-500", "bg-indigo-500"];
  const color = colors[name.length % colors.length];
  const initial = name.charAt(0).toUpperCase();
  return (
    <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold ${color}`} title={name}>
      {initial}
    </div>
  );
};

interface SidebarVoiceSectionProps {
  isMinimized: boolean;
}

export default function SidebarVoiceSection({ isMinimized }: SidebarVoiceSectionProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [activeChannelId, setActiveChannelId] = useState<number | null>(1);

  const handleChannelClick = (channelId: number) => {
    setActiveChannelId(prevId => prevId === channelId ? null : channelId);
  }

  return (
    <div className="pt-2">
      {/* === بخش هدر کاملاً بازطراحی شده === */}
      <div className="px-3 mb-2 h-8 flex items-center">
        {isMinimized ? (
          // حالت مینیمایز: نمایش یک آیکون
          <div className="w-full flex justify-center items-center" title="Voice Channels">
            <Headphones size={20} className="text-gray-400" />
          </div>
        ) : (
          // حالت عادی: نمایش عنوان و دکمه‌ها
          <div className="w-full flex items-center justify-between">
            {/* دکمه برای باز/بسته کردن لیست */}
            <button
              onClick={() => setIsExpanded((prev) => !prev)}
              className="flex-1 flex items-center gap-1 text-left group"
            >
              <ChevronDown
                size={18}
                className={`text-gray-400 transition-transform duration-300 ${isExpanded ? "" : "-rotate-90"}`}
              />
              <span className="text-xs font-bold uppercase tracking-wider text-gray-400 group-hover:text-gray-200 transition-colors">
                Voice Channels
              </span>
            </button>
            {/* دکمه مجزا برای ایجاد کانال جدید */}
            <button title="Create Channel" className="p-1 text-gray-400 rounded hover:bg-white/10 hover:text-white transition-colors">
              <Plus size={16} />
            </button>
          </div>
        )}
      </div>

      {/* لیست کانال‌ها (بدون تغییر) */}
      <div
        className={`
          overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out
          ${isExpanded && !isMinimized ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}
        `}
      >
        <div className="px-2 pb-2 space-y-0.5">
          {mockVoiceChannels.map((channel) => {
            const isActive = activeChannelId === channel.id;
            return (
              <div key={channel.id}>
                <button
                  onClick={() => handleChannelClick(channel.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded-md transition-all duration-200 group ${isActive ? "bg-green-500/10 text-green-300" : "text-gray-300 hover:bg-white/10 hover:text-white"}`}
                >
                  <span className="flex items-center gap-2 flex-1 min-w-0">
                    <Volume2 size={16} className={isActive ? "text-green-400" : "text-gray-400"} />
                    <span className="truncate text-sm font-medium">{channel.name}</span>
                  </span>
                  {channel.users.length > 0 && !isActive && (
                    <span className="flex items-center gap-1 text-gray-400">
                      <span className="text-xs">{channel.users.length}</span>
                      <User size={12} />
                    </span>
                  )}
                </button>
                <div className={`overflow-hidden transition-[max-height,opacity] duration-300 ease-in-out pl-4 ${isActive ? "max-h-96 opacity-100" : "max-h-0 opacity-0"}`}>
                  <div className="py-1 space-y-2">
                    {channel.users.map(user => (
                      <div key={user.id} className="flex items-center gap-2.5 pl-4 group cursor-pointer">
                        <UserAvatar name={user.name} />
                        <span className="text-sm text-gray-300 group-hover:text-white transition-colors">
                          {user.name}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}



