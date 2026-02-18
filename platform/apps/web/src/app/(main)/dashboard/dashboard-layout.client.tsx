'use client';

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50/30 via-gray-50 to-blue-50/30 dark:from-gray-900 dark:via-gray-900 dark:to-primary-950/30 font-estedad transition-all duration-500 relative overflow-x-hidden">
      {/* Decorative background elements */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(59,130,246,0.05),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(99,102,241,0.05),transparent_50%)] pointer-events-none" />
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.02] dark:opacity-[0.05] pointer-events-none" />

      {/* Main content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}
