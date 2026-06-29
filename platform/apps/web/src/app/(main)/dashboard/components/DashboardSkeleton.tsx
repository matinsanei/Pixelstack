// src/app/(main)/dashboard/components/DashboardSkeleton.tsx

/**
 * PixelStack UI Skeleton Component
 * --------------------------------
 * Loading placeholder for the dashboard layout.
 * Provides a smooth shimmer animation while
 * dashboard data and user context are loading.
 *
 * Mobile-first: matches the actual DashboardClient layout
 * (mobile header + content on small screens, sidebar + content on desktop).
 */

export default function DashboardSkeleton() {
  return (
    <>
      {/* ─── Mobile Header Skeleton (hidden on lg+) ─────────────────────── */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#101015]/95 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between h-16 px-4">
          <div className="w-10 h-10 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-xl animate-shimmer" />
          <div className="h-5 w-28 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg animate-shimmer" />
          <div className="w-9" />
        </div>
      </div>

      {/* ─── Content Area ────────────────────────────────────────────────── */}
      <div className="pt-4 lg:pt-0 pb-20 md:pb-6 lg:pb-8 px-4 sm:px-6 lg:px-8 max-w-full">
        <div className="flex flex-col lg:flex-row gap-4 md:gap-6">

          {/* ─── Sidebar Skeleton (hidden on mobile, visible md+) ────────── */}
          <aside className="hidden md:block w-72 sticky top-24 h-fit rounded-2xl shadow-xl shadow-gray-200/50 dark:shadow-purple-500/10 border border-gray-200 dark:border-gray-800 p-5">
            <div className="h-14 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-2xl animate-shimmer" />
            <div className="space-y-2 mt-3">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-xl animate-shimmer"
                  style={{ animationDelay: `${i * 0.05}s` }}
                />
              ))}
            </div>
          </aside>

          {/* ─── Main Content Skeleton ───────────────────────────────────── */}
          <main className="flex-1 min-w-0 space-y-4">
            {/* Profile overview card */}
            <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 md:p-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 md:w-20 md:h-20 bg-gradient-to-br from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-2xl animate-shimmer" />
                <div className="flex-1 space-y-3">
                  <div className="h-5 md:h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/3 animate-shimmer" />
                  <div className="h-4 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/4 animate-shimmer" />
                </div>
              </div>
            </div>

            {/* Account info skeleton */}
            <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 md:p-6">
              <div className="h-5 md:h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/4 mb-4 animate-shimmer" />
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-[#2a2a30] rounded-xl animate-shimmer" style={{ animationDelay: `${i * 0.1}s` }}>
                    <div className="w-10 h-10 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#3a3a40] dark:via-[#4a4a50] dark:to-[#3a3a40] rounded-xl shrink-0" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#3a3a40] dark:via-[#4a4a50] dark:to-[#3a3a40] rounded-lg w-1/4" />
                      <div className="h-4 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#3a3a40] dark:via-[#4a4a50] dark:to-[#3a3a40] rounded-lg w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Stats grid skeleton */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-3 md:p-4 h-20 md:h-24 animate-shimmer"
                  style={{ animationDelay: `${i * 0.1}s` }}
                >
                  <div className="h-3 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-1/2 mb-2" />
                  <div className="h-5 md:h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-lg w-3/4" />
                </div>
              ))}
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
