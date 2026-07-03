'use client';

export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-[#141419]">
      <div className="flex flex-col items-center gap-6">
        {/* Brand mark */}
        <div className="relative w-16 h-16">
          <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#a855f7] to-[#9e44f1] opacity-10 animate-pulse" />
          <div className="absolute inset-0 flex items-center justify-center">
            <svg
              width="32"
              height="32"
              viewBox="0 0 32 32"
              fill="none"
              className="text-[#a855f7] dark:text-[#c084fc]"
            >
              <rect x="4" y="4" width="10" height="10" rx="2" fill="currentColor" opacity="0.9" />
              <rect x="18" y="4" width="10" height="10" rx="2" fill="currentColor" opacity="0.6" />
              <rect x="4" y="18" width="10" height="10" rx="2" fill="currentColor" opacity="0.6" />
              <rect x="18" y="18" width="10" height="10" rx="2" fill="currentColor" opacity="0.3" />
            </svg>
          </div>
        </div>

        {/* Brand text */}
        <div className="flex flex-col items-center gap-2">
          <h1 className="font-heading text-xl font-bold tracking-tight text-[#7c3aed] dark:text-[#c084fc]">
            PixelStack
          </h1>
          <div className="flex items-center gap-1.5">
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#a855f7] dark:bg-[#c084fc] animate-bounce"
              style={{ animationDelay: '0ms' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#a855f7] dark:bg-[#c084fc] animate-bounce"
              style={{ animationDelay: '150ms' }}
            />
            <span
              className="w-1.5 h-1.5 rounded-full bg-[#a855f7] dark:bg-[#c084fc] animate-bounce"
              style={{ animationDelay: '300ms' }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
