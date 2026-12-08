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
        justify-${isMinimized ? "center" : "end"}
      `}
    >

      <button
        onClick={onToggle}
        className="
          p-2 rounded-lg shrink-0
          text-gray-500 dark:text-gray-400
          hover:bg-gray-100 dark:hover:bg-gray-700
          hover:text-zinc-900 dark:hover:text-white
          transition-all duration-200
        "
        aria-label={isMinimized ? "Expand sidebar" : "Collapse sidebar"}
      >
        {isMinimized ? (
          // Expand icon -> >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        ) : (
          // Collapse icon -> <
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M15 19l-7-7 7-7"
            />
          </svg>
        )}
      </button>
    </div>
  );
}
