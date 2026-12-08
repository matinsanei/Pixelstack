'use client';

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white dark:bg-[#101015] transition-colors duration-500 relative overflow-x-hidden">
      {/* Light mode background elements */}
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.01] dark:opacity-[0.02] pointer-events-none" />

      {/* Main content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}