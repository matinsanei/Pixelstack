"use client";

import { useState } from "react";

const SVGIcon = ({ size, className, children }: { size?: number, className?: string, children: React.ReactNode }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={size || 24} height={size || 24} viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden>{children}</svg>
);

const ChevronDown = (p: any) => (<SVGIcon {...p}><path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z" /></SVGIcon>);
const Plus = (p: any) => (<SVGIcon {...p}><path d="M224,128a8,8,0,0,1-8,8H136v80a8,8,0,0,1-16,0V136H40a8,8,0,0,1,0-16h80V40a8,8,0,0,1,16,0v80h80A8,8,0,0,1,224,128Z" /></SVGIcon>);
const User = (p: any) => (<SVGIcon {...p}><path d="M230.92,212c-15.23-26.33-38.7-45.21-66.09-54.16a72,72,0,1,0-73.66,0C63.78,166.78,40.31,185.66,25.08,212a8,8,0,1,0,13.85,8c18.84-32.56,52.14-52,89.07-52s70.23,19.44,89.07,52a8,8,0,1,0,13.85-8ZM72,96a56,56,0,1,1,56,56A56.06,56.06,0,0,1,72,96Z" /></SVGIcon>);
const Volume2 = (p: any) => (<SVGIcon {...p}><path d="M152,40V216a8,8,0,0,1-13.22,6.07L80,172H32a16,16,0,0,1-16-16V100A16,16,0,0,1,32,84H80l58.78-50.07A8,8,0,0,1,152,40Zm76.22,46.7A8,8,0,0,0,218,91.31,64,64,0,0,1,218,164.7a8,8,0,1,0,10.27,12.6A80,80,0,0,0,228.22,86.7Z" /></SVGIcon>);
const Headphones = (p: any) => (<SVGIcon {...p}><path d="M201.89,54.66A103.43,103.43,0,0,0,128.79,24H128A104,104,0,0,0,24,128v56a24,24,0,0,0,24,24H64a24,24,0,0,0,24-24V144a24,24,0,0,0-24-24H40.36A88.12,88.12,0,0,1,128,40h.54A87.67,87.67,0,0,1,215.14,120H192a24,24,0,0,0-24,24v40a24,24,0,0,0,24,24h16a24,24,0,0,0,24-24V128A103.41,103.41,0,0,0,201.89,54.66Z" /></SVGIcon>);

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
      <div className="px-3 mb-2 h-8 flex items-center">
        {isMinimized ? (
          <div className="w-full flex justify-center items-center" title="Voice Channels">
            <Headphones size={20} className="text-gray-400" />
          </div>
        ) : (
          <div className="w-full flex items-center justify-between">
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
            <button title="Create Channel" className="p-1 text-gray-400 rounded hover:bg-white/10 hover:text-white transition-colors">
              <Plus size={16} />
            </button>
          </div>
        )}
      </div>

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
