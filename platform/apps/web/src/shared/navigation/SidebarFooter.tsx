"use client";

interface SidebarFooterProps {
  isMinimized: boolean;
}

const mockUser = {
  name: "Alex Johnson",
  role: "Innovator",
  avatarInitials: "AJ",
  status: "online" as const,
};

export default function SidebarFooter({ isMinimized }: SidebarFooterProps) {
  return (
    <div className="border-t border-gray-200 dark:border-gray-700 p-3">
      <button
        className={`
          w-full flex items-center gap-3 p-2 rounded-lg
          hover:bg-gray-100 dark:hover:bg-gray-700/50
          transition-all duration-200
          group
          ${isMinimized ? "justify-center" : ""}
        `}
      >
        {/* Avatar - همیشه نمایش داده میشه */}
        <div className="
          relative shrink-0 w-9 h-9 rounded-full
          bg-gradient-to-br from-indigo-500 to-purple-600
          flex items-center justify-center
          text-white text-xs font-bold
          ring-2 ring-transparent
          group-hover:ring-indigo-500 dark:group-hover:ring-indigo-400
          transition-all duration-200
        ">
          {mockUser.avatarInitials}
          <span className={`
            absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full
            ring-2 ring-white dark:ring-gray-800
            ${mockUser.status === "online" ? "bg-green-500" : "bg-gray-400"}
          `} />
        </div>

        {/* ✅ User info - opacity transition */}
        <div
          className={`
            flex-1 text-left overflow-hidden
            transition-all duration-200
            ${isMinimized
              ? "opacity-0 w-0 overflow-hidden"
              : "opacity-100 w-auto"
            }
          `}
        >
          <p className="text-sm font-semibold text-gray-800 dark:text-gray-100 truncate whitespace-nowrap">
            {mockUser.name}
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 truncate whitespace-nowrap">
            {mockUser.role}
          </p>
        </div>

        {/* ✅ Settings icon - opacity transition */}
        <svg
          className={`
            h-4 w-4 shrink-0 text-gray-400 transition-all duration-200
            group-hover:text-gray-600 dark:group-hover:text-gray-300
            ${isMinimized ? "opacity-0 w-0" : "opacity-100 w-4"}
          `}
          fill="none" viewBox="0 0 24 24" stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
            d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
          />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      </button>
    </div>
  );
}
