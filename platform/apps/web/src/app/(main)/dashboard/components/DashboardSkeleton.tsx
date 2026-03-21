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
    <div className="p-6 md:p-8 flex flex-col md:flex-row gap-6">
      {/* Sidebar skeleton */}
      <aside className="w-full md:w-72 space-y-3">
        <div className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer" />
        <div
          className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
          style={{ animationDelay: "0.1s" }}
        />
        <div
          className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
          style={{ animationDelay: "0.2s" }}
        />
        <div
          className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
          style={{ animationDelay: "0.3s" }}
        />
        <div
          className="h-12 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
          style={{ animationDelay: "0.4s" }}
        />
      </aside>

      {/* Main content skeleton */}
      <main className="flex-1 space-y-6">
        {/* Header skeleton */}
        <div className="flex items-center gap-4">
          <div className="w-24 h-24 bg-gradient-to-br from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer" />
          <div className="flex-1 space-y-3">
            <div className="h-6 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-xl w-1/3 animate-shimmer" />
            <div
              className="h-4 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-lg w-1/4 animate-shimmer"
              style={{ animationDelay: "0.1s" }}
            />
          </div>
        </div>

        {/* Content cards skeleton */}
        <div className="space-y-4">
          <div
            className="h-32 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
            style={{ animationDelay: "0.2s" }}
          />
          <div
            className="h-40 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
            style={{ animationDelay: "0.3s" }}
          />
          <div
            className="h-32 bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 rounded-2xl animate-shimmer"
            style={{ animationDelay: "0.4s" }}
          />
        </div>
      </main>
    </div>
  );
}
