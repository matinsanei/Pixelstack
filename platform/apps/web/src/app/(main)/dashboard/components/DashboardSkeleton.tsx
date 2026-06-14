// src/app/(main)/dashboard/components/DashboardSkeleton.tsx

/**
 * PixelStack UI Skeleton Component
 * --------------------------------
 * Loading placeholder for the dashboard layout.
 * Provides a smooth shimmer animation while
 * dashboard data and user context are loading.
 */

export default function DashboardSkeleton() {
  return (
    <div className="p-4 md:p-6 lg:p-8 flex flex-col md:flex-row gap-4 md:gap-6">
      {/* Sidebar skeleton */}
      <aside className="w-full md:w-72 space-y-2">
        {/* Sidebar header */}
        <div className="h-14 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-2xl animate-shimmer" />
        
        {/* Sidebar menu items */}
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div
            key={i}
            className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-xl animate-shimmer"
            style={{ animationDelay: `${i * 0.05}s` }}
          />
        ))}
      </aside>

      {/* Main content skeleton */}
      <main className="flex-1 space-y-4">
        {/* Header skeleton - User Profile */}
        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 md:p-6">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 bg-gradient-to-br from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-2xl animate-shimmer" />
            <div className="flex-1 space-y-3">
              <div className="h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/4 animate-shimmer" />
              <div className="h-4 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/5 animate-shimmer" />
            </div>
          </div>
        </div>

        {/* Content cards skeleton */}
        <div className="space-y-4">
          {/* Account Information skeleton */}
          <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 md:p-6">
            <div className="h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/4 mb-4 animate-shimmer" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-[#2a2a30] rounded-xl animate-shimmer" style={{ animationDelay: `${i * 0.1}s` }}>
                  <div className="w-10 h-10 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#3a3a40] dark:via-[#4a4a50] dark:to-[#3a3a40] rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#3a3a40] dark:via-[#4a4a50] dark:to-[#3a3a40] rounded-lg w-1/4" />
                    <div className="h-4 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#3a3a40] dark:via-[#4a4a50] dark:to-[#3a3a40] rounded-lg w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Stats grid skeleton */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 h-24 animate-shimmer"
                style={{ animationDelay: `${i * 0.1}s` }}
              >
                <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/2 mb-2" />
                <div className="h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-3/4" />
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}