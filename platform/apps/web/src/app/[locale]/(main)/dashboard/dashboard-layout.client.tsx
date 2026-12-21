'use client';

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] relative overflow-x-clip">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.18] dark:opacity-[0.04]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(91,115,68,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(91,115,68,0.12) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
}