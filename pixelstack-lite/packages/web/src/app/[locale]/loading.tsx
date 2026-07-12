'use client';

export default function Loading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-white dark:bg-[#0a0a0b]">
      <div className="flex flex-col items-center gap-8">
        <div className="grid grid-cols-2 gap-2">
          <div className="w-7 h-7 bg-indigo-500 rounded-lg" style={{ animation: 'splashSquare 0.4s ease-out 0s forwards', opacity: 0 }} />
          <div className="w-7 h-7 bg-violet-500 rounded-lg" style={{ animation: 'splashSquare 0.4s ease-out 0.1s forwards', opacity: 0 }} />
          <div className="w-7 h-7 bg-blue-500 rounded-lg" style={{ animation: 'splashSquare 0.4s ease-out 0.2s forwards', opacity: 0 }} />
          <div className="w-7 h-7 bg-indigo-400 rounded-lg" style={{ animation: 'splashSquare 0.4s ease-out 0.3s forwards', opacity: 0 }} />
        </div>

        <p className="text-sm text-neutral-400 dark:text-neutral-600 font-medium tracking-wide" style={{ animation: 'splashText 0.4s ease-out 0.5s forwards', opacity: 0 }}>
          PixelStack
        </p>
      </div>

      <style>{`
        @keyframes splashSquare {
          from { opacity: 0; transform: scale(0); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes splashText {
          from { opacity: 0; transform: translateY(4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
