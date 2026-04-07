"use client";

interface SidebarHeaderProps {
  isMinimized: boolean;
  onToggle: () => void;
}

export default function SidebarHeader({ isMinimized, onToggle }: SidebarHeaderProps) {
  return (
    <div
      className={`
        flex items-center h-16 px-3 shrink-0
        border-b border-gray-200 dark:border-gray-700
        transition-all duration-300
        ${isMinimized ? "justify-center" : "justify-between"}
      `}
    >
      {/* لوگو - opacity transition به جای حذف */}
      <span
        className={`
          font-bold text-xl text-indigo-600 dark:text-indigo-400
          whitespace-nowrap overflow-hidden
          transition-all duration-200
          ${isMinimized
            ? "opacity-0 w-0"
            : "opacity-100 w-auto"
          }
        `}
      >
        Aidea
      </span>

      {/* دکمه toggle */}
      <button
        onClick={onToggle}
        className="
          p-2 rounded-lg shrink-0
          text-gray-500 dark:text-gray-400
          hover:bg-gray-100 dark:hover:bg-gray-700
          hover:text-indigo-600 dark:hover:text-indigo-400
          transition-all duration-200
        "
        aria-label={isMinimized ? "Expand sidebar" : "Collapse sidebar"}
      >
        <svg
          className={`h-5 w-5 transition-transform duration-300 ${isMinimized ? "rotate-180" : "rotate-0"}`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M11 19l-7-7 7-7M18 19l-7-7 7-7"
          />
        </svg>
      </button>
    </div>
  );
}
