"use client";

interface SidebarFooterProps {
  isMinimized: boolean;
}

const mockUsers = [
  {
    id: 1,
    name: "Alex Johnson",
    role: "Innovator",
    initials: "AJ",
    status: "online" as const,
    gradient: "from-indigo-500 to-purple-600",
  }
];

const statusColors = {
  online: "bg-green-500",
  busy: "bg-yellow-400",
  offline: "bg-gray-400",
} as const;

export default function SidebarFooter({ isMinimized }: SidebarFooterProps) {
  const user = mockUsers[0];

  return (
    <div className="border-t border-white/10 p-3">
      <button
        className={`
          w-full flex items-center p-2 rounded-xl
          hover:bg-white/5 transition-all duration-300 group
          ${isMinimized ? "justify-center gap-0" : "justify-start gap-3"}
        `}
      >
        {/* ---------------- Avatar wrapper (ALWAYS FIXED SIZE) ---------------- */}
        <div className="shrink-0 flex items-center justify-center">
          <div
            className={`
              relative w-10 h-10 rounded-full flex items-center justify-center
              bg-gradient-to-br ${user.gradient}
              text-white text-sm font-bold
              ring-2 ring-transparent
              group-hover:ring-indigo-400
              transition-all duration-300
            `}
          >
            {user.initials}

            {/* Status dot */}
            <span
              className={`
                absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full
                ring-2 ring-[#141419]
                ${statusColors[user.status]}
              `}
            />
          </div>
        </div>

        {/* ------------------- Collapsing user info ------------------- */}
        <div
          className={`
            overflow-hidden flex flex-col transition-all duration-300
            ${isMinimized ? "opacity-0 w-0" : "opacity-100 w-auto"}
          `}
        >
          <p className="text-sm font-semibold text-gray-100 truncate">
            {user.name}
          </p>
          <p className="text-xs text-gray-400 truncate">
            {user.role}
          </p>
        </div>

        {/* ------------------- Settings icon ------------------- */}
        <div
          className={`
            shrink-0 transition-all duration-300 text-gray-400
            group-hover:text-gray-200
            ${isMinimized ? "opacity-0 w-0" : "opacity-100 w-5"}
          `}
        >
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
            />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            />
          </svg>
        </div>
      </button>
    </div>
  );
}
