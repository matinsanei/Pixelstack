'use client';

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white dark:bg-[#101015] transition-colors duration-500 relative overflow-x-hidden font-estedad">
      {/* Light mode background elements */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(139,92,246,0.06),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(139,92,246,0.06),transparent_50%)] dark:bg-[radial-gradient(circle_at_top_right,rgba(120,50,240,0.08),transparent_50%),radial-gradient(circle_at_bottom_left,rgba(120,50,240,0.05),transparent_50%)] pointer-events-none" />
      <div className="absolute inset-0 bg-grid-pattern opacity-[0.01] dark:opacity-[0.02] pointer-events-none" />

      {/* Main content */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}