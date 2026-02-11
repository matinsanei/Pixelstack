// src/app/(main)/dashboard/components/DashboardSkeleton.tsx

export default function DashboardSkeleton() {
    return (
      <div className="max-w-7xl mx-auto py-20 md:py-32 px-4 md:px-6 flex flex-col md:flex-row gap-6 animate-pulse">
        {/* اسکلت سایدبار */}
        <aside className="w-full md:w-64 h-96 bg-gray-200 dark:bg-gray-700 rounded-2xl p-4" />
        {/* اسکلت محتوای اصلی */}
        <main className="flex-1 h-96 bg-gray-200 dark:bg-gray-700 rounded-2xl p-6" />
      </div>
    );
  }